import { apiClient } from '@/shared/api';
import type { AdminResumeJob } from '../types';

export const adminResumesApi = {
  async listJobs(): Promise<AdminResumeJob[]> {
    const res = await apiClient.get('/admin/api/resume/jobs');
    return res.data?.jobs || [];
  },
};
