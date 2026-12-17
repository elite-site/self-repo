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

const adminStatsCache = new TtlCache<AdminStatsPayload>(STATS_TTL_MS, 10);
const portalAnalyticsCache = new TtlCache<AnalyticsPayload>(ANALYTICS_TTL_MS, 1);

export function clearAdminStatsCaches(): void {
  adminStatsCache.clear();
  portalAnalyticsCache.clear();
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
