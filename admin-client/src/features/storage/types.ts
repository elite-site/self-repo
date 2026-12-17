export interface DriveStorageQuota {
  limitBytes: number;
  usageBytes: number;
  usageInDriveBytes: number;
  availableBytes?: number;
  usageInDriveTrashBytes?: number;
}

export interface StorageStatsResponse {
  drive: {
    status: string;
    mode: string;
    account: string;
    rootFolder: string;
    cacheEntriesCount: number;
    recentCache: Array<{
      id: string;
      folderKey: string;
      folderId: string;
      updatedAt: string;
    }>;
    quota?: DriveStorageQuota | null;
  };
  inventory: {
    totalFiles: number;
    submissionVideos: number;
    introVideos: number;
    resumes: number;
    certificates: number;
    achievementProofs: number;
    profilePhotos: number;
  };
  system: {
    uptimeSeconds?: number;
    uptimeSec?: number;
    memoryUsedMb: number;
    database?: string;
    nodeVersion?: string;
  };
}

export type VideoCacheStatus = 'READY' | 'COPYING' | 'FAILED';

export interface VideoCacheLessonSummary {
  id: string;
  title: string;
  courseId: string;
  course: {
    id: string;
    title: string;
    slug: string;
  } | null;
}

export interface VideoCacheEntry {
  id: string;
  status: VideoCacheStatus;
  sizeMb: number | null;
  lastAccessedAt: string;
  activeLeaseCount: number;
  failReason: string | null;
  createdAt: string;
  lessons?: VideoCacheLessonSummary[];
}

export interface VideoCacheResponse {
  entries: VideoCacheEntry[];
  totals: {
    usedBytes: string;
    maxBytes: string;
    counts: {
      ready: number;
      copying: number;
      failed: number;
      total: number;
    };
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface EvictVideoCacheResponse {
  success: boolean;
  id: string;
  freedBytes: string;
}

export interface PrewarmLessonResponse {
  lessonId: string;
  status: 'READY' | 'PREPARING' | 'SKIPPED';
}
