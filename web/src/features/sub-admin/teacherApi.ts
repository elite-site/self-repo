const ADMIN_TOKEN_STORAGE_KEY = 'elite_admin_sso_token';

function headers(extra?: Record<string, string>): Record<string, string> {
  const result: Record<string, string> = { Accept: 'application/json', ...extra };
  if (typeof window !== 'undefined') {
    try {
      const token = window.localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
      if (token) result.Authorization = `Bearer ${token}`;
    } catch {
      // ignore storage errors
    }
  }
  return result;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: headers(init?.headers as Record<string, string> | undefined),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || err?.error || `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export interface TeacherProfile {
  id: string;
  username: string | null;
  email: string | null;
  role: 'TEACHER';
  assignedYear: number | null;
  assignedSection: string | null;
}

export interface TeacherStudentRow {
  id: string;
  rollNo: string;
  name: string;
  email: string | null;
  year: number;
  section: string;
  branch: string;
  status: string;
  headline: string | null;
  photoUrl: string | null;
  hasVideo: boolean;
  videoStatus: string | null;
  hasResume: boolean;
  resumeStatus: string | null;
  projectCount: number;
  achievementCount: number;
  certificateCount: number;
}

export interface TeacherStudentsResponse {
  scope: 'class' | 'all';
  assignedClass: { year: number | null; section: string | null };
  data: TeacherStudentRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  updatedAt: string;
}

export interface TeacherStudentDetail {
  id: string;
  rollNo: string;
  name: string;
  email: string | null;
  year: number;
  section: string;
  branch: string;
  status: string;
  profile: {
    id: string;
    headline: string | null;
    bio: string | null;
    linkedinUrl: string | null;
    githubUrl: string | null;
    portfolioUrl: string | null;
    photoUrl: string | null;
    skills: string[];
  } | null;
  introVideos: Array<{ id: string; filename: string | null; status: string; streamUrl: string | null; submittedAt: string }>;
  resumes: Array<{ id: string; filename: string | null; status: string; fileUrl: string | null; submittedAt: string }>;
  projects: Array<{ id: string; title: string; description: string | null; technologies: string[]; githubUrl: string | null; status: string }>;
  achievements: Array<{ id: string; title: string; organization: string | null; status: string; proofUrl: string | null }>;
  certificates: Array<{ id: string; title: string; issuer: string | null; status: string; fileUrl: string | null }>;
  integrations: {
    github: { login: string; syncStatus: string; lastSyncedAt: string | null; showcasedRepos: Array<{ id: string; name: string; primaryLanguage: string | null; stars: number; htmlUrl: string }> } | null;
    leetcode: { handle: string; totalSolved: number; easySolved: number; mediumSolved: number; hardSolved: number; contestRating: number | null; lastSyncedAt: string | null } | null;
    codechef: { handle: string; verified: boolean; currentRating: number | null; maxRating: number | null; stars: number | null; totalSolved: number | null; lastSyncedAt: string | null } | null;
  };
  updatedAt: string;
}

export interface ReviewRemarkItem {
  id: string;
  entityType: string;
  entityId: string;
  authorId: string;
  authorName: string;
  note: string;
  createdAt: string;
}

export interface TeacherModerationItem {
  id: string;
  type: string;
  itemType?: string;
  studentName?: string;
  studentRoll?: string;
  studentYear?: number;
  studentSection?: string;
  title?: string;
  description?: string | null;
  status: string;
  reviewNote?: string | null;
  submittedAt?: string;
  isLocked: boolean;
  remarks: ReviewRemarkItem[];
}

export interface TeacherVoteCandidate {
  id: string;
  studentId: string;
  displayOrder: number;
  student: { id: string; name: string; rollNo: string; year: number; section: string } | null;
  voteCount: number | null;
  hasVotes: boolean;
}

export interface TeacherVoteCampaign {
  id: string;
  title: string;
  description: string | null;
  rule: 'ONE_TOTAL' | 'ONE_PER_CANDIDATE' | 'FIXED_COUNT';
  fixedCount: number | null;
  status: string;
  startsAt: string | null;
  endsAt: string | null;
  eligibleYear: number | null;
  eligibleSection: string | null;
  resultsVisibility: 'LIVE' | 'AFTER_END';
  createdByAdminId: string | null;
  canManage: boolean;
  isOwner: boolean;
  totalVotes: number;
  canSeeResults: boolean;
  candidates: TeacherVoteCandidate[];
}

export interface TeacherAnnouncement {
  id: string;
  title: string;
  message: string;
  priority: 'low' | 'normal' | 'high';
  status: string;
  targetAll: boolean;
  targetYear: number | null;
  targetSection: string | null;
  publishedAt: string | null;
  createdBy: string;
  createdByAdminId: string | null;
  isOwner: boolean;
  canManage: boolean;
  createdAt: string;
}

export interface TeacherAnalyticsData {
  totalStudents: number;
  totalProfiles: number;
  pendingModeration: number;
  pendingBreakdown: {
    videos: number;
    resumes: number;
    projects: number;
    achievements: number;
    certificates: number;
  };
  activeCampaigns: number;
  publishedAnnouncements: number;
  yearDistribution: Array<{ year: number; count: number }>;
  readOnly: true;
  updatedAt: string;
}

export const teacherApi = {
  getMe: () => requestJson<TeacherProfile>('/admin/api/teacher/me'),

  getStudents: (params: { scope: 'class' | 'all'; year?: string; section?: string; search?: string; uploaded?: string; page?: number }) => {
    const qs = new URLSearchParams({ scope: params.scope, page: String(params.page ?? 1), limit: '25' });
    if (params.year) qs.set('year', params.year);
    if (params.section) qs.set('section', params.section);
    if (params.search) qs.set('search', params.search);
    if (params.uploaded) qs.set('uploaded', params.uploaded);
    return requestJson<TeacherStudentsResponse>(`/admin/api/teacher/students?${qs.toString()}`);
  },

  getExportUrl: (params: { scope: 'class' | 'all'; year?: string; section?: string; search?: string; uploaded?: string }) => {
    const qs = new URLSearchParams({ scope: params.scope });
    if (params.year) qs.set('year', params.year);
    if (params.section) qs.set('section', params.section);
    if (params.search) qs.set('search', params.search);
    if (params.uploaded) qs.set('uploaded', params.uploaded);
    return `/admin/api/teacher/students/export?${qs.toString()}`;
  },

  getStudentDetail: (id: string) =>
    requestJson<TeacherStudentDetail>(`/admin/api/teacher/students/${encodeURIComponent(id)}`),

  getModeration: (type = 'all', status = 'ALL') =>
    requestJson<{ items: TeacherModerationItem[]; updatedAt: string }>(
      `/admin/api/teacher/moderation?type=${encodeURIComponent(type)}&status=${encodeURIComponent(status)}`,
    ),

  decideModeration: (
    type: string,
    id: string,
    action: 'approve' | 'reject' | 'hide' | 'request-changes',
    note?: string,
  ) =>
    requestJson(`/admin/api/teacher/moderation/${encodeURIComponent(type)}/${encodeURIComponent(id)}/decide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, note }),
    }),

  rateSubmission: (id: string, rating: 'GOOD' | 'AVERAGE' | 'POOR') =>
    requestJson(`/admin/api/teacher/submissions/${encodeURIComponent(id)}/rating`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating }),
    }),

  addRemark: (type: string, id: string, note: string) =>
    requestJson<ReviewRemarkItem>(
      `/admin/api/teacher/moderation/${encodeURIComponent(type)}/${encodeURIComponent(id)}/remarks`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note }),
      },
    ),

  getVotes: () => requestJson<{ campaigns: TeacherVoteCampaign[]; updatedAt: string }>('/admin/api/teacher/voting'),

  createVote: (payload: {
    title: string;
    description?: string;
    rule: 'ONE_TOTAL' | 'ONE_PER_CANDIDATE' | 'FIXED_COUNT';
    eligibleYear?: number | null;
    eligibleSection?: string | null;
    resultsVisibility: 'LIVE' | 'AFTER_END';
    candidateStudentIds?: string[];
  }) =>
    requestJson<TeacherVoteCampaign>('/admin/api/teacher/voting', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  updateVote: (id: string, payload: Record<string, unknown>) =>
    requestJson<TeacherVoteCampaign>(`/admin/api/teacher/voting/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  openVote: (id: string) =>
    requestJson<TeacherVoteCampaign>(`/admin/api/teacher/voting/${encodeURIComponent(id)}/open`, { method: 'POST' }),

  closeVote: (id: string) =>
    requestJson<TeacherVoteCampaign>(`/admin/api/teacher/voting/${encodeURIComponent(id)}/close`, { method: 'POST' }),

  deleteVote: (id: string) =>
    requestJson(`/admin/api/teacher/voting/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getAnnouncements: () =>
    requestJson<{ announcements: TeacherAnnouncement[]; updatedAt: string }>('/admin/api/teacher/announcements'),

  createAnnouncement: (payload: {
    title: string;
    message: string;
    priority: 'low' | 'normal' | 'high';
    targetAll: boolean;
    targetYear?: number | null;
    targetSection?: string | null;
  }) =>
    requestJson<TeacherAnnouncement>('/admin/api/teacher/announcements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  updateAnnouncement: (id: string, payload: Record<string, unknown>) =>
    requestJson<TeacherAnnouncement>(`/admin/api/teacher/announcements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  publishAnnouncement: (id: string) =>
    requestJson<TeacherAnnouncement>(`/admin/api/teacher/announcements/${encodeURIComponent(id)}/publish`, {
      method: 'POST',
    }),

  deleteAnnouncement: (id: string) =>
    requestJson(`/admin/api/teacher/announcements/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getAnalytics: () => requestJson<TeacherAnalyticsData>('/admin/api/teacher/analytics'),
};
