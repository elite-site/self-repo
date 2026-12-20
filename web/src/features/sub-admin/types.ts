export type SubAdminRole = 'TEACHER' | 'MODERATOR' | 'EVENT_MANAGER';

export const ALLOWED_SUB_ADMIN_ROLES: readonly SubAdminRole[] = [
  'TEACHER',
  'MODERATOR',
  'EVENT_MANAGER',
];

export interface SubAdminSession {
  userId: string;
  username?: string | null;
  email?: string | null;
  role: SubAdminRole;
}

export interface SubAdminHomeData {
  role: string;
  identifiers: string[];
  metrics: {
    totalStudents: number;
    reviewedByMe: number;
    pendingModeration: number;
    pendingBreakdown: {
      videos: number;
      resumes: number;
      achievements: number;
      certificates: number;
      projects: number;
    };
    openEvents: number;
    activeCampaigns: number;
  };
  heatmap: {
    totalActions: number;
    activeDays: number;
    currentStreak: number;
    longestStreak: number;
    dailyContributions: Array<{ date: string; count: number }>;
  };
  recentActivity: Array<{
    id: string;
    category: string;
    action: string;
    details: string | null;
    status: string;
    createdAt: string;
  }>;
  timestamp: string;
}

export function isAllowedSubAdminRole(role?: string | null): role is SubAdminRole {
  return Boolean(role && (ALLOWED_SUB_ADMIN_ROLES as readonly string[]).includes(role));
}

export function getSubAdminRoleLabel(role: SubAdminRole): string {
  switch (role) {
    case 'TEACHER':
      return 'Teacher Reviewer';
    case 'MODERATOR':
      return 'Moderator';
    case 'EVENT_MANAGER':
      return 'Event Manager';
  }
}

export type ModerationContentType = 'video' | 'resume' | 'achievement' | 'certificate' | 'project';

export interface SubAdminModerationItem {
  id: string;
  type: ModerationContentType | string;
  itemType?: string;
  studentId?: string;
  studentName?: string;
  studentRoll?: string;
  studentYear?: number;
  studentSection?: string;
  studentBranch?: string;
  title?: string;
  filename?: string;
  description?: string | null;
  status: string;
  isPublic?: boolean;
  reviewNote?: string | null;
  submittedAt?: string;
  createdAt?: string;
  student?: {
    name?: string;
    rollNo?: string;
    year?: number;
    section?: string;
    branch?: string;
  };
}

export interface SubAdminAnalytics {
  summary: {
    totalStudents: number;
    totalSubmissions: number;
    totalRated: number;
    totalProfiles: number;
    totalProjects: number;
    totalAchievements: number;
    totalCertificates: number;
    totalResumes: number;
    totalEvents: number;
    totalRegistrations: number;
    totalCampaigns: number;
    totalVotes: number;
    pendingModeration: number;
  };
  ratings: {
    good: number;
    average: number;
    poor: number;
  };
  yearDistribution: Array<{ year: number; count: number }>;
  timestamp?: string;
}

export interface SubAdminVotingCampaign {
  id: string;
  title: string;
  description?: string | null;
  rule?: string;
  status: string;
  startsAt?: string | null;
  endsAt?: string | null;
  eligibleYear?: number | null;
  eligibleSection?: string | null;
  showResultsPublicly?: boolean;
  _count?: { votes?: number; candidates?: number };
}

export interface SubAdminAnnouncement {
  id: string;
  title: string;
  message: string;
  priority: string;
  status: string;
  targetYear?: number | null;
  targetSection?: string | null;
  targetAll?: boolean;
  publishedAt?: string | null;
  createdBy?: string;
  createdAt: string;
}
