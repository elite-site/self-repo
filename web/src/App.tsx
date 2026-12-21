import React, { useCallback, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate, useNavigationType, BrowserRouter } from 'react-router-dom';
import { StudentThemeProvider } from './context/ThemeContext';
import { PublicLayout } from '@/shared/layout/PublicLayout';
import { SessionProvider, useSession } from './context/SessionContext';
import { ToastProvider } from '@/shared/ui/Toast';
import { ConfirmProvider } from '@/shared/ui/ConfirmDialog';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import { hasStoredToken } from '@/shared/utils/sessionBootstrap';
import { prefetchRoute } from '@/shared/utils/prefetch';
import { useUnreadCount } from '@/features/notifications/hooks/useUnreadCount';
import { useSmoothScroll } from '@/shared/hooks/useSmoothScroll';
import { prefetchAppShell } from './router/routePrefetch';

// Public Pages (isolated chunk for public visitors)
const HomePage = lazy(() => import('./pages/public/HomePage'));
const StudentDirectoryPage = lazy(() => import('@/features/directory/pages/StudentDirectoryPage'));
const PublicStudentProfilePage = lazy(() => import('@/features/public-profile/pages/PublicStudentProfilePage'));
const PublicResumeViewerPage = lazy(() => import('@/features/resume/pages/PublicResumeViewerPage'));
const PublicEventsPage = lazy(() => import('@/features/events/pages/PublicEventsPage'));
const PublicEventDetailPage = lazy(() => import('@/features/events/pages/PublicEventDetailPage'));
const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'));
const SubAdminPortalPage = lazy(() => import('@/features/sub-admin/SubAdminPortalPage'));
const SettingsPage = lazy(() => import('@/features/profile/pages/SettingsPage'));

// Protected Student Portal Layout & Pages (isolated chunk for authenticated students)
const AppLayout = lazy(() => import('@/shared/layout/AppLayout'));
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));
const ProfilePage = lazy(() => import('@/features/profile/pages/ProfilePage'));
const EditProfilePage = lazy(() => import('@/features/profile/pages/EditProfilePage'));
const PortfolioPage = lazy(() => import('@/features/portfolio/pages/PortfolioPage'));
const OnboardingStudioPage = lazy(() => import('@/features/onboarding/pages/OnboardingStudioPage'));
const MascotCompanion = lazy(() =>
  import('@/features/onboarding/components/mascot/MascotCompanion'),
);
const GithubPage = lazy(() => import('@/features/github/pages/GithubPage'));
const VideoPage = lazy(() => import('@/features/video/pages/VideoPage'));
const ResumePage = lazy(() => import('@/features/resume/pages/ResumePage'));
const EventsPage = lazy(() => import('@/features/events/pages/EventsPage'));
const EventDetailPage = lazy(() => import('@/features/events/pages/EventDetailPage'));
const RegistrationsPage = lazy(() => import('@/features/events/pages/RegistrationsPage'));
const ResourcesPage = lazy(() => import('@/features/resources/pages/ResourcesPage'));
const TeamsPage = lazy(() => import('@/features/teams/pages/TeamsPage'));
const VotingPage = lazy(() => import('@/features/voting/pages/VotingPage'));
const NotificationsPage = lazy(() => import('@/features/notifications/pages/NotificationsPage'));
const AnnouncementDetailPage = lazy(() => import('@/features/notifications/pages/AnnouncementDetailPage'));
const CodeChefPage = lazy(() => import('@/features/codechef/pages/CodeChefPage'));
const LeetCodePage = lazy(() => import('@/features/leetcode/pages/LeetCodePage'));

// LearningHub Pages (gated by FEATURE_LEARNINGHUB)
const LearningHomePage = lazy(() => import('@/features/learning/pages/LearningHomePage'));
const CoursesGridPage = lazy(() => import('@/features/learning/pages/CoursesGridPage'));
const CourseDetailPage = lazy(() => import('@/features/learning/pages/CourseDetailPage'));
const LessonPlayerPage = lazy(() => import('@/features/learning/pages/LessonPlayerPage'));
const MyLearningPage = lazy(() => import('@/features/learning/pages/MyLearningPage'));

const isLearningHubEnabled = import.meta.env.VITE_FEATURE_LEARNINGHUB !== 'false';
const isCodeChefEnabled = import.meta.env.VITE_FEATURE_CODECHEF !== 'false';

// Start fetching the portal shell and active route chunk immediately on reload
// for signed-in students so they download in parallel with `/student/me`.
if (typeof window !== 'undefined' && hasStoredToken()) {
  prefetchAppShell();
  prefetchRoute(window.location.pathname);
}

const RouteLoadingFallback: React.FC = () => (
  <div className="min-h-[100dvh] bg-surface-canvas px-4 py-8 sm:px-6 sm:py-10">
    <div className="mx-auto w-full max-w-canvas">
      <SkeletonPage label="Loading ELITE Portal" />
    </div>
  </div>
);


/**
 * The signed-in shell plus the corner mascot. Both branches that render the
 * portal layout (the protected routes and the signed-in `/events` route) use
 * this, so the companion is never missing and never mounted twice.
 */
const PortalShell: React.FC<React.ComponentProps<typeof AppLayout>> = (props) => (
  <StudentThemeProvider>
    <AppLayout {...props} />
    <Suspense fallback={null}>
      <MascotCompanion />
    </Suspense>
  </StudentThemeProvider>
);

const AuthWrapper: React.FC = () => {
  const { session, authChecking, sessionError, retrySessionCheck, logout, setPhoto } = useSession();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const unreadCount = useUnreadCount(session ? pathname : null);

  const handleLogout = useCallback(async () => {
    await logout();
    navigate('/', { replace: true });
  }, [logout, navigate]);

  const protectedShell = () => {
    if (authChecking) {
      return <RouteLoadingFallback />;
    }
    if (sessionError && !session) {
      return (
        <div className="min-h-[100dvh] bg-surface flex items-center justify-center px-6">
          <div className="max-w-md text-center">
            <h1 className="text-lg font-black text-ink mb-2">Unable to verify your session</h1>
            <p className="text-sm text-ink-secondary mb-6">{sessionError}</p>
            <button
              type="button"
              onClick={retrySessionCheck}
              className="btn btn-primary min-h-[44px] px-5"
            >
              Retry
            </button>
          </div>
        </div>
      );
    }
    if (!session) {
      return <Navigate to="/" replace />;
    }
    return (
      <PortalShell
        session={session}
        unreadCount={unreadCount}
        onLogout={handleLogout}
        onPhotoChange={setPhoto}
      />
    );
  };

  return (
    <ErrorBoundary>
      <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        {/* Public Pages: Isolated Public Shell (Navbar, PageTransition, PublicBottomTabBar, Spark) */}
        <Route
          path="/"
          element={
            authChecking && hasStoredToken() ? (
              <RouteLoadingFallback />
            ) : (
              <PublicLayout session={session} onLogout={handleLogout}>
                <HomePage session={session} onLogout={handleLogout} />
              </PublicLayout>
            )
          }
        />
        <Route
          path="/login"
          element={
            authChecking && hasStoredToken() ? (
              <RouteLoadingFallback />
            ) : (
              <PublicLayout session={session} onLogout={handleLogout} showNavbar={false}>
                <LoginPage
                  session={session}
                  authChecking={authChecking}
                  sessionError={sessionError}
                  onRetry={retrySessionCheck}
                  onResetSession={() => {
                    void logout();
                  }}
                />
              </PublicLayout>
            )
          }
        />
        <Route element={<PublicLayout session={session} onLogout={handleLogout} />}>
          <Route
            path="/students"
            element={<StudentDirectoryPage session={session} onLogout={handleLogout} />}
          />
        </Route>
        <Route
          path="/students/:rollNo/resume"
          element={
            <PublicLayout session={session} onLogout={handleLogout} showNavbar={false}>
              <PublicResumeViewerPage session={session} onLogout={handleLogout} />
            </PublicLayout>
          }
        />
        <Route
          path="/sub-admin"
          element={
            <StudentThemeProvider>
              <SubAdminPortalPage />
            </StudentThemeProvider>
          }
        />
        <Route
          path="/students/:rollNo"
          element={
            <PublicLayout session={session} onLogout={handleLogout} showNavbar={false}>
              <PublicStudentProfilePage session={session} onLogout={handleLogout} />
            </PublicLayout>
          }
        />

        <Route
          element={
            authChecking && hasStoredToken() ? (
              <RouteLoadingFallback />
            ) : session ? (
              <PortalShell
                session={session}
                unreadCount={unreadCount}
                onLogout={handleLogout}
                onPhotoChange={setPhoto}
              />
            ) : (
              <PublicLayout session={session} onLogout={handleLogout} />
            )
          }
        >
          <Route
            path="/events"
            element={
              session ? (
                <EventsPage />
              ) : (
                <PublicEventsPage session={session} onLogout={handleLogout} />
              )
            }
          />
          <Route
            path="/events/:id"
            element={
              session ? (
                <EventDetailPage />
              ) : (
                <PublicEventDetailPage session={session} onLogout={handleLogout} />
              )
            }
          />
        </Route>

        {/* Protected Student Portal Routes: Isolated Student Theme */}
        <Route element={protectedShell()}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/onboarding" element={<OnboardingStudioPage />} />
          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/profile/edit" element={<EditProfilePage />} />
          <Route path="/portfolio/*" element={<PortfolioPage />} />
          <Route path="/github" element={<GithubPage />} />
          {isCodeChefEnabled && (
            <Route path="/codechef" element={<CodeChefPage />} />
          )}
          <Route path="/leetcode" element={<LeetCodePage />} />
          <Route path="/intro-video" element={<VideoPage />} />
          <Route path="/video" element={<Navigate to="/intro-video" replace />} />
          <Route path="/resume" element={<ResumePage />} />
          <Route path="/registrations" element={<RegistrationsPage />} />
          <Route path="/teams" element={<TeamsPage />} />
          <Route path="/voting" element={<VotingPage />} />
          <Route path="/voting/:campaignId" element={<VotingPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/announcements/:id" element={<AnnouncementDetailPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          {isLearningHubEnabled && (
            <>
              <Route path="/learning" element={<LearningHomePage />} />
              <Route path="/learning/courses" element={<CoursesGridPage />} />
              <Route path="/learning/courses/:slugOrId" element={<CourseDetailPage />} />
              <Route path="/learning/lessons/:id" element={<LessonPlayerPage />} />
              <Route path="/learning/my-learning" element={<MyLearningPage />} />
            </>
          )}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </Suspense>
    </ErrorBoundary>
  );
};

const RouteScrollReset: React.FC = () => {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType === 'POP' || hash) return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname, hash, navigationType]);

  return null;
};

export const App: React.FC = () => {
  useSmoothScroll();

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <RouteScrollReset />
        <ToastProvider>
          <ConfirmProvider>
            <SessionProvider>
              <AuthWrapper />
            </SessionProvider>
          </ConfirmProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
};
