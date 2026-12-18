import { client, resolveMediaUrl } from '@/shared/api/client';
import type { ResumePrefillDTO } from '../types';

export interface ResumeDraftDTO {
  step: number;
  label: string;
  data: unknown;
  updatedAt: string;
}

export interface ResumeJobDTO {
  id: string;
  status: string;
  template: string;
  filePath: string | null;
  errorSummary: string | null;
  attempt: number;
  maxAttempts: number;
  retryAt: string | null;
  emailedAt: string | null;
  adoptedAt: string | null;
  discardedAt: string | null;
  createdAt: string;
  updatedAt: string;
  queuePosition: number | null;
  downloadUrl: string | null;
}

export const resumeBuilderApi = {
  /** Fetch prefill data automatically from profile, links, skills, projects, achievements & certificates. */
  async getPrefill(): Promise<{ ok: boolean; prefill: ResumePrefillDTO }> {
    const res = await client.get('/student/resume/prefill');
    return res.data;
  },

  /** Autosave a single draft step. */
  async saveDraft(step: number, data: unknown): Promise<{ ok: boolean; step: number; updatedAt: string }> {
    const res = await client.post('/student/resume/draft', { step, data });
    return res.data;
  },

  /** Get one draft step. */
  async getDraft(step: number): Promise<{ ok: boolean; draft: ResumeDraftDTO | null }> {
    const res = await client.get(`/student/resume/draft/${step}`);
    return res.data;
  },

  /** List all draft steps (resume where you left off). */
  async listDrafts(): Promise<{ ok: boolean; drafts: ResumeDraftDTO[] }> {
    const res = await client.get('/student/resume/draft');
    return res.data;
  },

  /** Queue a PDF build job. Backend returns 202 immediately. */
  async createJob(payload: unknown): Promise<{ ok: boolean; jobId: string; status: string; totalQueued: number; queuePosition?: number | null; message?: string }> {
    const res = await client.post('/student/resume/jobs', payload);
    return res.data;
  },

  /** Poll job status + queue position. */
  async getJobStatus(id: string, signal?: AbortSignal): Promise<{ ok: boolean; job: ResumeJobDTO }> {
    const res = await client.get(`/student/resume/jobs/${id}`, signal ? { signal } : undefined);
    return res.data;
  },

  /** Download URL for a completed job. */
  jobDownloadUrl(id: string): string {
    return resolveMediaUrl(`/api/student/resume/jobs/${encodeURIComponent(id)}/download`);
  },

  /** Fetch an authenticated PDF blob and trigger browser download safely. */
  async downloadJobPdf(id: string, filename = 'resume.pdf'): Promise<void> {
    const res = await client.get(`/student/resume/jobs/${encodeURIComponent(id)}/download`, {
      responseType: 'blob',
    });
    const blobUrl = URL.createObjectURL(res.data as Blob);
    try {
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  },

  async adoptJob(id: string): Promise<{ ok: boolean; resume?: unknown }> {
    const res = await client.post<{ ok: boolean; resume?: unknown }>(`/student/resume/jobs/${id}/adopt`);
    return res.data;
  },

  async discardJob(id: string): Promise<{ ok: boolean }> {
    const res = await client.post<{ ok: boolean }>(`/student/resume/jobs/${id}/discard`);
    return res.data;
  },
};

export const resumeApi = {
  async getResume(): Promise<unknown> {
    const res = await client.get('/student/resume');
    return res.data;
  },

  async uploadResume(
    formData: FormData,
    onProgress?: (ev: { loaded?: number; total?: number }) => void,
    signal?: AbortSignal,
  ): Promise<{ success: boolean; resume?: unknown }> {
    const res = await client.post('/student/resume', formData, {
      onUploadProgress: onProgress,
      signal,
    });
    return res.data;
  },

  async deleteResume(): Promise<{ success: boolean; message?: string }> {
    const res = await client.delete('/student/resume');
    return res.data;
  },
};
