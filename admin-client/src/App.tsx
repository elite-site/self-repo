import React, { useState, useEffect, useRef, Suspense } from 'react';
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
  useNavigationType,
} from 'react-router-dom';
import type { RouteObject } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Sidebar,
  AdminHeader,
  SubAdminTopBar,
  SubAdminCategorySubNav,
  AdminTab,
  PageTransition,
  AdminBottomTabBar,
} from '@/shared/layout';
import { AdminSparkCompanion } from '@/shared/mascot';
import { useKeyboardOpen } from '@/shared/hooks/useKeyboardOpen';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { BrandedLoading, ConfirmProvider, LoginPage } from '@/shared/ui';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import { AdminUser } from '@/shared/types';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';
import {
  getDefaultPathForRole,
  isPathAllowedForRole,
  isStudentLikeShellRole,
  isTabAllowedForRole,
  ROLE_ALLOWED_TABS,
  isKnownAdminRole,
} from '@/shared/lib/roles';
import {
  prefetchActiveAdminRoute,
  prefetchAdminRouteChunk,
  prefetchHotAdminRouteChunks,
} from '@/router/routePrefetch';
import { usePortalStats } from '@/features/analytics/hooks/usePortalStats';
import { AuthProvider, useAuth, useOptionalAuth } from './context/AuthContext';

export { AuthProvider, useAuth, useOptionalAuth };

// Direct page-level lazy imports avoid bundling unrelated sibling pages from feature barrels.
const DashboardPage = React.lazy(() => import('@/features/analytics/pages/DashboardPage'));
const SubAdminHomePage = React.lazy(() => import('@/features/analytics/pages/SubAdminHomePage'));
const StudentsPage = React.lazy(() => import('@/features/students/pages/StudentsPage'));
const ModerationPage = React.lazy(() => import('@/features/moderation/pages/ModerationPage'));
const AdminEventsPage = React.lazy(() => import('@/features/events/pages/AdminEventsPage'));
const EventRegistrationsPage = React.lazy(() => import('@/features/registrations/pages/EventRegistrationsPage'));
const AdminTeamsPage = React.lazy(() => import('@/features/registrations/pages/AdminTeamsPage'));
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
const AdminLeetCodePage = React.lazy(() => import('@/features/leetcode/pages/AdminLeetCodePage'));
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
// Route & Layout guards
// ──────────────────────────────────────────────

export const RoleRouteGuard: React.FC<{
  user: AdminUser | null;
  children: React.ReactNode;
}> = ({ user, children }) => {
  const location = useLocation();
  if (
    user &&
    (user.role === 'TEACHER' || user.role === 'MODERATOR' || user.role === 'EVENT_MANAGER') &&
    typeof window !== 'undefined' &&
    !import.meta.env.VITEST &&
    !import.meta.env.DEV
  ) {
    window.location.replace('/sub-admin');
    return <BrandedLoading message="Redirecting to Sub-Admin Workspace" />;
  }
  if (user && !isPathAllowedForRole(location.pathname, user.role)) {
    return <Navigate to={getDefaultPathForRole(user.role)} replace />;
  }
  return <>{children}</>;
};

export const TeacherRouteGuard = RoleRouteGuard;

export const ProtectedLayout: React.FC = () => {
  const { user, authChecking, authError, completeLogin, logout, retryAuthCheck } = useAuth();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const keyboardOpen = useKeyboardOpen();
  const shouldReduce = useReducedMotion();
  const portalStats = usePortalStats();
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();

  const useTopNavShell = Boolean(user && isStudentLikeShellRole(user.role));

  // Reset the admin workspace scroll container when navigating to a new route
  // (preserving scroll position on browser back/forward POP transitions).
  useEffect(() => {
    if (navigationType === 'POP' || location.hash) return;
    if (useTopNavShell) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } else {
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [location.pathname, location.hash, navigationType, useTopNavShell]);

  // After sign-in, warm the JS chunks of the busiest tabs while the browser is
  // idle. Data is prefetched on hover/focus/touch, so this only costs bandwidth
  // for the small page shells.
  useEffect(() => {
    if (!user) return undefined;
    if (typeof window === 'undefined') return undefined;
    const warmChunks = () => {
      if (isKnownAdminRole(user.role) && user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN') {
        ROLE_ALLOWED_TABS[user.role].forEach((tab) => {
          if (tab !== 'submissions') {
            prefetchAdminRouteChunk(tab);
          }
        });
        return;
      }
      if (isTabAllowedForRole('dashboard', user.role)) {
        prefetchHotAdminRouteChunks();
      }
    };
    if (typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(warmChunks, { timeout: 3000 });
      return () => window.cancelIdleCallback(idleId);
    }
    const timeoutId = window.setTimeout(warmChunks, 1200);
    return () => window.clearTimeout(timeoutId);
  }, [user]);

  const pathTabs: AdminTab[] = [
    'home', 'dashboard', 'submissions', 'students', 'github', 'codechef', 'leetcode', 'moderation',
    'learning',
    'events', 'event-registrations', 'teams', 'voting', 'voting-results',
    'communications', 'email-automation', 'email-history', 'analytics',
    'exports', 'storage', 'resources', 'roles', 'audit-logs', 'resume-jobs', 'settings'
  ];

  const defaultFallbackTab: AdminTab =
    user && !isTabAllowedForRole('dashboard', user.role) ? 'home' : 'dashboard';
  const currentPath = location.pathname.replace('/admin', '') || `/${defaultFallbackTab}`;
  const currentTab =
    pathTabs.find((t) => currentPath === `/${t}` || currentPath === `/${t}/` || currentPath.startsWith(`/${t}/`)) ||
    defaultFallbackTab;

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
    const isLocalHost =
      typeof window !== 'undefined' &&
      ['localhost', '127.0.0.1', '[::1]', '::1'].includes(window.location.hostname);
    if (typeof window !== 'undefined' && !isLocalHost) {
      window.location.replace('/login');
      return <BrandedLoading message="Redirecting to Sign In" />;
    }
    return (
      <Suspense fallback={<BrandedLoading message="Loading Login" />}>
        <LoginPage onLoginSuccess={completeLogin} />
      </Suspense>
    );
  }

  const pendingModeration = portalStats?.portal?.pendingModeration || 0;

  if (useTopNavShell) {
    return (
      <RoleRouteGuard user={user}>
        <div className="flex min-h-[100dvh] flex-col bg-surface-canvas">
          <a
            href="#admin-main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-skip-link focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:font-ui focus:text-label-lg focus:font-semibold focus:text-brand focus:shadow-modal"
          >
            Skip to content
          </a>

          {/* Student-style sticky top navigation bar */}
          <SubAdminTopBar
            user={user}
            portalStats={portalStats}
            activeTab={currentTab}
            onLogout={logout}
          />

          {/* Main Workspace View */}
          <main
            id="admin-main"
            className="safe-area-px flex-1 px-4 pt-6 pb-[calc(6rem+var(--safe-area-bottom))] sm:px-6 sm:pt-8 md:px-8 md:pt-8 md:pb-12"
          >
            <div className="mx-auto w-full max-w-canvas">
              <SubAdminCategorySubNav
                activeTab={currentTab}
                userRole={user.role}
                pendingModeration={pendingModeration}
              />
              <ErrorBoundary resetKeys={[location.pathname, location.search]}>
                <Suspense fallback={<PageLoadingFallback />}>
                  <PageTransition>
                    <Outlet />
                  </PageTransition>
                </Suspense>
              </ErrorBoundary>
            </div>
          </main>

          {/* Mobile floating tab dock & draggable More sheet */}
          <AdminBottomTabBar
            activeTab={currentTab}
            pendingModeration={pendingModeration}
            onSelectTab={(tab) => navigate(`/admin/${tab}`)}
            onLogout={logout}
            onMoreOpenChange={setMoreSheetOpen}
            userRole={user.role}
          />

          {/* Ops Co-Pilot Spark Companion */}
          <AdminSparkCompanion
            pendingModeration={pendingModeration}
            activeTab={currentTab}
            hidden={moreSheetOpen || keyboardOpen}
            userRole={user.role}
          />
        </div>
      </RoleRouteGuard>
    );
  }

  return (
    <RoleRouteGuard user={user}>
      <div className="min-h-[100dvh] bg-surface flex flex-row w-full overflow-hidden">
        {/* 1. LEFT VERTICAL SIDEBAR (DESKTOP) */}
        <div className="hidden md:block shrink-0">
          <Sidebar
            activeTab={currentTab}
            onSelectTab={(tab) => navigate(`/admin/${tab}`)}
            onLogout={logout}
            userRole={user.role}
          />
        </div>

        {/* 2. MOBILE SIDEBAR OVERLAY */}
        <AnimatePresence>
          {mobileSidebarOpen && (
            <div className="md:hidden fixed inset-0 z-modal flex">
              <motion.div
                aria-hidden="true"
                onClick={() => setMobileSidebarOpen(false)}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: shouldReduce ? 0 : MOTION_DURATIONS.normal }}
                className="fixed inset-0 bg-scrim"
              />
              <motion.div
                initial={shouldReduce ? { opacity: 0 } : { x: '-100%', opacity: 0 }}
                animate={{
                  x: 0,
                  opacity: 1,
                  transition: shouldReduce
                    ? { duration: 0.1 }
                    : { duration: MOTION_DURATIONS.moderate, ease: MOTION_EASINGS.out },
                }}
                exit={
                  shouldReduce
                    ? { opacity: 0 }
                    : {
                        x: '-100%',
                        opacity: 0,
                        transition: { duration: MOTION_DURATIONS.normal, ease: MOTION_EASINGS.in },
                      }
                }
                className="relative z-10 w-64 bg-surface h-full shadow-drawer border-r border-edge will-change-transform"
              >
                <Sidebar
                  activeTab={currentTab}
                  onSelectTab={(tab) => {
                    navigate(`/admin/${tab}`);
                    setMobileSidebarOpen(false);
                  }}
                  onLogout={logout}
                  userRole={user.role}
                />
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* 3. RIGHT MAIN CONTENT AREA */}
        <div
          ref={scrollContainerRef}
          className="flex-1 flex flex-col min-w-0 h-[100dvh] overflow-y-auto overscroll-y-contain scroll-smooth bg-surface-canvas"
        >
          {/* TOP HEADER BAR */}
          <AdminHeader
            user={user}
            portalStats={portalStats}
            onToggleMobileSidebar={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            onLogout={logout}
          />

          {/* MAIN WORKSPACE VIEW */}
          <main className="safe-area-px flex-1 p-5 pb-[calc(6rem+var(--safe-area-bottom))] sm:p-8 md:pb-8 max-w-canvas w-full mx-auto">
            <ErrorBoundary resetKeys={[location.pathname, location.search]}>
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
          userRole={user.role}
        />

        {/* 5. OPS CO-PILOT SPARK COMPANION */}
        <AdminSparkCompanion
          pendingModeration={pendingModeration}
          activeTab={currentTab}
          hidden={moreSheetOpen || keyboardOpen}
          userRole={user.role}
        />
      </div>
    </RoleRouteGuard>
  );
};

// ──────────────────────────────────────────────
// Router creation
const RootRouterError: React.FC = () => (
  <div className="min-h-[100dvh] bg-surface-canvas flex items-center justify-center p-6 text-center">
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
  { path: 'home', element: <SubAdminHomePage /> },
  { path: 'dashboard', element: <DashboardPage /> },
  { path: 'submissions', element: <Navigate to="/admin/moderation" replace /> },
  { path: 'students', element: <StudentsPage /> },
  { path: 'students/:studentId', element: <StudentsPage /> },
  { path: 'github', element: <AdminGithubPage /> },
  { path: 'codechef', element: <AdminCodeChefPage /> },
  { path: 'leetcode', element: <AdminLeetCodePage /> },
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
  { path: 'teams', element: <AdminTeamsPage /> },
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
