import { TtlCache } from '../../../utils/ttlCache';
import { onPrismaModelMutation } from '../../../infrastructure/prismaMutationHook';
import * as adminRepo from '../admin.repository';

type StatsCounts = Awaited<ReturnType<typeof adminRepo.getAdminStatsCounts>>;
type VideoGroup = StatsCounts['videoGroups'][number];
type RatingGroup = StatsCounts['ratingGroups'][number];
type AnalyticsPayload = Awaited<ReturnType<typeof adminRepo.getAnalyticsCounts>>;

export interface AdminStatsSection {
  label: string;
  year: number;
  branch: string;
  section: string;
  submitted: number;
}

export interface AdminStatsPayload {
  eventId: string;
  totalSubmissions: number;
  totalVideos: number;
  totalRated: number;
  byYear: Record<string, number>;
  bySection: AdminStatsSection[];
  byStatus: Record<string, number>;
  byRating: Record<string, number>;
  overTime: Array<{ date: string; count: number }>;
  portal: {
    totalStudents: number;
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
}

// Both endpoints run a burst of aggregate queries against the same tables.
// A short TTL is not enough on its own: without `wrap`, every concurrent miss
// (three admins opening the dashboard within the same second) runs the whole
// burst. `wrap` makes the burst happen once and share the result.
const STATS_TTL_MS = 5 * 60_000;
const ANALYTICS_TTL_MS = 5 * 60_000;
const SUB_ADMIN_HOME_TTL_MS = 20_000;

const adminStatsCache = new TtlCache<AdminStatsPayload>(STATS_TTL_MS, 10);
const portalAnalyticsCache = new TtlCache<AnalyticsPayload>(ANALYTICS_TTL_MS, 1);
const subAdminHomeCache = new TtlCache<SubAdminHomePayload>(SUB_ADMIN_HOME_TTL_MS, 200);

export function clearAdminStatsCaches(): void {
  adminStatsCache.clear();
  portalAnalyticsCache.clear();
  subAdminHomeCache.clear();
}

onPrismaModelMutation(
  [
    'Student',
    'StudentProfile',
    'Submission',
    'IntroVideo',
    'Project',
    'Achievement',
    'Certificate',
    'Resume',
    'Event',
    'EventRegistration',
    'Team',
    'TeamMember',
    'VotingCampaign',
    'Vote',
    'ActivityLog',
  ],
  clearAdminStatsCaches,
);

function formatYearLabel(y: number | string): string {
  const num = parseInt(String(y), 10);
  if (isNaN(num)) return String(y);
  if (num === 2) return '2nd Year';
  if (num === 3) return '3rd Year';
  if (num === 4) return '4th Year';
  return `${num}th Year`;
}

async function buildAdminStats(eventId: string): Promise<AdminStatsPayload> {
  const counts = await adminRepo.getAdminStatsCounts(eventId);

  const bySection: AdminStatsSection[] = counts.videoGroups
    .map((g: VideoGroup) => ({
      label: `${formatYearLabel(g.year)} · ${(g.branch || 'IT').trim()}-${(g.section || '').trim()}`,
      year: g.year,
      branch: g.branch,
      section: g.section,
      submitted: g._count?._all || 0,
    }))
    .sort((a, b) => {
      if (a.year !== b.year) return a.year - b.year;
      if (a.branch !== b.branch) return a.branch.localeCompare(b.branch);
      return a.section.localeCompare(b.section);
    });

  const byYear: Record<string, number> = {};
  counts.videoGroups.forEach((g: VideoGroup) => {
    const key = `Year ${g.year}`;
    byYear[key] = (byYear[key] || 0) + (g._count?._all || 0);
  });

  const byStatus: Record<string, number> = {};
  (['SUBMITTED', 'UNDER_REVIEW', 'REJECTED'] as const).forEach((s) => {
    byStatus[s] = 0;
  });

  const byRating: Record<string, number> = {};
  counts.ratingGroups.forEach((g: RatingGroup) => {
    if (g.rating) byRating[g.rating] = g._count?._all || 0;
  });

  return {
    eventId,
    totalSubmissions: counts.totalVideos,
    totalVideos: counts.totalVideos,
    totalRated: counts.totalRated,
    byYear,
    bySection,
    byStatus,
    byRating,
    overTime: counts.overTimeRows.map((row) => ({ date: row.date, count: row.count })),
    portal: {
      totalStudents: counts.totalStudents,
      totalProfiles: counts.totalProfiles,
      totalProjects: counts.totalProjects,
      totalAchievements: counts.totalAchievements,
      totalCertificates: counts.totalCertificates,
      totalResumes: counts.totalResumes,
      totalEvents: counts.totalEvents,
      totalRegistrations: counts.totalRegistrations,
      totalCampaigns: counts.totalCampaigns,
      totalVotes: counts.totalVotes,
      pendingModeration:
        (counts.pendingProjects || 0) +
        (counts.pendingAchievements || 0) +
        (counts.pendingCertificates || 0) +
        (counts.pendingResumes || 0),
    },
  };
}

export async function getAdminStats(eventId: string) {
  const cached = adminStatsCache.get(eventId);
  if (cached) return { data: cached, cached: true };

  const data = await adminStatsCache.wrap(eventId, () => buildAdminStats(eventId));
  return { data, cached: false };
}

export async function getPortalAnalytics(): Promise<AnalyticsPayload> {
  return portalAnalyticsCache.wrap('portal', () => adminRepo.getAnalyticsCounts());
}

export interface SubAdminHomePayload {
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

function computeStreaks(daily: Array<{ date: string; count: number }>) {
  const activeDates = new Set(daily.filter((d) => d.count > 0).map((d) => d.date));
  const sorted = Array.from(activeDates).sort();
  let longestStreak = 0;
  let running = 0;
  let prevTime: number | null = null;

  for (const dateStr of sorted) {
    const t = new Date(`${dateStr}T00:00:00Z`).getTime();
    if (prevTime !== null && t - prevTime === 86_400_000) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevTime = t;
  }

  let currentStreak = 0;
  const cursor = new Date();
  cursor.setUTCHours(0, 0, 0, 0);
  // Allow streak to continue if today has no activity yet but yesterday does
  const todayKey = cursor.toISOString().slice(0, 10);
  if (!activeDates.has(todayKey)) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  while (activeDates.has(cursor.toISOString().slice(0, 10))) {
    currentStreak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return { currentStreak, longestStreak, activeDays: activeDates.size };
}

export async function getSubAdminHome(user: {
  userId: string;
  role?: string;
  username?: string;
  email?: string;
}): Promise<SubAdminHomePayload> {
  const role = user.role || 'TEACHER';
  const identifiers = Array.from(
    new Set([user.email, user.username, user.userId].filter((v): v is string => Boolean(v?.trim()))),
  );
  const cacheKey = `${user.userId}:${role}`;

  return subAdminHomeCache.wrap(cacheKey, async () => {
    const sinceDate = new Date();
    sinceDate.setUTCDate(sinceDate.getUTCDate() - 365);

    const includeEvents = role === 'EVENT_MANAGER' || role === 'ADMIN' || role === 'SUPER_ADMIN';
    const includeModeration = role === 'TEACHER' || role === 'MODERATOR' || role === 'ADMIN' || role === 'SUPER_ADMIN';

    const raw = await adminRepo.getSubAdminHomeRaw({
      identifiers,
      includeEvents,
      includeModeration,
      sinceDate,
    });

    const totalActions = raw.dailyContributions.reduce((sum, d) => sum + d.count, 0);
    const { currentStreak, longestStreak, activeDays } = computeStreaks(raw.dailyContributions);

    return {
      role,
      identifiers,
      metrics: {
        totalStudents: raw.totalStudents,
        reviewedByMe: raw.reviewedByMe,
        pendingModeration:
          raw.pendingVideos +
          raw.pendingResumes +
          raw.pendingAchievements +
          raw.pendingCertificates +
          raw.pendingProjects,
        pendingBreakdown: {
          videos: raw.pendingVideos,
          resumes: raw.pendingResumes,
          achievements: raw.pendingAchievements,
          certificates: raw.pendingCertificates,
          projects: raw.pendingProjects,
        },
        openEvents: raw.openEvents,
        activeCampaigns: raw.activeCampaigns,
      },
      heatmap: {
        totalActions,
        activeDays,
        currentStreak,
        longestStreak,
        dailyContributions: raw.dailyContributions,
      },
      recentActivity: raw.recentActivity,
      timestamp: new Date().toISOString(),
    };
  });
}
