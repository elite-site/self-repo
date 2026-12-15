export interface AdminResumeJob {
  id: string;
  studentId: string;
  status: string;
  template: string;
  attempt: number;
  maxAttempts: number;
  retryAt: string | null;
  emailedAt: string | null;
  adoptedAt: string | null;
  discardedAt: string | null;
  errorSummary: string | null;
  createdAt: string;
  updatedAt: string;
  student?: { name: string | null; rollNo: string; email: string | null } | null;
}
