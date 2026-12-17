import crypto from 'crypto';
import { Transform } from 'stream';
import { pipeline } from 'stream/promises';
import { LessonType, Prisma, VideoCache, VideoCacheStatus } from '@prisma/client';
import { env } from '../../config/env';
import { logger } from '../../utils/logger';
import { ConflictError, NotFoundError, ValidationError } from '../../utils/appError';
import { r2Adapter } from '../../infrastructure/r2';
import { driveService } from '../media';
import { cacheRepository, CacheRepository, STALE_CLAIM_MS } from './cache.repository';
import { cacheEvictionService } from './cache-eviction.service';
import { VIDEO_CACHE_ERRORS } from './video-cache.errors';

export class CacheService {
  constructor(private repo: CacheRepository = cacheRepository) {}

  // In-process semaphore for copy concurrency (limit = env.VIDEO_COPY_CONCURRENCY)
  private activeCopies = 0;
  private waitQueue: Array<() => void> = [];
  private activeCopyingFileIds = new Set<string>();

  /**
   * Main entry point called by playback and pre-warm controllers.
   *
   * 1. Check if READY cache entry exists -> touch accessed (unless prewarm) and return READY.
   * 2. When prewarm=true: skip cleanly if feature off, copy semaphore saturated, or high pressure.
   * 3. Otherwise atomic claim -> if won, run copy in background.
   * 4. Return PREPARING (or READY if concurrent copy just finished).
   */
  async ensureCached(
    driveFileId: string,
    options?: { force?: boolean; prewarm?: false },
  ): Promise<{ status: 'READY'; r2Key: string } | { status: 'PREPARING' }>;
  async ensureCached(
    driveFileId: string,
    options: { force?: boolean; prewarm: true },
  ): Promise<{ status: 'READY'; r2Key: string } | { status: 'PREPARING' } | { status: 'SKIPPED' }>;
  async ensureCached(
    driveFileId: string,
    options?: { force?: boolean; prewarm?: boolean },
  ): Promise<
    | { status: 'READY'; r2Key: string }
    | { status: 'PREPARING' }
    | { status: 'SKIPPED' }
  >;
  async ensureCached(
    driveFileId: string,
    options?: { force?: boolean; prewarm?: boolean },
  ): Promise<
    | { status: 'READY'; r2Key: string }
    | { status: 'PREPARING' }
    | { status: 'SKIPPED' }
  > {
    const isPrewarm = options?.prewarm === true;

    if (isPrewarm && !env.FEATURE_VIDEO_CACHE) {
      return { status: 'SKIPPED' };
    }

    const existing = await this.repo.findByDriveFileId(driveFileId);
    if (existing && existing.status === VideoCacheStatus.READY) {
      if (!isPrewarm) {
        await this.repo.touchAccessed(existing.id);
      }
      return { status: 'READY', r2Key: existing.r2Key };
    }

    if (options?.force && existing && existing.status === VideoCacheStatus.COPYING) {
      if (this.activeCopyingFileIds.has(driveFileId)) {
        return { status: 'PREPARING' };
      }
      this.launchBackgroundCopy(existing, driveFileId);
      return { status: 'PREPARING' };
    }

    if (isPrewarm) {
      if (
        this.activeCopyingFileIds.has(driveFileId) ||
        (existing &&
          existing.status === VideoCacheStatus.COPYING &&
          existing.claimedAt &&
          existing.claimedAt >= new Date(Date.now() - STALE_CLAIM_MS))
      ) {
        return { status: 'PREPARING' };
      }

      if (this.activeCopies >= this.getCopyConcurrencyLimit()) {
        return { status: 'SKIPPED' };
      }

      const maxBytes = env.VIDEO_CACHE_MAX_BYTES;
      if (maxBytes > BigInt(0)) {
        const usedBytes = await this.repo.sumReadyBytes();
        const highPressureThreshold = (maxBytes * BigInt(95)) / BigInt(100);
        if (usedBytes >= highPressureThreshold) {
          const headroomTarget = maxBytes / BigInt(20) || BigInt(1);
          const hasRoom = await this.makeRoom(headroomTarget);
          if (!hasRoom) {
            return { status: 'SKIPPED' };
          }
        }
      }
    }

    const r2Key = `lesson-cache/${crypto.randomUUID()}`;
    const { won, entry } = await this.repo.claimOrFind(driveFileId, r2Key);

    if (!won) {
      if (entry.status === VideoCacheStatus.READY) {
        if (!isPrewarm) {
          await this.repo.touchAccessed(entry.id);
        }
        return { status: 'READY', r2Key: entry.r2Key };
      }
      if (isPrewarm && entry.status === VideoCacheStatus.FAILED) {
        return { status: 'SKIPPED' };
      }
      return { status: 'PREPARING' };
    }

    if (this.activeCopyingFileIds.has(driveFileId)) {
      return { status: 'PREPARING' };
    }

    // Won the claim: fire-and-forget background copy
    this.launchBackgroundCopy(entry, driveFileId);

    return { status: 'PREPARING' };
  }

  private launchBackgroundCopy(entry: VideoCache, driveFileId: string): void {
    this.runCopy(entry, driveFileId).catch((err: unknown) => {
      logger.error('Background video copy failed', {
        cacheId: entry.id,
        error: (err as Error).message,
      });
    });
  }

  private getCopyConcurrencyLimit(): number {
    return env.VIDEO_COPY_CONCURRENCY && env.VIDEO_COPY_CONCURRENCY > 0
      ? env.VIDEO_COPY_CONCURRENCY
      : 2;
  }

  /**
   * Internal: run the actual copy (background, fire-and-forget, no unhandled rejection).
   */
  private async runCopy(entry: VideoCache, driveFileId: string): Promise<void> {
    this.activeCopyingFileIds.add(driveFileId);
    const release = await this.acquireSlot();

    try {
      // 1. Initial room check
      const initialRoom = await this.makeRoom(BigInt(0));
      if (!initialRoom) {
        await this.repo.markFailed(entry.id, VIDEO_CACHE_ERRORS.CACHE_FULL);
        return;
      }

      // 2. Fetch stream and metadata from Drive
      const { stream, mimeType, sizeBytes, md5Checksum } =
        await driveService.getFileStream(driveFileId);

      // 3. Validate MIME type
      if (!mimeType || !mimeType.startsWith('video/')) {
        stream.destroy();
        await this.repo.markFailed(entry.id, VIDEO_CACHE_ERRORS.INVALID_MIME);
        return;
      }

      // 4. Validate file size
      const maxBytes = (env.VIDEO_MAX_FILE_MB || 1024) * 1024 * 1024;
      if (sizeBytes > maxBytes) {
        stream.destroy();
        await this.repo.markFailed(entry.id, VIDEO_CACHE_ERRORS.FILE_TOO_LARGE);
        return;
      }

      // Check makeRoom with actual size
      const roomForSize = await this.makeRoom(BigInt(sizeBytes));
      if (!roomForSize) {
        stream.destroy();
        await this.repo.markFailed(entry.id, VIDEO_CACHE_ERRORS.CACHE_FULL);
        return;
      }

      // 5. Pipe stream through Transform that computes MD5 hash while uploading.
      // Using pipeline() + explicit destroy ensures an aborted R2 Upload
      // immediately destroys the upstream Google Drive HTTP stream.
      let hashFinalized = false;
      const hash = crypto.createHash('md5');
      const hashingStream = new Transform({
        transform(chunk, _encoding, callback) {
          if (!hashFinalized) {
            hash.update(chunk);
          }
          callback(null, chunk);
        },
      });

      let pipelineError: unknown = null;
      const pipelinePromise = pipeline(stream, hashingStream).catch((err: unknown) => {
        pipelineError = err;
      });

      try {
        await r2Adapter.putObjectStream(entry.r2Key, hashingStream, sizeBytes);
        await pipelinePromise;
        if (pipelineError) {
          throw pipelineError;
        }
      } catch (uploadErr: unknown) {
        const errObj = uploadErr instanceof Error ? uploadErr : new Error(String(uploadErr));
        if (!hashingStream.destroyed) {
          hashingStream.destroy(errObj);
        }
        if (!stream.destroyed) {
          stream.destroy(errObj);
        }
        await pipelinePromise;
        throw uploadErr;
      }

      hashFinalized = true;
      const computedMd5 = hash.digest('hex');

      // 6. Verify MD5 checksum if Drive provided one
      if (md5Checksum && computedMd5.toLowerCase() !== md5Checksum.toLowerCase()) {
        logger.warn('Video MD5 mismatch between Drive and computed stream hash', {
          cacheId: entry.id,
          sizeBytes,
        });
        try {
          await r2Adapter.deleteObject(entry.r2Key);
        } catch {
          // Non-fatal
        }
        await this.repo.markFailed(entry.id, VIDEO_CACHE_ERRORS.COPY_FAILED);
        return;
      }

      // 7. Success: mark READY
      await this.repo.markReady(entry.id, BigInt(sizeBytes), computedMd5);
    } catch (err: unknown) {
      // SEC-4 & ERR-12: Never log Drive IDs/tokens. Log only internal cacheId.
      logger.error('Video copy failed', {
        cacheId: entry.id,
        error: (err as Error).message,
      });

      try {
        await r2Adapter.deleteObject(entry.r2Key);
      } catch {
        // Non-fatal: object may not have been created in R2
      }

      const failReason = (err as Error).message || VIDEO_CACHE_ERRORS.COPY_FAILED;
      await this.repo.markFailed(entry.id, failReason);
    } finally {
      this.activeCopyingFileIds.delete(driveFileId);
      release();
    }
  }

  /**
   * Acquire semaphore slot (returns release function).
   */
  private async acquireSlot(): Promise<() => void> {
    const limit = this.getCopyConcurrencyLimit();

    if (this.activeCopies < limit) {
      this.activeCopies++;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        this.activeCopies--;
        const next = this.waitQueue.shift();
        if (next) {
          this.activeCopies++;
          next();
        }
      };
    }

    return new Promise<() => void>((resolve) => {
      this.waitQueue.push(() => {
        let released = false;
        resolve(() => {
          if (released) return;
          released = true;
          this.activeCopies--;
          const next = this.waitQueue.shift();
          if (next) {
            this.activeCopies++;
            next();
          }
        });
      });
    });
  }

  /**
   * Free enough room to fit neededBytes.
   */
  async makeRoom(neededBytes: bigint): Promise<boolean> {
    return cacheEvictionService.evictToFit(neededBytes);
  }

  async upsertLease(data: {
    studentId: string;
    lessonId: string;
    cacheId: string;
    expiresAt: Date;
    clientTabId?: string;
  }) {
    return this.repo.upsertLease(data);
  }

  async findActiveLease(studentId: string, lessonId: string, clientTabId?: string) {
    return this.repo.findActiveLease(studentId, lessonId, clientTabId);
  }

  async extendLease(id: string, expiresAt: Date) {
    return this.repo.extendLease(id, expiresAt);
  }

  async deleteLease(studentId: string, lessonId: string, clientTabId?: string) {
    return this.repo.deleteLease(studentId, lessonId, clientTabId);
  }

  async touchUrlIssued(id: string) {
    return this.repo.touchUrlIssued(id);
  }

  async findByDriveFileId(driveFileId: string) {
    return this.repo.findByDriveFileId(driveFileId);
  }

  /**
   * Get paginated video cache status entries and capacity totals.
   * SEC-4: NEVER exposes driveFileId or r2Key.
   */
  async getVideoCacheStatus(query: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

    let statusFilter: VideoCacheStatus | undefined = undefined;
    if (
      query.status === VideoCacheStatus.READY ||
      query.status === VideoCacheStatus.COPYING ||
      query.status === VideoCacheStatus.FAILED
    ) {
      statusFilter = query.status;
    }

    const search = typeof query.search === 'string' ? query.search.trim() : '';

    const where: Prisma.VideoCacheWhereInput = {
      ...(statusFilter && { status: statusFilter }),
      ...(search && {
        OR: [
          { id: { contains: search, mode: 'insensitive' } },
          { failReason: { contains: search, mode: 'insensitive' } },
          {
            lessons: {
              some: {
                OR: [
                  { title: { contains: search, mode: 'insensitive' } },
                  { course: { title: { contains: search, mode: 'insensitive' } } },
                ],
              },
            },
          },
        ],
      }),
    };

    const [rows, total, usedBytes, counts] = await Promise.all([
      this.repo.findCacheEntries({
        skip: (page - 1) * limit,
        take: limit,
        where,
      }),
      this.repo.countCacheEntries(where),
      this.repo.sumReadyBytes(),
      this.repo.getCacheStatusCounts(),
    ]);

    const entries = rows.map((r) => ({
      id: r.id,
      status: r.status,
      sizeMb: r.sizeBytes ? Math.round((Number(r.sizeBytes) / (1024 * 1024)) * 100) / 100 : null,
      lastAccessedAt: r.lastAccessedAt.toISOString(),
      activeLeaseCount: r.leases ? r.leases.length : 0,
      failReason: r.failReason,
      createdAt: r.createdAt.toISOString(),
      lessons: Array.isArray((r as any).lessons)
        ? (r as any).lessons.map((l: any) => ({
            id: l.id,
            title: l.title,
            courseId: l.courseId,
            course: l.course
              ? {
                  id: l.course.id,
                  title: l.course.title,
                  slug: l.course.slug,
                }
              : null,
          }))
        : [],
    }));

    return {
      entries,
      totals: {
        usedBytes: usedBytes.toString(),
        maxBytes: env.VIDEO_CACHE_MAX_BYTES.toString(),
        counts,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Retry a failed video copy.
   */
  async retryFailedCopy(id: string): Promise<{ success: boolean; message: string }> {
    const entry = await this.repo.findById(id);
    if (!entry) {
      throw new NotFoundError('Video cache entry not found');
    }
    if (entry.status !== VideoCacheStatus.FAILED) {
      throw new ValidationError('Only failed video cache entries can be retried');
    }

    const updated = await this.repo.resetFailedEntry(id);
    this.ensureCached(updated.driveFileId, { force: true }).catch((err: unknown) => {
      logger.error('Failed to initiate video copy retry', {
        cacheId: id,
        error: (err as Error).message,
      });
    });

    return { success: true, message: 'Copy retry initiated' };
  }

  /**
   * Admin pre-warm for a specific VIDEO lesson.
   * SEC-4: Never exposes driveFileId or r2Key.
   */
  async prewarmByLessonId(lessonId: string): Promise<{
    lessonId: string;
    status: 'READY' | 'PREPARING' | 'SKIPPED';
  }> {
    if (!lessonId || typeof lessonId !== 'string' || !lessonId.trim()) {
      throw new ValidationError('lessonId is required', [
        { field: 'lessonId', message: 'lessonId is required' },
      ]);
    }

    const lesson = await this.repo.findLessonForPrewarm(lessonId.trim());
    if (!lesson) {
      throw new NotFoundError('Lesson not found');
    }
    if (lesson.type !== LessonType.VIDEO || !lesson.driveFileId) {
      throw new ValidationError('Lesson is not a hosted video');
    }

    const cached = await this.ensureCached(lesson.driveFileId, { prewarm: true });
    return {
      lessonId: lesson.id,
      status: cached.status,
    };
  }

  /**
   * Atomically evict a single READY cache entry if it has zero active leases
   * and no recently issued playback URL within the active URL TTL window.
   */
  async evictById(id: string): Promise<{
    success: boolean;
    id: string;
    freedBytes: string;
  }> {
    await cacheEvictionService.cleanExpiredLeases();

    const result = await this.repo.atomicDeleteIfEvictable(id, new Date());
    if (!result.deleted) {
      if (result.reason === 'NOT_FOUND') {
        throw new NotFoundError('Video cache entry not found');
      }
      if (result.reason === 'ACTIVE_LEASES') {
        throw new ConflictError('Cannot evict video cache entry while active playback leases exist');
      }
      if (result.reason === 'URL_TTL_ACTIVE') {
        throw new ConflictError('Cannot evict video cache entry while a recently issued playback URL is active');
      }
      if (result.reason === 'NOT_READY') {
        throw new ConflictError('Only READY video cache entries can be evicted');
      }

      const existing = await this.repo.findById(id);
      if (!existing) {
        throw new NotFoundError('Video cache entry not found');
      }
      throw new ConflictError('Cannot evict video cache entry in its current state');
    }

    if (result.r2Key && result.r2Key.startsWith('lesson-cache/')) {
      try {
        await r2Adapter.deleteObject(result.r2Key);
      } catch (err: unknown) {
        logger.warn('Failed to delete evicted video object from R2', {
          cacheId: id,
          error: (err as Error).message,
        });
      }
    }

    return {
      success: true,
      id,
      freedBytes: (result.sizeBytes ?? BigInt(0)).toString(),
    };
  }

  /**
   * Purge idle video cache entries.
   */
  async purgeIdleCache(): Promise<{
    success: boolean;
    evictedCount: number;
    freedBytes: string;
    expiredLeasesDeleted: number;
  }> {
    const result = await cacheEvictionService.evictScheduled();
    return {
      success: true,
      evictedCount: result.evictedCount,
      freedBytes: result.freedBytes.toString(),
      expiredLeasesDeleted: result.expiredLeasesDeleted,
    };
  }

  /**
   * Read-only getter for active copies (useful for tests and monitoring).
   */
  getActiveCopies(): number {
    return this.activeCopies;
  }

  /**
   * Read-only getter for waiting copies count.
   */
  getWaitQueueLength(): number {
    return this.waitQueue.length;
  }

  /**
   * Helper for tests to await all running and queued background copies.
   */
  async waitForIdle(): Promise<void> {
    while (this.activeCopies > 0 || this.waitQueue.length > 0) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  }
}

export const cacheService = new CacheService();
