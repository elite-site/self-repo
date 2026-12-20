import * as adminRepo from '../admin.repository';
import { driveService } from '../../media';
import { UpstreamError } from '../../../utils/appError';
import { logger } from '../../../utils/logger';
import { TtlCache } from '../../../utils/ttlCache';

const STORAGE_QUOTA_CACHE_TTL_MS = 60_000;
const STORAGE_QUOTA_TIMEOUT_MS = 2_000;

type StorageQuotaResult = Awaited<ReturnType<typeof driveService.getStorageQuota>>;
const storageQuotaCache = new TtlCache<StorageQuotaResult>(STORAGE_QUOTA_CACHE_TTL_MS, 4);

async function fetchStorageQuotaWithTimeout(): Promise<StorageQuotaResult> {
  const cached = storageQuotaCache.get('quota');
  if (cached !== undefined) {
    return cached;
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const quota = await Promise.race([
      driveService.getStorageQuota(),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => {
          logger.warn('Google Drive storage quota fetch timed out', {
            timeoutMs: STORAGE_QUOTA_TIMEOUT_MS,
          });
          resolve(null);
        }, STORAGE_QUOTA_TIMEOUT_MS);
      }),
    ]);
    if (quota !== null) {
      storageQuotaCache.set('quota', quota);
    }
    return quota;
  } catch (err) {
    logger.warn('Failed to fetch Google Drive storage quota', {
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function getStorageInfo() {
  const inventory = await adminRepo.getStorageInventory();
  const totalFiles =
    inventory.submissionVideos +
    inventory.introVideos +
    inventory.resumes +
    inventory.certificates +
    inventory.achievementProofs +
    inventory.profilePhotos;

  let quota: StorageQuotaResult = null;
  if (typeof driveService.getStorageQuota === 'function') {
    quota = await fetchStorageQuotaWithTimeout();
  }

  const mem = process.memoryUsage();
  const memoryUsedMb = Math.round(mem.rss / (1024 * 1024));

  return {
    drive: {
      status: 'CONNECTED',
      account: 'organizer@sasi.ac.in',
      mode: 'OAuth 2.0 Workspace Token',
      rootFolder: 'ELITE_PORTAL_ROOT',
      cacheEntriesCount: inventory.cacheCount,
      recentCache: inventory.cacheEntries,
      quota,
    },
    inventory: {
      totalFiles,
      ...inventory,
    },
    system: {
      memoryUsedMb,
      uptimeSec: Math.round(process.uptime()),
      nodeVersion: process.version,
    },
  };
}

export async function clearStorageCache() {
  storageQuotaCache.clear();
  return adminRepo.clearDriveFolderCache();
}

/** Re-applies viewer access to every stored Drive file and folder. */
export async function ensureViewerPermissions(): Promise<{ count: number; failed: number }> {
  try {
    return await driveService.ensureAllFilesViewerAccess();
  } catch (err) {
    logger.error('Drive viewer permission sweep failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    throw new UpstreamError('Could not update viewer permissions on Google Drive.', 502, 'google-drive');
  }
}
