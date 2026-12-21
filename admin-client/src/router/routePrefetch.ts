import { queryClient, ADMIN_SESSION_QUERY_KEY } from '@/shared/lib/queryClient';
import { ACTIVE_EVENT_ID } from '@/shared/lib/activeEvent';
import { analyticsApi } from '@/features/analytics/api';
import { getAdminStatsQueryKey } from '@/features/analytics/hooks/usePortalStats';
import { studentsApi } from '@/features/students/api';
import { moderationApi } from '@/features/moderation/api';
import { githubApi } from '@/features/github/api';
import { eventsApi } from '@/features/events/api';
import { announcementsApi } from '@/features/announcements/api';
import { adminResourcesApi } from '@/features/resources/api';
import { settingsApi } from '@/features/settings/api';
import { storageApi } from '@/features/storage/api';
import { rolesApi } from '@/features/roles/api';
import { emailAutomationApi } from '@/features/email-automation/api';
import { registrationsApi } from '@/features/registrations/api';
import { adminCodeChefApi } from '@/features/codechef/api';
import { adminResumesApi } from '@/features/resumes/api';
import { apiClient } from '@/shared/api/client';
import { learningAdminApi } from '@/features/learning/api';
import { ADMIN_COURSES_KEY } from '@/features/learning/hooks/useAdminCourses';
import { ADMIN_EVENTS_QUERY_KEY } from '@/features/events/hooks/useEvents';

type AdminRouteLoader = () => Promise<unknown>;
type AdminDataLoader = () => Promise<void>;

const ADMIN_ROUTE_LOADERS: Record<string, AdminRouteLoader> = {
  home: () => import('@/features/analytics/pages/SubAdminHomePage'),
  dashboard: () => import('@/features/analytics/pages/DashboardPage'),
  students: () => import('@/features/students/pages/StudentsPage'),
  github: () => import('@/features/github/pages/AdminGithubPage'),
  codechef: () => import('@/features/codechef/pages/AdminCodeChefPage'),
  leetcode: () => import('@/features/leetcode/pages/AdminLeetCodePage'),
  moderation: () => import('@/features/moderation/pages/ModerationPage'),
  submissions: () => import('@/features/moderation/pages/ModerationPage'),
  learning: () => import('@/features/learning/pages/AdminCoursesPage'),
  'learning/course-edit': () => import('@/features/learning/pages/AdminCourseEditPage'),
  'learning/course-enrollments': () => import('@/features/learning/pages/AdminCourseEnrollmentsPage'),
  'learning/course-reports': () => import('@/features/learning/pages/AdminCourseReportsPage'),
  resources: () => import('@/features/resources/pages/AdminResourcesPage'),
  events: () => import('@/features/events/pages/AdminEventsPage'),
  'event-registrations': () => import('@/features/registrations/pages/EventRegistrationsPage'),
  teams: () => import('@/features/registrations/pages/AdminTeamsPage'),
  voting: () => import('@/features/events/pages/VotingManagementPage'),
  'voting-results': () => import('@/features/events/pages/VotingResultsPage'),
  communications: () => import('@/features/announcements/pages/AnnouncementsPage'),
  'email-automation': () => import('@/features/email-automation/pages/EmailAutomationPage'),
  'email-history': () => import('@/features/email-automation/pages/EmailHistoryPage'),
  analytics: () => import('@/features/analytics/pages/AnalyticsPage'),
  exports: () => import('@/features/registrations/pages/ExportsPage'),
  storage: () => import('@/features/storage/pages/StoragePage'),
  roles: () => import('@/features/roles/pages/RolesPermissionsPage'),
  'audit-logs': () => import('@/features/activity-log/pages/AuditLogsPage'),
  activity: () => import('@/features/activity-log/pages/AuditLogsPage'),
  'resume-jobs': () => import('@/features/resumes/pages/AdminResumeJobsPage'),
  settings: () => import('@/features/settings/pages/SettingsPage'),
};

/**
 * Query keys and fetchers used by each page's hooks. Prefetching with the
 * exact same key means the page mounts with its data already in the cache, so
 * `isPending` is false and the skeleton is skipped. Keep these keys in sync
 * with the feature hooks that read them.
 */
const ADMIN_DATA_LOADERS: Record<string, AdminDataLoader> = {
  dashboard: () =>
    queryClient.prefetchQuery({
      queryKey: getAdminStatsQueryKey(ACTIVE_EVENT_ID),
      queryFn: () => analyticsApi.getStats(ACTIVE_EVENT_ID),
      staleTime: 60_000,
    }),
  students: () =>
    queryClient.prefetchQuery({
      queryKey: ['admin', 'students', 'index', ACTIVE_EVENT_ID],
      queryFn: ({ signal }) => studentsApi.getStudentIndex(ACTIVE_EVENT_ID, signal),
    }),
  moderation: async () => {
    await Promise.all([
      queryClient.prefetchQuery({
        queryKey: ['admin', 'moderation', 'items'],
        queryFn: async () => (await moderationApi.getModerationItems('all', 'ALL')).items ?? [],
      }),
      queryClient.prefetchQuery({
        queryKey: ['admin', 'moderation', 'github-projects'],
        queryFn: async () => (await githubApi.getGithubShowcasedProjects()).items ?? [],
      }),
    ]);
  },
  github: () =>
    queryClient.prefetchQuery({
      queryKey: ['admin', 'github', '', 'all'],
      queryFn: async () => {
        const [overview, logs] = await Promise.all([
          githubApi.getGithubOverview({ search: '', limit: 50 }),
          githubApi.getGithubLogs({}),
        ]);
        return {
          overview: overview || { total: 0, accounts: [] },
          logs: logs || [],
        };
      },
    }),
  codechef: async () => {
    const filters = { page: 1, limit: 20 };
    await Promise.all([
      queryClient.prefetchQuery({
        queryKey: ['admin', 'codechef', 'students', filters],
        queryFn: () => adminCodeChefApi.getStudents(filters),
      }),
      queryClient.prefetchQuery({
        queryKey: ['admin', 'codechef', 'stats'],
        queryFn: () => adminCodeChefApi.getStats(),
      }),
      queryClient.prefetchQuery({
        queryKey: ['admin', 'codechef', 'leaderboard', undefined],
        queryFn: () => adminCodeChefApi.getLeaderboard({ year: undefined, limit: 10 }),
      }),
    ]);
  },
  resources: () =>
    queryClient.prefetchQuery({
      queryKey: ['admin-resources', {}],
      queryFn: () => adminResourcesApi.getResources({}),
    }),
  events: () =>
    queryClient.prefetchQuery({
      queryKey: ['admin', 'events'],
      queryFn: async () => (await eventsApi.getEvents()).events || [],
    }),
  'event-registrations': async () => {
    await Promise.all([
      queryClient.prefetchQuery({
        queryKey: ['admin', 'events'],
        queryFn: async () => (await eventsApi.getEvents()).events || [],
      }),
      queryClient.prefetchQuery({
        queryKey: ['admin', 'registrations', { page: 1, limit: 20 }],
        queryFn: () => registrationsApi.getRegistrations({ page: 1, limit: 20 }),
      }),
    ]);
  },
  voting: () =>
    queryClient.prefetchQuery({
      queryKey: ['admin', 'voting-campaigns'],
      queryFn: async () => (await eventsApi.getVotingCampaigns()).campaigns || [],
    }),
  communications: () =>
    queryClient.prefetchQuery({
      queryKey: ['admin', 'announcements'],
      queryFn: async () => {
        const res = await announcementsApi.getAnnouncements();
        return Array.isArray(res) ? res : (res?.announcements ?? []);
      },
    }),
  'email-automation': () =>
    queryClient.prefetchQuery({
      queryKey: ['admin', 'email-automation'],
      queryFn: async () => {
        const [autoRes, tempRes] = await Promise.all([
          emailAutomationApi.getEmailAutomations(),
          emailAutomationApi.getEmailTemplates(),
        ]);
        return {
          automations: autoRes.automations || [],
          templates: tempRes.templates || [],
          provider: autoRes.provider ?? null,
        };
      },
    }),
  'email-history': () =>
    queryClient.prefetchQuery({
      queryKey: ['admin', 'email-history'],
      queryFn: () => emailAutomationApi.getEmailHistory(),
    }),
  analytics: () =>
    queryClient.prefetchQuery({
      queryKey: ['admin', 'analytics'],
      queryFn: () => analyticsApi.getAnalytics(),
    }),
  storage: () =>
    queryClient.prefetchQuery({
      queryKey: ['admin', 'storage'],
      queryFn: () => storageApi.getStorageStats(),
    }),
  roles: () =>
    queryClient.prefetchQuery({
      queryKey: ['admin', 'roles'],
      queryFn: () => rolesApi.getRoles(),
    }),
  'resume-jobs': () =>
    queryClient.prefetchQuery({
      queryKey: ['admin', 'resume-jobs'],
      queryFn: () => adminResumesApi.listJobs(),
    }),
  leetcode: () =>
    queryClient.prefetchQuery({
      queryKey: ['admin-leetcode-leaderboard'],
      queryFn: async () => {
        const res = await apiClient.get('/admin/api/leetcode/leaderboard?limit=100');
        return res.data.students;
      },
      staleTime: 60_000,
    }),
  learning: () => {
    const params = { search: undefined, page: 1, limit: 10 };
    return queryClient.prefetchQuery({
      queryKey: [...ADMIN_COURSES_KEY, params],
      queryFn: () => learningAdminApi.getCourses(params),
    });
  },
  teams: () =>
    queryClient.prefetchQuery({
      queryKey: ADMIN_EVENTS_QUERY_KEY,
      queryFn: async () => {
        const res = await eventsApi.getEvents();
        return res.events || [];
      },
    }),
  settings: () =>
    queryClient.prefetchQuery({
      queryKey: ['admin', 'settings'],
      queryFn: () => settingsApi.getSettings(),
    }),
};

const prefetchedChunks = new Set<string>();

const HOT_ADMIN_TABS = ['students', 'moderation', 'events', 'communications', 'analytics'] as const;

function normalizeTab(tabOrPath: string): string {
  const clean = tabOrPath.split('?')[0].split('#')[0].replace(/^\/admin\/?/, '').replace(/^\//, '');
  const firstSegment = clean.split('/')[0];
  return firstSegment || 'dashboard';
}

function normalizeChunkKey(tabOrPath: string): string {
  const clean = tabOrPath.split('?')[0].split('#')[0].replace(/^\/admin\/?/, '').replace(/^\//, '').replace(/\/+$/, '');
  if (/^learning\/courses\/[^/]+\/enrollments$/.test(clean)) return 'learning/course-enrollments';
  if (/^learning\/courses\/[^/]+\/reports$/.test(clean) || /^learning\/reports\/[^/]+$/.test(clean)) {
    return 'learning/course-reports';
  }
  if (/^learning\/courses\/[^/]+(\/edit)?$/.test(clean)) return 'learning/course-edit';
  return normalizeTab(tabOrPath);
}

/** Downloads only the page's JS chunk. Cheap, so it is safe to call at idle. */
export function prefetchAdminRouteChunk(tabOrPath: string): void {
  const key = normalizeChunkKey(tabOrPath);
  if (prefetchedChunks.has(key)) return;
  prefetchedChunks.add(key);
  void ADMIN_ROUTE_LOADERS[key]?.();
}

/**
 * Starts fetching the page's data before the user clicks. Only runs for a
 * signed-in admin: a 401 from an anonymous prefetch would clear the session.
 */
export function prefetchAdminRouteData(tabOrPath: string): void {
  if (typeof window === 'undefined') return;
  if (!queryClient.getQueryData(ADMIN_SESSION_QUERY_KEY)) return;
  const tab = normalizeTab(tabOrPath);
  const load = ADMIN_DATA_LOADERS[tab];
  if (!load) return;
  void load();
}

/** Prefetches both the chunk and the data for a route. */
export function prefetchAdminRoute(tabOrPath: string): void {
  prefetchAdminRouteChunk(tabOrPath);
  prefetchAdminRouteData(tabOrPath);
}

export function prefetchActiveAdminRoute(): void {
  if (typeof window === 'undefined') return;
  if (!window.location.pathname.startsWith('/admin')) return;
  prefetchAdminRouteChunk(window.location.pathname);
}

/** Warms the JS chunks of the most-visited tabs after login, when the browser is idle. */
export function prefetchHotAdminRouteChunks(): void {
  for (const tab of HOT_ADMIN_TABS) {
    prefetchAdminRouteChunk(tab);
  }
}
