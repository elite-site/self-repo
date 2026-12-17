import { apiClient } from '@/shared/api';
import {
  EvictVideoCacheResponse,
  PrewarmLessonResponse,
  StorageStatsResponse,
  VideoCacheResponse,
} from '../types';

export const storageApi = {
  async getStorageStats(): Promise<StorageStatsResponse> {
    const res = await apiClient.get('/admin/api/storage');
    return res.data;
  },

  async clearStorageCache(): Promise<{ success: boolean; message: string }> {
    const res = await apiClient.post('/admin/api/storage/clear-cache');
    return res.data;
  },

  async ensureDriveViewerPermissions(): Promise<{ success: boolean; message: string; count: number; failed: number }> {
    const res = await apiClient.post('/admin/api/storage/ensure-viewer-permissions');
    return res.data;
  },

  async getVideoCache(params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }): Promise<VideoCacheResponse> {
    const res = await apiClient.get('/admin/api/video-cache', { params });
    return res.data;
  },

  async retryVideoCache(id: string): Promise<{ success: boolean; message: string }> {
    const res = await apiClient.post(`/admin/api/video-cache/${encodeURIComponent(id)}/retry`);
    return res.data;
  },

  async purgeIdleVideoCache(): Promise<{
    success: boolean;
    evictedCount: number;
    freedBytes: string;
    expiredLeasesDeleted?: number;
  }> {
    const res = await apiClient.post('/admin/api/video-cache/purge-idle');
    return res.data;
  },

  async evictVideoCacheEntry(id: string): Promise<EvictVideoCacheResponse> {
    const res = await apiClient.delete(`/admin/api/video-cache/${encodeURIComponent(id)}`);
    return res.data;
  },

  async prewarmLesson(lessonId: string): Promise<PrewarmLessonResponse> {
    const res = await apiClient.post('/admin/api/video-cache/prewarm', { lessonId });
    return res.data;
  },
};
