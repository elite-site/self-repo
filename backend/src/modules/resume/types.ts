export type ResumeStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const RESUME_STEP_LABELS: Record<ResumeStep, string> = {
  1: 'Personal',
  2: 'Summary',
  3: 'Education',
  4: 'Skills',
  5: 'Projects',
  6: 'Experience',
  7: 'Achievements',
  8: 'Review & template',
} as const;

export const OPTIONAL_STEPS = new Set<ResumeStep>([2, 6, 7]);

export const RESUME_TEMPLATES = [
  'ats-1',
  'apex-1',
  'lcv-classic',
  'lcv-modern',
  'lcv-minimal',
  'lcv-rows',
  'lcv-two-col',
  'lcv-sidebar',
  'lcv-sidebar-left',
] as const;
export type ResumeTemplateId = (typeof RESUME_TEMPLATES)[number];

export const RESUME_SECTION_ORDERS = ['fresher', 'experienced'] as const;
export type ResumeSectionOrder = (typeof RESUME_SECTION_ORDERS)[number];

// Minimum number of grouped skills required before a job can be created.
export const MIN_SKILLS = 3;
// A resume must contain at least one body item before it can be generated.
export const REQUIRES_AT_LEAST_ONE_OF = ['projects', 'experience', 'achievements'] as const;

export interface JobQueueInfo {
  position: number; // 1-based count of queued jobs ahead of this one
  totalQueued: number;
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
