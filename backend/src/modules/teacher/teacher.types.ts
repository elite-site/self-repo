export interface TeacherSessionInfo {
  id: string;
  username: string | null;
  email: string | null;
  role: 'TEACHER';
  assignedYear: number | null;
  assignedSection: string | null;
}

export interface TeacherStudentsQuery {
  scope?: 'class' | 'all';
  year?: number | null;
  section?: string | null;
  search?: string;
  uploaded?: 'yes' | 'no' | '';
  page: number;
  limit: number;
}

export type TeacherModerationDecision = 'approve' | 'reject' | 'hide' | 'request-changes';

export type TeacherModerationEntityType =
  | 'videos'
  | 'resumes'
  | 'achievements'
  | 'certificates'
  | 'projects'
  | 'submissions';
