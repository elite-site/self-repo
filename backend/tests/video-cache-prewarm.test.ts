/**
 * Targeted tests for Plan 2 Subagent B3 deliverables:
 * - Multi-tab VideoLease composite key (studentId_lessonId_clientTabId) + keepalive Bearer auth
 * - Idempotent student & admin pre-warm endpoints + skip guards
 * - CacheService ensureCached({ force: true }) duplicate-copy guard + pipeline stream destruction
 * - Admin DELETE /video-cache/:id (409 on active leases, 404, 200) & enriched ?search= listing (SEC-4)
 * - Tier-2 emergency soft eviction fallback (15-minute idle minimum)
 * - Helmet CSP media-src directive & R2 Upload partSize/queueSize memory ceiling
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import { Readable } from 'stream';
import { VideoCacheStatus, LessonType, CourseStatus, EnrolmentType } from '@prisma/client';

// ── Hoisted Mocks ────────────────────────────────────────────────────────────

const {
  mockPrisma,
  mockR2,
  mockDriveService,
  mockUploadCtorArgs,
} = vi.hoisted(() => {
  return {
    mockPrisma: {
      lesson: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
      },
      enrollment: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      lessonProgress: {
        findUnique: vi.fn(),
        upsert: vi.fn(),
        count: vi.fn(),
      },
      videoCache: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        delete: vi.fn(),
        count: vi.fn(),
        groupBy: vi.fn(),
        aggregate: vi.fn(),
      },
      videoLease: {
        upsert: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
        deleteMany: vi.fn(),
      },
      $transaction: vi.fn(),
    },
    mockR2: {
      presignGet: vi.fn(),
      deleteObject: vi.fn(),
      putObjectStream: vi.fn(),
      headObject: vi.fn(),
      listObjects: vi.fn(),
    },
    mockDriveService: {
      getFileStream: vi.fn(),
      getFileMetadata: vi.fn(),
      ensureAllFilesViewerAccess: vi.fn(),
    },
    mockUploadCtorArgs: [] as any[],
  };
});

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: mockPrisma,
  connectDatabase: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../src/infrastructure/r2', () => ({
  r2Adapter: mockR2,
}));

vi.mock('../src/modules/media', () => ({
  driveService: mockDriveService,
}));

vi.mock('../src/modules/media/drive', () => ({
  driveService: mockDriveService,
}));

vi.mock('../src/modules/media/drive/index', () => ({
  driveService: mockDriveService,
}));

// ── Imports ──────────────────────────────────────────────────────────────────

import { env } from '../src/config/env';
import { errorHandler } from '../src/middleware/errorHandler';
import { studentProgressRouter } from '../src/modules/learning-progress/progress.routes';
import { adminVideoCacheRouter } from '../src/modules/video-cache/video-cache.routes';
import { cacheService } from '../src/modules/video-cache/cache.service';
import { cacheEvictionService } from '../src/modules/video-cache/cache-eviction.service';
import appServer from '../src/server';

const testApp = express();
testApp.use(cookieParser());
testApp.use(express.json());
testApp.use('/api/student/learning', studentProgressRouter);
testApp.use('/admin/api', adminVideoCacheRouter);
testApp.use(errorHandler);

const studentPayload = {
  studentId: 'stud_b3_1',
  rollNo: '23K61A1299',
  name: 'Student B3',
};
const studentToken = jwt.sign(studentPayload, env.STUDENT_JWT_SECRET);
const studentCookie = `pc_student_session=${studentToken}`;

const adminPayload = {
  userId: 'admin_b3_1',
  email: 'admin@sasi.ac.in',
  username: 'admin',
  role: 'ADMIN',
};
const adminCookie = `${env.ADMIN_SESSION_COOKIE_NAME}=${jwt.sign(adminPayload, env.JWT_SECRET)}`;

describe('B3: R2 Cache, Multi-Tab Leases, Pre-Warm, Tier-2 Eviction & CSP', () => {
  const originalFeatureVideoCache = env.FEATURE_VIDEO_CACHE;
  const originalMaxBytes = env.VIDEO_CACHE_MAX_BYTES;
  const originalIdleHours = env.VIDEO_CACHE_IDLE_HOURS;
  const originalUrlTtlSec = env.VIDEO_URL_TTL_SEC;
  const originalCopyConcurrency = env.VIDEO_COPY_CONCURRENCY;

  beforeEach(() => {
    vi.resetAllMocks();
    (env as any).FEATURE_VIDEO_CACHE = true;
    (env as any).VIDEO_CACHE_MAX_BYTES = BigInt(9 * 1024 * 1024 * 1024);
    (env as any).VIDEO_CACHE_IDLE_HOURS = 6;
    (env as any).VIDEO_URL_TTL_SEC = 600;
    (env as any).VIDEO_COPY_CONCURRENCY = 2;

    mockPrisma.$transaction.mockImplementation(async (fn: any) => {
      if (typeof fn === 'function') return fn(mockPrisma);
      return Promise.all(fn);
    });
    mockPrisma.videoLease.deleteMany.mockResolvedValue({ count: 0 });
    mockPrisma.videoCache.aggregate.mockResolvedValue({ _sum: { sizeBytes: BigInt(0) } });
    mockR2.presignGet.mockResolvedValue('https://r2.example.com/signed-stream.mp4?sig=xyz');
    mockR2.deleteObject.mockResolvedValue(undefined);
  });

  afterEach(async () => {
    await cacheService.waitForIdle();
    (env as any).FEATURE_VIDEO_CACHE = originalFeatureVideoCache;
    (env as any).VIDEO_CACHE_MAX_BYTES = originalMaxBytes;
    (env as any).VIDEO_CACHE_IDLE_HOURS = originalIdleHours;
    (env as any).VIDEO_URL_TTL_SEC = originalUrlTtlSec;
    (env as any).VIDEO_COPY_CONCURRENCY = originalCopyConcurrency;
  });

  // ── 1. Multi-tab VideoLease composite key & keepalive Bearer auth ───────────

  describe('1. Multi-tab VideoLease composite key & keepalive Bearer auth', () => {
    const lessonReady = {
      id: 'lesson_tab_1',
      title: 'Multi-Tab Lecture',
      type: LessonType.VIDEO,
      driveFileId: 'drive_tab_1',
      course: {
        id: 'course_1',
        title: 'Course 1',
        slug: 'course-1',
        status: CourseStatus.PUBLISHED,
        enrolment: EnrolmentType.OPEN,
      },
    };

    const readyCache = {
      id: 'cache_tab_1',
      driveFileId: 'drive_tab_1',
      r2Key: 'lesson-cache/tab-uuid-1',
      status: VideoCacheStatus.READY,
      sizeBytes: BigInt(10_000_000),
    };

    it('creates tab-scoped leases using studentId_lessonId_clientTabId and includes clientTabId in responses', async () => {
      mockPrisma.lesson.findUnique.mockResolvedValue(lessonReady);
      mockPrisma.enrollment.findUnique.mockResolvedValue({ id: 'enr_1' });
      mockPrisma.videoCache.findUnique.mockResolvedValue(readyCache);
      mockPrisma.videoCache.update.mockResolvedValue(readyCache);

      const expiresAt = new Date(Date.now() + 180_000);
      mockPrisma.videoLease.upsert.mockResolvedValueOnce({
        id: 'lease_tab_A',
        studentId: studentPayload.studentId,
        lessonId: 'lesson_tab_1',
        clientTabId: 'tab-alpha',
        cacheId: readyCache.id,
        expiresAt,
      });

      const res = await request(testApp)
        .post('/api/student/learning/lessons/lesson_tab_1/playback')
        .set('Cookie', studentCookie)
        .send({ clientTabId: 'tab-alpha' });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        status: 'READY',
        leaseId: 'lease_tab_A',
        clientTabId: 'tab-alpha',
      });
      expect(mockPrisma.videoLease.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            studentId_lessonId_clientTabId: {
              studentId: studentPayload.studentId,
              lessonId: 'lesson_tab_1',
              clientTabId: 'tab-alpha',
            },
          },
          create: expect.objectContaining({
            clientTabId: 'tab-alpha',
          }),
        }),
      );
    });

    it('renews only the matching tab lease on heartbeat and releases only that tab on release', async () => {
      const expiresAt = new Date(Date.now() + 180_000);
      mockPrisma.videoLease.findFirst.mockResolvedValueOnce({
        id: 'lease_tab_B',
        studentId: studentPayload.studentId,
        lessonId: 'lesson_tab_1',
        clientTabId: 'tab-beta',
        cacheId: readyCache.id,
        expiresAt,
        cache: readyCache,
      });
      mockPrisma.videoLease.update.mockResolvedValueOnce({
        id: 'lease_tab_B',
        clientTabId: 'tab-beta',
        cacheId: readyCache.id,
        expiresAt,
        cache: readyCache,
      });
      mockPrisma.videoCache.update.mockResolvedValue(readyCache);

      const hbRes = await request(testApp)
        .post('/api/student/learning/lessons/lesson_tab_1/playback/heartbeat')
        .set('Cookie', studentCookie)
        .send({ clientTabId: 'tab-beta' });

      expect(hbRes.status).toBe(200);
      expect(hbRes.body.clientTabId).toBe('tab-beta');
      expect(hbRes.body.leaseId).toBe('lease_tab_B');
      expect(mockPrisma.videoLease.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            studentId: studentPayload.studentId,
            lessonId: 'lesson_tab_1',
            clientTabId: 'tab-beta',
          }),
        }),
      );

      // Release tab-alpha via POST + Authorization Bearer + JSON body { clientTabId }
      mockPrisma.videoLease.deleteMany.mockResolvedValueOnce({ count: 1 });
      const relRes = await request(testApp)
        .post('/api/student/learning/lessons/lesson_tab_1/playback/release')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ clientTabId: 'tab-alpha' });

      expect(relRes.status).toBe(200);
      expect(relRes.body).toEqual({ released: true });
      expect(mockPrisma.videoLease.deleteMany).toHaveBeenCalledWith({
        where: {
          studentId: studentPayload.studentId,
          lessonId: 'lesson_tab_1',
          clientTabId: 'tab-alpha',
        },
      });
    });

    it('defaults clientTabId to "default" when omitted on DELETE /playback', async () => {
      mockPrisma.videoLease.deleteMany.mockResolvedValueOnce({ count: 1 });

      const res = await request(testApp)
        .delete('/api/student/learning/lessons/lesson_tab_1/playback')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(mockPrisma.videoLease.deleteMany).toHaveBeenCalledWith({
        where: {
          studentId: studentPayload.studentId,
          lessonId: 'lesson_tab_1',
          clientTabId: 'default',
        },
      });
    });
  });

  // ── 2. Student Pre-Warm Endpoint ───────────────────────────────────────────

  describe('2. POST /api/student/learning/lessons/:id/prewarm', () => {
    const videoLesson = {
      id: 'lesson_prewarm_1',
      title: 'Next Lecture',
      type: LessonType.VIDEO,
      driveFileId: 'drive_prewarm_1',
      course: {
        id: 'course_1',
        title: 'Course 1',
        slug: 'course-1',
        status: CourseStatus.PUBLISHED,
        enrolment: EnrolmentType.OPEN,
      },
    };

    it('rejects unauthenticated requests with 401 and unenrolled ASSIGNED_ONLY with 403', async () => {
      const unauth = await request(testApp).post('/api/student/learning/lessons/lesson_prewarm_1/prewarm');
      expect(unauth.status).toBe(401);

      mockPrisma.lesson.findUnique.mockResolvedValueOnce({
        ...videoLesson,
        course: { ...videoLesson.course, enrolment: EnrolmentType.ASSIGNED_ONLY },
      });
      mockPrisma.enrollment.findUnique.mockResolvedValueOnce(null);

      const forbidden = await request(testApp)
        .post('/api/student/learning/lessons/lesson_prewarm_1/prewarm')
        .set('Cookie', studentCookie);
      expect(forbidden.status).toBe(403);
    });

    it('rejects non-VIDEO lessons with 400', async () => {
      mockPrisma.lesson.findUnique.mockResolvedValueOnce({
        ...videoLesson,
        type: LessonType.YOUTUBE,
        driveFileId: null,
      });
      mockPrisma.enrollment.findUnique.mockResolvedValueOnce({ id: 'enr_1' });

      const res = await request(testApp)
        .post('/api/student/learning/lessons/lesson_prewarm_1/prewarm')
        .set('Cookie', studentCookie);

      expect(res.status).toBe(400);
    });

    it('warms uncached video without creating a VideoLease or touching lastUrlIssuedAt (SEC-4)', async () => {
      mockPrisma.lesson.findUnique.mockResolvedValueOnce(videoLesson);
      mockPrisma.enrollment.findUnique.mockResolvedValueOnce({ id: 'enr_1' });
      mockPrisma.videoCache.findUnique.mockResolvedValueOnce(null);

      const createdEntry = {
        id: 'vc_prewarm_1',
        driveFileId: 'drive_prewarm_1',
        r2Key: 'lesson-cache/prewarm-r2-key',
        status: VideoCacheStatus.COPYING,
        claimedAt: new Date(),
        copyAttempts: 1,
        lastAccessedAt: new Date(),
        lastUrlIssuedAt: null,
      };
      mockPrisma.videoCache.create.mockResolvedValueOnce(createdEntry);
      mockPrisma.videoCache.update.mockResolvedValue({
        ...createdEntry,
        status: VideoCacheStatus.READY,
      });
      mockDriveService.getFileStream.mockResolvedValueOnce({
        stream: Readable.from(Buffer.from('prewarm-bytes')),
        mimeType: 'video/mp4',
        sizeBytes: 13,
        md5Checksum: null,
      });
      mockR2.putObjectStream.mockImplementationOnce(async (_k: string, s: Readable) => {
        for await (const _chunk of s) {
          // drain
        }
      });

      const res = await request(testApp)
        .post('/api/student/learning/lessons/lesson_prewarm_1/prewarm')
        .set('Cookie', studentCookie);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'PREPARING' });
      expect(JSON.stringify(res.body)).not.toContain('drive_prewarm_1');
      expect(JSON.stringify(res.body)).not.toContain('prewarm-r2-key');

      // Must NEVER create a VideoLease or update lastUrlIssuedAt
      expect(mockPrisma.videoLease.upsert).not.toHaveBeenCalled();

      await cacheService.waitForIdle();
      for (const call of mockPrisma.videoCache.update.mock.calls) {
        expect(call[0]?.data?.lastUrlIssuedAt).toBeUndefined();
      }
    });

    it('returns SKIPPED when FEATURE_VIDEO_CACHE=false, semaphore saturated, or cache under high pressure', async () => {
      // Case A: Feature disabled
      (env as any).FEATURE_VIDEO_CACHE = false;
      mockPrisma.lesson.findUnique.mockResolvedValueOnce(videoLesson);
      mockPrisma.enrollment.findUnique.mockResolvedValueOnce({ id: 'enr_1' });

      const resOff = await request(testApp)
        .post('/api/student/learning/lessons/lesson_prewarm_1/prewarm')
        .set('Cookie', studentCookie);
      expect(resOff.status).toBe(200);
      expect(resOff.body).toEqual({ status: 'SKIPPED' });
      expect(mockPrisma.videoCache.create).not.toHaveBeenCalled();

      // Case B: Cache under high pressure (>= 95% full and no evictable entries)
      (env as any).FEATURE_VIDEO_CACHE = true;
      (env as any).VIDEO_CACHE_MAX_BYTES = BigInt(100_000_000);
      mockPrisma.lesson.findUnique.mockResolvedValueOnce(videoLesson);
      mockPrisma.enrollment.findUnique.mockResolvedValueOnce({ id: 'enr_1' });
      mockPrisma.videoCache.findUnique.mockResolvedValueOnce(null);
      mockPrisma.videoCache.aggregate.mockResolvedValue({
        _sum: { sizeBytes: BigInt(98_000_000) },
      });
      mockPrisma.videoCache.findMany.mockResolvedValue([]);

      const resPressure = await request(testApp)
        .post('/api/student/learning/lessons/lesson_prewarm_1/prewarm')
        .set('Cookie', studentCookie);
      expect(resPressure.status).toBe(200);
      expect(resPressure.body).toEqual({ status: 'SKIPPED' });
      expect(mockPrisma.videoCache.create).not.toHaveBeenCalled();

      // Case C: Concurrency saturated (activeCopies >= VIDEO_COPY_CONCURRENCY)
      (env as any).VIDEO_COPY_CONCURRENCY = 1;
      (env as any).VIDEO_CACHE_MAX_BYTES = BigInt(9 * 1024 * 1024 * 1024);
      mockPrisma.videoCache.aggregate.mockResolvedValue({ _sum: { sizeBytes: BigInt(0) } });

      let releaseUpload!: () => void;
      const uploadBlocked = new Promise<void>((resolve) => {
        releaseUpload = resolve;
      });
      let notifyStarted!: () => void;
      const uploadStarted = new Promise<void>((resolve) => {
        notifyStarted = resolve;
      });

      mockPrisma.videoCache.findUnique.mockResolvedValueOnce(null);
      mockPrisma.videoCache.create.mockResolvedValueOnce({
        id: 'vc_busy_1',
        driveFileId: 'drive_busy_1',
        r2Key: 'lesson-cache/busy-1',
        status: VideoCacheStatus.COPYING,
        claimedAt: new Date(),
        copyAttempts: 1,
      });
      mockPrisma.videoCache.update.mockResolvedValue({});
      mockDriveService.getFileStream.mockResolvedValueOnce({
        stream: Readable.from(Buffer.from('busy-bytes')),
        mimeType: 'video/mp4',
        sizeBytes: 10,
        md5Checksum: null,
      });
      mockR2.putObjectStream.mockImplementationOnce(async (_k: string, s: Readable) => {
        for await (const _c of s) {
          // drain
        }
        notifyStarted();
        await uploadBlocked;
      });

      await cacheService.ensureCached('drive_busy_1');
      await uploadStarted;

      mockPrisma.lesson.findUnique.mockResolvedValueOnce(videoLesson);
      mockPrisma.enrollment.findUnique.mockResolvedValueOnce({ id: 'enr_1' });
      mockPrisma.videoCache.findUnique.mockResolvedValueOnce(null);

      const resBusy = await request(testApp)
        .post('/api/student/learning/lessons/lesson_prewarm_1/prewarm')
        .set('Cookie', studentCookie);

      expect(resBusy.status).toBe(200);
      expect(resBusy.body).toEqual({ status: 'SKIPPED' });

      releaseUpload();
      await cacheService.waitForIdle();
    });
  });

  // ── 3. CacheService force-copy guard & pipeline stream cleanup ─────────────

  describe('3. CacheService ensureCached({ force: true }) & pipeline stream cleanup', () => {
    it('does NOT launch a second concurrent runCopy when ensureCached({ force: true }) is called while already copying', async () => {
      let releaseUpload!: () => void;
      const uploadBlocked = new Promise<void>((resolve) => {
        releaseUpload = resolve;
      });
      let notifyStarted!: () => void;
      const uploadStarted = new Promise<void>((resolve) => {
        notifyStarted = resolve;
      });

      const entry = {
        id: 'vc_force_guard',
        driveFileId: 'drive_force_guard',
        r2Key: 'lesson-cache/force-guard',
        status: VideoCacheStatus.COPYING,
        claimedAt: new Date(),
        copyAttempts: 1,
      };

      mockPrisma.videoCache.findUnique.mockResolvedValueOnce(null);
      mockPrisma.videoCache.create.mockResolvedValueOnce(entry);
      mockPrisma.videoCache.update.mockResolvedValue({});
      mockDriveService.getFileStream.mockResolvedValueOnce({
        stream: Readable.from(Buffer.from('force-bytes')),
        mimeType: 'video/mp4',
        sizeBytes: 11,
        md5Checksum: null,
      });
      mockR2.putObjectStream.mockImplementationOnce(async (_k: string, s: Readable) => {
        for await (const _c of s) {
          // drain
        }
        notifyStarted();
        await uploadBlocked;
      });

      const first = await cacheService.ensureCached('drive_force_guard');
      expect(first).toEqual({ status: 'PREPARING' });
      await uploadStarted;

      // Second call with { force: true } while activeCopyingFileIds has 'drive_force_guard'
      mockPrisma.videoCache.findUnique.mockResolvedValueOnce(entry);
      const forced = await cacheService.ensureCached('drive_force_guard', { force: true });
      expect(forced).toEqual({ status: 'PREPARING' });
      expect(mockDriveService.getFileStream).toHaveBeenCalledTimes(1);

      releaseUpload();
      await cacheService.waitForIdle();
      expect(mockDriveService.getFileStream).toHaveBeenCalledTimes(1);
    });

    it('destroys the upstream Drive stream immediately when R2 Upload fails/aborts', async () => {
      const entry = {
        id: 'vc_abort_stream',
        driveFileId: 'drive_abort_stream',
        r2Key: 'lesson-cache/abort-stream',
        status: VideoCacheStatus.COPYING,
        claimedAt: new Date(),
        copyAttempts: 1,
      };

      // Slow stream that stays open until destroyed
      const upstreamStream = new Readable({
        read() {
          this.push(Buffer.from('chunk-1'));
        },
      });
      const destroySpy = vi.spyOn(upstreamStream, 'destroy');

      mockPrisma.videoCache.findUnique.mockResolvedValueOnce(null);
      mockPrisma.videoCache.create.mockResolvedValueOnce(entry);
      mockPrisma.videoCache.update.mockResolvedValue({});
      mockDriveService.getFileStream.mockResolvedValueOnce({
        stream: upstreamStream,
        mimeType: 'video/mp4',
        sizeBytes: 1024,
        md5Checksum: null,
      });
      mockR2.putObjectStream.mockRejectedValueOnce(new Error('R2 upload aborted'));

      await cacheService.ensureCached('drive_abort_stream');
      await cacheService.waitForIdle();

      expect(destroySpy).toHaveBeenCalled();
      expect(upstreamStream.destroyed).toBe(true);
      expect(mockR2.deleteObject).toHaveBeenCalledWith(entry.r2Key);
    });
  });

  // ── 4. Admin VideoCache routes (prewarm, evictById, enriched ?search=) ─────

  describe('4. Admin VideoCache endpoints & SEC-4', () => {
    it('POST /admin/api/video-cache/prewarm validates lessonId, checks VIDEO type, and never leaks driveFileId/r2Key', async () => {
      const missingBody = await request(testApp)
        .post('/admin/api/video-cache/prewarm')
        .set('Cookie', adminCookie)
        .send({});
      expect(missingBody.status).toBe(400);

      mockPrisma.lesson.findUnique.mockResolvedValueOnce(null);
      const notFound = await request(testApp)
        .post('/admin/api/video-cache/prewarm')
        .set('Cookie', adminCookie)
        .send({ lessonId: 'missing_lesson' });
      expect(notFound.status).toBe(404);

      mockPrisma.lesson.findUnique.mockResolvedValueOnce({
        id: 'l_notes',
        title: 'Notes',
        type: LessonType.NOTES,
        driveFileId: null,
      });
      const notVideo = await request(testApp)
        .post('/admin/api/video-cache/prewarm')
        .set('Cookie', adminCookie)
        .send({ lessonId: 'l_notes' });
      expect(notVideo.status).toBe(400);

      mockPrisma.lesson.findUnique.mockResolvedValueOnce({
        id: 'l_vid_ok',
        title: 'Lecture 1',
        type: LessonType.VIDEO,
        driveFileId: 'SECRET_DRIVE_ID',
      });
      mockPrisma.videoCache.findUnique.mockResolvedValueOnce({
        id: 'vc_ok_1',
        driveFileId: 'SECRET_DRIVE_ID',
        r2Key: 'lesson-cache/SECRET_R2_KEY',
        status: VideoCacheStatus.READY,
      });

      const okRes = await request(testApp)
        .post('/admin/api/video-cache/prewarm')
        .set('Cookie', adminCookie)
        .send({ lessonId: 'l_vid_ok' });

      expect(okRes.status).toBe(200);
      expect(okRes.body).toEqual({ lessonId: 'l_vid_ok', status: 'READY' });
      expect(JSON.stringify(okRes.body)).not.toContain('SECRET_DRIVE_ID');
      expect(JSON.stringify(okRes.body)).not.toContain('SECRET_R2_KEY');
    });

    it('DELETE /admin/api/video-cache/:id returns 404 when missing, 409 when active leases exist, and 200 when idle', async () => {
      // 404 not found
      mockPrisma.videoCache.findUnique.mockResolvedValueOnce(null);
      const res404 = await request(testApp)
        .delete('/admin/api/video-cache/vc_missing')
        .set('Cookie', adminCookie);
      expect(res404.status).toBe(404);

      // 409 active leases exist
      mockPrisma.videoCache.findUnique.mockResolvedValueOnce({
        id: 'vc_leased',
        r2Key: 'lesson-cache/leased',
        status: VideoCacheStatus.READY,
        lastUrlIssuedAt: null,
        leases: [{ id: 'active_lease_1' }],
      });
      const res409 = await request(testApp)
        .delete('/admin/api/video-cache/vc_leased')
        .set('Cookie', adminCookie);
      expect(res409.status).toBe(409);
      expect(mockPrisma.videoCache.delete).not.toHaveBeenCalled();
      expect(mockR2.deleteObject).not.toHaveBeenCalled();

      // 200 idle eviction
      mockPrisma.videoCache.findUnique.mockResolvedValueOnce({
        id: 'vc_idle',
        r2Key: 'lesson-cache/idle-r2',
        status: VideoCacheStatus.READY,
        sizeBytes: BigInt(12345),
        lastUrlIssuedAt: new Date(Date.now() - 3600_000),
        leases: [],
      });
      mockPrisma.videoCache.delete.mockResolvedValueOnce({});

      const res200 = await request(testApp)
        .delete('/admin/api/video-cache/vc_idle')
        .set('Cookie', adminCookie);
      expect(res200.status).toBe(200);
      expect(res200.body).toEqual({
        success: true,
        id: 'vc_idle',
        freedBytes: '12345',
      });
      expect(mockPrisma.videoCache.delete).toHaveBeenCalledWith({ where: { id: 'vc_idle' } });
      expect(mockR2.deleteObject).toHaveBeenCalledWith('lesson-cache/idle-r2');
    });

    it('GET /admin/api/video-cache?search= filters by course/lesson/id and joins lessons without driveFileId or r2Key', async () => {
      mockPrisma.videoCache.findMany.mockResolvedValueOnce([
        {
          id: 'vc_enriched_1',
          status: VideoCacheStatus.READY,
          sizeBytes: BigInt(10 * 1024 * 1024),
          lastAccessedAt: new Date(),
          failReason: null,
          createdAt: new Date(),
          leases: [],
          driveFileId: 'HIDDEN_DRIVE_FILE_ID',
          r2Key: 'lesson-cache/HIDDEN_R2_KEY',
          lessons: [
            {
              id: 'lesson_1',
              title: 'Intro to Systems',
              courseId: 'course_1',
              course: {
                id: 'course_1',
                title: 'Distributed Systems',
                slug: 'distributed-systems',
              },
            },
          ],
        },
      ]);
      mockPrisma.videoCache.count.mockResolvedValueOnce(1);
      mockPrisma.videoCache.aggregate.mockResolvedValueOnce({
        _sum: { sizeBytes: BigInt(10 * 1024 * 1024) },
      });
      mockPrisma.videoCache.groupBy.mockResolvedValueOnce([
        { status: VideoCacheStatus.READY, _count: { id: 1 } },
      ]);

      const res = await request(testApp)
        .get('/admin/api/video-cache?search=Distributed')
        .set('Cookie', adminCookie);

      expect(res.status).toBe(200);
      expect(mockPrisma.videoCache.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              { id: { contains: 'Distributed', mode: 'insensitive' } },
              {
                lessons: {
                  some: {
                    OR: [
                      { title: { contains: 'Distributed', mode: 'insensitive' } },
                      { course: { title: { contains: 'Distributed', mode: 'insensitive' } } },
                    ],
                  },
                },
              },
            ]),
          }),
        }),
      );
      expect(res.body.entries[0].lessons).toEqual([
        {
          id: 'lesson_1',
          title: 'Intro to Systems',
          courseId: 'course_1',
          course: {
            id: 'course_1',
            title: 'Distributed Systems',
            slug: 'distributed-systems',
          },
        },
      ]);
      expect(JSON.stringify(res.body)).not.toContain('HIDDEN_DRIVE_FILE_ID');
      expect(JSON.stringify(res.body)).not.toContain('HIDDEN_R2_KEY');
    });
  });

  // ── 5. Tier-2 Emergency Soft Eviction Fallback ─────────────────────────────

  describe('5. Tier-2 Emergency Soft Eviction Fallback', () => {
    it('falls back to Tier 2 (>= 15 min idle, 0 active leases, expired URL TTL) when Tier 1 (>= 6h) cannot free enough room', async () => {
      (env as any).VIDEO_CACHE_MAX_BYTES = BigInt(100_000_000);
      (env as any).VIDEO_CACHE_IDLE_HOURS = 6;
      (env as any).VIDEO_URL_TTL_SEC = 600;

      // Used: 90MB, Needed: 30MB => 120MB > 100MB
      mockPrisma.videoCache.aggregate.mockResolvedValueOnce({
        _sum: { sizeBytes: BigInt(90_000_000) },
      });

      const recentFinishedEntry = {
        id: 'vc_tier2_1',
        r2Key: 'lesson-cache/tier2-1',
        status: VideoCacheStatus.READY,
        sizeBytes: BigInt(40_000_000),
        lastAccessedAt: new Date(Date.now() - 30 * 60 * 1000), // 30 min idle (< 6h Tier 1, >= 15m Tier 2)
        lastUrlIssuedAt: new Date(Date.now() - 1200 * 1000), // 20 min ago (> 600s URL TTL)
        _count: { leases: 0, videoLeases: 0 },
      };

      const tooFreshEntry = {
        id: 'vc_too_fresh',
        r2Key: 'lesson-cache/too-fresh',
        status: VideoCacheStatus.READY,
        sizeBytes: BigInt(50_000_000),
        lastAccessedAt: new Date(Date.now() - 5 * 60 * 1000), // only 5 min idle (< 15m)
        lastUrlIssuedAt: new Date(Date.now() - 1200 * 1000),
        _count: { leases: 0, videoLeases: 0 },
      };

      // Tier 1 (6h) finds nothing; Tier 2 (15m) returns candidates
      mockPrisma.videoCache.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([recentFinishedEntry, tooFreshEntry]);

      mockPrisma.videoCache.findUnique.mockResolvedValueOnce({
        ...recentFinishedEntry,
        leases: [],
      });
      mockPrisma.videoCache.delete.mockResolvedValueOnce(recentFinishedEntry);

      const freed = await cacheEvictionService.evictToFit(BigInt(30_000_000));

      expect(freed).toBe(true);
      expect(mockPrisma.videoCache.delete).toHaveBeenCalledTimes(1);
      expect(mockPrisma.videoCache.delete).toHaveBeenCalledWith({
        where: { id: 'vc_tier2_1' },
      });
      expect(mockR2.deleteObject).toHaveBeenCalledWith('lesson-cache/tier2-1');
    });
  });

  // ── 6. Helmet CSP media-src directive ──────────────────────────────────────

  describe('6. Helmet CSP media-src header', () => {
    it('allows self, blob:, and https: in Content-Security-Policy media-src', async () => {
      const res = await request(appServer).get('/health');
      const csp = res.headers['content-security-policy'] as string | undefined;
      expect(csp).toBeDefined();
      expect(csp).toContain("media-src 'self' blob: https:");
    });
  });

  // ── 7. R2 Upload 512 MB RAM ceiling (partSize: 5MB, queueSize: 2) ──────────

  describe('7. R2 Upload partSize & queueSize ceiling', () => {
    it('configures Upload with partSize=5MB and queueSize=2 (~10MB RAM ceiling)', async () => {
      vi.resetModules();
      vi.doUnmock('../src/infrastructure/r2');

      const uploadCalls: any[] = [];
      vi.doMock('../src/config/env', () => ({
        env: {
          FEATURE_VIDEO_CACHE: true,
          R2_BUCKET: 'test-bucket',
          R2_ENDPOINT: 'https://test-r2.example.com',
          R2_ACCOUNT_ID: 'acc-1',
          R2_REGION: 'auto',
          R2_ACCESS_KEY_ID: 'key-1',
          R2_SECRET_ACCESS_KEY: 'secret-1',
        },
      }));
      vi.doMock('@aws-sdk/lib-storage', () => ({
        Upload: class MockUpload {
          constructor(opts: any) {
            uploadCalls.push(opts);
          }
          async done() {
            return {};
          }
        },
      }));

      const { r2Adapter: realR2 } = await import('../src/infrastructure/r2');
      await realR2.putObjectStream('lesson-cache/mem-check.mp4', Readable.from('data'), 4);

      expect(uploadCalls).toHaveLength(1);
      expect(uploadCalls[0].partSize).toBe(5 * 1024 * 1024);
      expect(uploadCalls[0].queueSize).toBe(2);
    });
  });
});
