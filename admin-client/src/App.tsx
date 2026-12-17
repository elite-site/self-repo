import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import type { RouteObject } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Sidebar,
  AdminHeader,
  AdminTab,
  PageTransition,
  AdminBottomTabBar,
} from '@/shared/layout';
import { AdminSparkCompanion } from '@/shared/mascot';
import { useKeyboardOpen } from '@/shared/hooks/useKeyboardOpen';
import { BrandedLoading, ConfirmProvider, LoginPage } from '@/shared/ui';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import { AdminUser } from '@/shared/types';
import { authApi, ApiError } from '@/shared/api';
import { ADMIN_SESSION_QUERY_KEY, clearPersistedQueryCache } from '@/shared/lib/queryClient';
import { prefetchActiveAdminRoute, prefetchHotAdminRouteChunks } from '@/router/routePrefetch';
import { usePortalStats } from '@/features/analytics/hooks/usePortalStats';
import { useTheme } from './context/ThemeContext';

// Direct page-level lazy imports avoid bundling unrelated sibling pages from feature barrels.
const DashboardPage = React.lazy(() => import('@/features/analytics/pages/DashboardPage'));
const StudentsPage = React.lazy(() => import('@/features/students/pages/StudentsPage'));
const ModerationPage = React.lazy(() => import('@/features/moderation/pages/ModerationPage'));
const AdminEventsPage = React.lazy(() => import('@/features/events/pages/AdminEventsPage'));
const EventRegistrationsPage = React.lazy(() => import('@/features/registrations/pages/EventRegistrationsPage'));
const VotingManagementPage = React.lazy(() => import('@/features/events/pages/VotingManagementPage'));
const VotingResultsPage = React.lazy(() => import('@/features/events/pages/VotingResultsPage'));
const AnnouncementsPage = React.lazy(() => import('@/features/announcements/pages/AnnouncementsPage'));
const EmailAutomationPage = React.lazy(() => import('@/features/email-automation/pages/EmailAutomationPage'));
const EmailHistoryPage = React.lazy(() => import('@/features/email-automation/pages/EmailHistoryPage'));
const AnalyticsPage = React.lazy(() => import('@/features/analytics/pages/AnalyticsPage'));
const ExportsPage = React.lazy(() => import('@/features/registrations/pages/ExportsPage'));
const StoragePage = React.lazy(() => import('@/features/storage/pages/StoragePage'));
const AdminResourcesPage = React.lazy(() => import('@/features/resources/pages/AdminResourcesPage'));
const RolesPermissionsPage = React.lazy(() => import('@/features/roles/pages/RolesPermissionsPage'));
const AuditLogsPage = React.lazy(() => import('@/features/activity-log/pages/AuditLogsPage'));
const AdminResumeJobsPage = React.lazy(() => import('@/features/resumes/pages/AdminResumeJobsPage'));
const SettingsPage = React.lazy(() => import('@/features/settings/pages/SettingsPage'));
const AdminGithubPage = React.lazy(() => import('@/features/github/pages/AdminGithubPage'));
const AdminCodeChefPage = React.lazy(() => import('@/features/codechef/pages/AdminCodeChefPage'));
const AdminCoursesPage = React.lazy(() => import('@/features/learning/pages/AdminCoursesPage'));
const AdminCourseEditPage = React.lazy(() => import('@/features/learning/pages/AdminCourseEditPage'));
const AdminCourseEnrollmentsPage = React.lazy(() => import('@/features/learning/pages/AdminCourseEnrollmentsPage'));
const AdminCourseReportsPage = React.lazy(() => import('@/features/learning/pages/AdminCourseReportsPage'));

// Start downloading the active route chunk immediately so it loads in parallel with `/admin/me`.
prefetchActiveAdminRoute();

const PageLoadingFallback: React.FC = () => (
  <BrandedLoading message="Loading Module" fullScreen={false} />
);

// ──────────────────────────────────────────────
// Layout components
// ──────────────────────────────────────────────

interface AuthContextValue {
  user: AdminUser | null;
  authChecking: boolean;
  authError: string | null;
  completeLogin: (user: AdminUser) => void;
  logout: () => Promise<void>;
  retryAuthCheck: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export const useAuth = () => {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const { setAdminUser } = useTheme();

  const { data, error, isPending, refetch } = useQuery<AdminUser | null>({
    queryKey: ADMIN_SESSION_QUERY_KEY,
    queryFn: async () => {
      const res = await authApi.getMe();
      return res.authenticated && res.user ? res.user : null;
    },
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const user = data ?? null;
  const errorStatus = error instanceof ApiError ? error.status : (error as { status?: number } | null)?.status ?? null;
  const unauthorized = errorStatus === 401 || errorStatus === 403;
  const authError =
    !user && error && !unauthorized
      ? errorStatus
        ? `Could not reach the server (HTTP ${errorStatus}). Please retry.`
        : 'Could not reach the server. Please check your connection and retry.'
      : null;
  // Block the shell only on a cold load with no cached session snapshot.
  const authChecking = !user && isPending;

  useEffect(() => {
    setAdminUser(user);
  }, [user, setAdminUser]);

  useEffect(() => {
    if (error && unauthorized) {
      queryClient.setQueryData<AdminUser | null>(ADMIN_SESSION_QUERY_KEY, null);
      clearPersistedQueryCache();
    }
  }, [error, unauthorized, queryClient]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleExpired = () => {
      queryClient.setQueryData<AdminUser | null>(ADMIN_SESSION_QUERY_KEY, null);
      clearPersistedQueryCache();
    };
    window.addEventListener('admin-session-expired', handleExpired);
    return () => window.removeEventListener('admin-session-expired', handleExpired);
  }, [queryClient]);

  const retryAuthCheck = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const completeLogin = useCallback(
    (newUser: AdminUser) => {
      queryClient.setQueryData<AdminUser | null>(ADMIN_SESSION_QUERY_KEY, newUser);
      setAdminUser(newUser);
    },
    [queryClient, setAdminUser],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch (err) {
      console.error('Logout failed', err);
    } finally {
      queryClient.removeQueries();
      clearPersistedQueryCache();
      setAdminUser(null);
    }
  }, [queryClient, setAdminUser]);

  return (
    <AuthContext.Provider value={{ user, authChecking, authError, completeLogin, logout, retryAuthCheck }}>
      {children}
    </AuthContext.Provider>
  );
};

export const ProtectedLayout: React.FC = () => {
  const { user, authChecking, authError, completeLogin, logout, retryAuthCheck } = useAuth();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const keyboardOpen = useKeyboardOpen();
  const portalStats = usePortalStats();
  const location = useLocation();
  const navigate = useNavigate();

  // After sign-in, warm the JS chunks of the busiest tabs while the browser is
  // idle. Data is prefetched on hover/focus/touch, so this only costs bandwidth
  // for the small page shells.
  useEffect(() => {
    if (!user) return undefined;
    if (typeof window === 'undefined') return undefined;
    if (typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(prefetchHotAdminRouteChunks, { timeout: 3000 });
      return () => window.cancelIdleCallback(idleId);
    }
    const timeoutId = window.setTimeout(prefetchHotAdminRouteChunks, 1200);
    return () => window.clearTimeout(timeoutId);
  }, [user]);

  const pathTabs: AdminTab[] = [
    'dashboard', 'submissions', 'students', 'github', 'codechef', 'moderation',
    'learning',
    'events', 'event-registrations', 'voting', 'voting-results',
    'communications', 'email-automation', 'email-history', 'analytics',
    'exports', 'storage', 'resources', 'roles', 'audit-logs', 'resume-jobs', 'settings'
  ];

  const currentPath = location.pathname.replace('/admin', '') || '/dashboard';
  const currentTab = pathTabs.find(t => currentPath === `/${t}` || currentPath === `/${t}/` || currentPath.startsWith(`/${t}/`)) || 'dashboard';

  if (authChecking) {
    return <BrandedLoading message="Verifying Organizer Session" />;
  }

  if (!user) {
    if (authError) {
      return (
        <div className="min-h-[100dvh] bg-surface-canvas flex items-center justify-center p-6">
          <div className="max-w-md text-center surface p-8">
            <h1 className="text-lg font-semibold text-ink mb-2">Unable to verify your session</h1>
            <p className="text-sm text-ink-muted mb-6">{authError}</p>
            <button
              type="button"
              onClick={retryAuthCheck}
              className="btn btn-primary cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      );
    }
    return (
      <Suspense fallback={<BrandedLoading message="Loading Login" />}>
        <LoginPage onLoginSuccess={completeLogin} />
      </Suspense>
    );
  }

  const pendingModeration = portalStats?.portal?.pendingModeration || 0;

  return (
    <div className="min-h-[100dvh] bg-surface flex flex-row w-full overflow-hidden">
      {/* 1. LEFT VERTICAL SIDEBAR (DESKTOP) */}
      <div className="hidden md:block shrink-0">
        <Sidebar
          activeTab={currentTab}
          onSelectTab={(tab) => navigate(`/admin/${tab}`)}
          onLogout={logout}
        />
      </div>

      {/* 2. MOBILE SIDEBAR OVERLAY */}
      {mobileSidebarOpen && (
        <div className="md:hidden fixed inset-0 z-modal bg-scrim flex">
          <div className="w-64 bg-surface h-full shadow-drawer relative border-r border-edge animate-drawer-in">
            <Sidebar
              activeTab={currentTab}
              onSelectTab={(tab) => {
                navigate(`/admin/${tab}`);
                setMobileSidebarOpen(false);
              }}
              onLogout={logout}
            />
          </div>
          <div
            className="flex-1 h-full cursor-pointer"
            onClick={() => setMobileSidebarOpen(false)}
          />
        </div>
      )}

      {/* 3. RIGHT MAIN CONTENT AREA */}
      <div
        ref={scrollContainerRef}
        className="flex-1 flex flex-col min-w-0 h-[100dvh] overflow-y-auto bg-surface-canvas"
      >
        {/* TOP HEADER BAR */}
        <AdminHeader
          user={user}
          portalStats={portalStats}
          onToggleMobileSidebar={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          onLogout={logout}
        />

        {/* MAIN WORKSPACE VIEW */}
        <main className="flex-1 p-5 pb-24 sm:p-8 md:pb-8 max-w-canvas w-full mx-auto">
          <ErrorBoundary>
            <Suspense fallback={<PageLoadingFallback />}>
              <PageTransition>
                <Outlet />
              </PageTransition>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      {/* 4. MOBILE IPHONE FLOATING TAB DOCK & DRAGGABLE MORE SHEET */}
      <AdminBottomTabBar
        activeTab={currentTab}
        pendingModeration={pendingModeration}
        onSelectTab={(tab) => navigate(`/admin/${tab}`)}
        onLogout={logout}
        scrollContainerRef={scrollContainerRef}
        onMoreOpenChange={setMoreSheetOpen}
      />

      {/* 5. OPS CO-PILOT SPARK COMPANION */}
      <AdminSparkCompanion
        pendingModeration={pendingModeration}
        activeTab={currentTab}
        hidden={moreSheetOpen || keyboardOpen}
      />
    </div>
  );
};

// ──────────────────────────────────────────────
// Router creation
const RootRouterError: React.FC = () => (
  <div className="min-h-screen bg-surface-canvas flex items-center justify-center p-6 text-center">
    <div className="surface p-8 rounded-xl max-w-md w-full border border-edge">
      <h2 className="text-lg font-semibold text-ink mb-2">Something went wrong</h2>
      <p className="text-sm text-ink-muted mb-4">We were unable to load this section of the portal.</p>
      <button
        type="button"
        onClick={() => window.location.assign('/admin/dashboard')}
        className="btn btn-primary cursor-pointer text-sm"
      >
        Return to Dashboard
      </button>
    </div>
  </div>
);

/**
 * Routes rendered inside the admin shell. Exported so the navigation contract
 * (one audit page, with `/activity` kept as a legacy alias) can be tested
 * without mounting the whole application.
 */
export const adminRoutes: RouteObject[] = [
  { index: true, element: <Navigate to="/admin/dashboard" replace /> },
  { path: 'dashboard', element: <DashboardPage /> },
  { path: 'submissions', element: <Navigate to="/admin/moderation" replace /> },
  { path: 'students', element: <StudentsPage /> },
  { path: 'students/:studentId', element: <StudentsPage /> },
  { path: 'github', element: <AdminGithubPage /> },
  { path: 'codechef', element: <AdminCodeChefPage /> },
  // Legacy path: existing bookmarks point here, so redirect instead of rendering
  // a second implementation of the audit trail.
  { path: 'activity', element: <Navigate to="/admin/audit-logs" replace /> },
  { path: 'moderation', element: <ModerationPage /> },
  { path: 'learning', element: <AdminCoursesPage /> },
  { path: 'learning/courses/:id', element: <AdminCourseEditPage /> },
  { path: 'learning/courses/:id/edit', element: <AdminCourseEditPage /> },
  { path: 'learning/courses/:id/enrollments', element: <AdminCourseEnrollmentsPage /> },
  { path: 'learning/courses/:id/reports', element: <AdminCourseReportsPage /> },
  { path: 'learning/reports/:id', element: <AdminCourseReportsPage /> },
  { path: 'events', element: <AdminEventsPage /> },
  { path: 'event-registrations', element: <EventRegistrationsPage /> },
  { path: 'voting', element: <VotingManagementPage /> },
  { path: 'voting-results', element: <VotingResultsPage /> },
  { path: 'communications', element: <AnnouncementsPage /> },
  { path: 'email-automation', element: <EmailAutomationPage /> },
  { path: 'email-history', element: <EmailHistoryPage /> },
  { path: 'analytics', element: <AnalyticsPage /> },
  { path: 'exports', element: <ExportsPage /> },
  { path: 'storage', element: <StoragePage /> },
  { path: 'resources', element: <AdminResourcesPage /> },
  { path: 'roles', element: <RolesPermissionsPage /> },
  { path: 'audit-logs', element: <AuditLogsPage /> },
  { path: 'resume-jobs', element: <AdminResumeJobsPage /> },
  { path: 'settings', element: <SettingsPage /> },
  { path: '*', element: <Navigate to="/admin/dashboard" replace /> },
];

const router = createBrowserRouter([
  {
    path: '/admin',
    element: <AuthProvider><ProtectedLayout /></AuthProvider>,
    errorElement: <RootRouterError />,
    children: adminRoutes,
  },
  {
    path: '/submissions',
    element: <Navigate to="/admin/moderation" replace />,
  },
  {
    path: '/moderation',
    element: <Navigate to="/admin/moderation" replace />,
  },
  {
    path: '/',
    element: <Navigate to="/admin" replace />,
  },
  {
    path: '*',
    element: <Navigate to="/admin" replace />,
  },
]);

export const App: React.FC = () => {
  return (
    <ErrorBoundary
      fallbackTitle="Application Error"
      fallbackMessage="An unexpected error occurred in the admin portal shell."
    >
      <ConfirmProvider>
        <RouterProvider router={router} />
      </ConfirmProvider>
    </ErrorBoundary>
  );
};

export default App;
