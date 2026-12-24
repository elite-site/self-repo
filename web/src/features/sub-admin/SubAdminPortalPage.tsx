import React, { useCallback, useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  CalendarDays,
  Clock,
  Home,
  LogOut,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  Users,
  Vote,
} from 'lucide-react';
import { ThemeToggle } from '@/shared/layout/ThemeToggle';
import { BrandLogo } from '@/shared/ui/BrandLogo';
import { RadialRing } from '@/shared/ui/RadialRing';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { BentoCard, CountUpNumber, KineticHeading } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { subAdminApi } from './api';
import { SubAdminLoginCard } from './SubAdminLoginCard';
import { SubAdminHeatmap } from './SubAdminHeatmap';
import { SubAdminReviewView } from './SubAdminReviewView';
import { SubAdminVotingView } from './SubAdminVotingView';
import { SubAdminAnalyticsView } from './SubAdminAnalyticsView';
import { SubAdminAnnouncementsView } from './SubAdminAnnouncementsView';
import { TeacherStudentsView } from './TeacherStudentsView';
import { TeacherReviewsView } from './TeacherReviewsView';
import { TeacherVotingView } from './TeacherVotingView';
import { TeacherAnnouncementsView } from './TeacherAnnouncementsView';
import { TeacherAnalyticsView } from './TeacherAnalyticsView';
import { formatLastUpdated, useRefreshOnFocus } from './useFreshData';
import { getSubAdminRoleLabel, type SubAdminHomeData, type SubAdminSession } from './types';

type SubAdminNavPage = 'overview' | 'students' | 'review' | 'voting' | 'analytics' | 'announcements';

const CANVAS_TRANSITION = { duration: 0.26, ease: [0.4, 0, 0.2, 1] } as const;

function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const SUB_ADMIN_TABS: readonly SubAdminNavPage[] = [
  'overview',
  'students',
  'review',
  'voting',
  'analytics',
  'announcements',
];

function isTabAllowedForSubAdminRole(tab: SubAdminNavPage, role: SubAdminSession['role']): boolean {
  if (tab === 'overview') return true;
  if (tab === 'students') return role === 'TEACHER';
  if (tab === 'review') return role === 'TEACHER' || role === 'MODERATOR';
  if (tab === 'voting' || tab === 'analytics' || tab === 'announcements') {
    return role === 'TEACHER' || role === 'EVENT_MANAGER';
  }
  return false;
}

export const SubAdminPortalPage: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const navId = useId();

  const [checking, setChecking] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [session, setSession] = useState<SubAdminSession | null>(null);
  const [homeData, setHomeData] = useState<SubAdminHomeData | null>(null);
  const [loadingHome, setLoadingHome] = useState(false);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [activePage, setActivePageState] = useState<SubAdminNavPage>(() => {
    if (typeof window === 'undefined') return 'overview';
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab && (SUB_ADMIN_TABS as readonly string[]).includes(tab)) {
      return tab as SubAdminNavPage;
    }
    return 'overview';
  });

  const setActivePage = useCallback((next: SubAdminNavPage) => {
    setActivePageState(next);
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      const url = new URL(window.location.href);
      if (next === 'overview') {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', next);
      }
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  const loadHome = useCallback(async () => {
    setLoadingHome(true);
    setHomeError(null);
    try {
      const data = await subAdminApi.getHome();
      setHomeData(data);
      setLastUpdated(new Date().toISOString());
    } catch (err) {
      setHomeError(err instanceof Error ? err.message : 'Unable to load workspace.');
    } finally {
      setLoadingHome(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await subAdminApi.getSession();
        if (!active) return;
        setSession(result.session);
        setForbidden(result.forbidden);
        if (result.session) {
          void loadHome();
        }
      } finally {
        if (active) setChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadHome]);

  useEffect(() => {
    if (session && !isTabAllowedForSubAdminRole(activePage, session.role)) {
      setActivePage('overview');
    }
  }, [session, activePage, setActivePage]);

  useRefreshOnFocus(() => {
    void loadHome();
  }, Boolean(session));

  const handleLoginSuccess = useCallback(
    (nextSession: SubAdminSession) => {
      setSession(nextSession);
      setForbidden(false);
      void loadHome();
    },
    [loadHome],
  );

  const handleLogout = useCallback(async () => {
    await subAdminApi.logout();
    setSession(null);
    setHomeData(null);
    setActivePage('overview');
  }, []);

  if (checking) {
    return (
      <div className="min-h-[100dvh] bg-surface-canvas px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto w-full max-w-canvas">
          <SkeletonPage label="Loading Sub-Admin Portal" />
        </div>
      </div>
    );
  }

  if (!session) {
    return <SubAdminLoginCard forbiddenNotice={forbidden} onSuccess={handleLoginSuccess} />;
  }

  const roleLabel = getSubAdminRoleLabel(session.role);
  const displayName = session.username || session.email?.split('@')[0] || 'Reviewer';
  const canReview = session.role === 'TEACHER' || session.role === 'MODERATOR';
  const canVoting = session.role === 'TEACHER' || session.role === 'EVENT_MANAGER';
  const canAnalytics = session.role === 'TEACHER' || session.role === 'EVENT_MANAGER';
  const canAnnouncements = session.role === 'TEACHER' || session.role === 'EVENT_MANAGER';

  const metrics = homeData?.metrics ?? {
    totalStudents: 0,
    reviewedByMe: 0,
    pendingModeration: 0,
    pendingBreakdown: { videos: 0, resumes: 0, achievements: 0, certificates: 0, projects: 0 },
    openEvents: 0,
    activeCampaigns: 0,
  };

  const heatmap = homeData?.heatmap ?? {
    totalActions: 0,
    activeDays: 0,
    currentStreak: 0,
    longestStreak: 0,
    dailyContributions: [],
  };

  const recentActivity = homeData?.recentActivity ?? [];

  // Student-portal-style top nav items (only permitted items appear!)
  const isTeacher = session.role === 'TEACHER';
  const navItems: Array<{
    id: SubAdminNavPage;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: Home },
    ...(isTeacher ? [{ id: 'students' as SubAdminNavPage, label: 'Students', icon: Users }] : []),
    ...(canReview
      ? [{ id: 'review' as SubAdminNavPage, label: 'Review', icon: ShieldCheck, badge: metrics.pendingModeration || undefined }]
      : []),
    ...(canVoting ? [{ id: 'voting' as SubAdminNavPage, label: 'Voting', icon: Vote }] : []),
    ...(canAnalytics ? [{ id: 'analytics' as SubAdminNavPage, label: 'Analytics', icon: BarChart3 }] : []),
    ...(canAnnouncements ? [{ id: 'announcements' as SubAdminNavPage, label: 'Announcements', icon: Megaphone }] : []),
  ];

  const ringTotal = canReview
    ? Math.max(metrics.reviewedByMe + metrics.pendingModeration, 1)
    : Math.max(metrics.openEvents, 1);
  const ringPercent = canReview
    ? Math.round((metrics.reviewedByMe / ringTotal) * 100)
    : metrics.openEvents > 0
      ? 100
      : 0;

  return (
    <div className="min-h-[100dvh] bg-surface-canvas text-ink">
      {/* STUDENT-STYLE TOP NAV BAR WITH SUB-PAGE TABS */}
      <header className="sticky top-0 z-sticky transform-gpu will-change-transform border-b border-edge bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto w-full max-w-canvas px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <BrandLogo className="h-7 shrink-0" />
              <span className="hidden sm:inline-block h-4 w-px bg-edge" aria-hidden="true" />
              <span className="hidden sm:inline-flex items-center rounded-full border border-brand/25 bg-brand-soft/60 px-2.5 py-0.5 font-mono text-label-xs font-semibold uppercase tracking-wider text-brand-soft-text truncate">
                {roleLabel}
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div className="hidden md:flex flex-col text-right leading-tight">
                <span className="text-xs font-semibold text-ink">{displayName}</span>
                <span className="font-mono text-[11px] text-ink-muted">
                  {lastUpdated ? `Updated ${formatLastUpdated(lastUpdated)}` : session.email}
                </span>
              </div>
              <ThemeToggle />
              <button
                type="button"
                onClick={() => void loadHome()}
                aria-label="Refresh workspace"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-edge bg-surface text-ink-muted hover:text-ink hover:bg-surface-sunken transition-colors cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${loadingHome ? 'animate-spin text-brand' : ''}`} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-edge bg-surface px-3.5 text-xs font-semibold text-ink-secondary hover:text-danger hover:border-danger/40 hover:bg-danger/5 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>

          {/* Horizontal Sub-Pages Nav Strip (student portal pattern) */}
          <nav
            aria-label="Sub-admin navigation"
            className="-mb-px flex items-center gap-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  id={`${navId}-${item.id}`}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative inline-flex min-h-[44px] shrink-0 items-center gap-2 px-3.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    isActive ? 'text-brand' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="rounded-full bg-brand px-1.5 py-0.5 font-mono text-[10px] font-bold text-on-primary tabular-nums">
                      {item.badge}
                    </span>
                  )}
                  {isActive && (
                    <motion.span
                      layoutId={shouldReduce ? undefined : 'subadmin-top-nav-underline'}
                      transition={shouldReduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-full bg-brand"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* ACTIVE SUB-PAGE CONTENT */}
      <main className="mx-auto w-full max-w-canvas px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <AnimatePresence mode="wait">
          {activePage === 'overview' && (
            <motion.div
              key="overview"
              initial={shouldReduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={shouldReduce ? { duration: 0 } : CANVAS_TRANSITION}
              className="space-y-8"
            >
              {/* Editorial Hero Split */}
              <section aria-label={`${roleLabel} overview`} className="relative border-b border-edge/80 pb-8">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 right-0 size-72 rounded-full bg-brand/10 blur-3xl"
                />

                <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-7">
                  <div className="flex shrink-0 items-center justify-center sm:justify-start">
                    <RadialRing value={ringPercent} size={108} strokeWidth={9} className="text-brand">
                      <div className="flex flex-col items-center">
                        <CountUpNumber
                          value={canReview ? metrics.reviewedByMe : metrics.openEvents}
                          className="font-mono text-headline-md sm:text-headline-lg font-bold text-ink leading-none"
                        />
                        <span className="mt-0.5 font-mono text-label-xs uppercase tracking-wider text-ink-muted">
                          {canReview ? 'Reviewed' : 'Events'}
                        </span>
                      </div>
                    </RadialRing>
                  </div>

                  <div className="min-w-0 flex-1 space-y-3">
                    <KineticHeading
                      as="h1"
                      indexLabel="01"
                      kicker={`${roleLabel} Cockpit`}
                      className="text-headline-lg-mobile sm:text-headline-xl font-bold tracking-tight"
                    >
                      Welcome back, {displayName}
                    </KineticHeading>

                    <p className="max-w-2xl text-body-sm sm:text-body-md text-ink-secondary">
                      {canReview
                        ? metrics.pendingModeration > 0
                          ? `${metrics.pendingModeration} student item${metrics.pendingModeration === 1 ? '' : 's'} awaiting review. Switch to Review, Voting, Analytics, or Announcements above.`
                          : 'Your review queue is clear. Track your consistency in the personal heatmap below.'
                        : `You have ${metrics.openEvents} open events and ${metrics.activeCampaigns} active voting campaigns.`}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm">
                      <span className="inline-flex items-center gap-2 font-medium text-ink">
                        <span className="size-2 rounded-full bg-status-approved shrink-0" aria-hidden="true" />
                        <span>
                          <CountUpNumber value={heatmap.currentStreak} /> day streak
                        </span>
                      </span>
                      <span className="text-edge-strong" aria-hidden="true">·</span>
                      <span className="font-mono text-xs text-ink-muted">
                        <CountUpNumber value={heatmap.totalActions} /> actions (12m)
                      </span>
                      <span className="text-edge-strong" aria-hidden="true">·</span>
                      <span className="font-mono text-xs text-ink-muted">
                        <CountUpNumber value={metrics.totalStudents} /> students
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {homeError && (
                <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
                  {homeError}
                </div>
              )}

              {/* Personal 12-Month Activity Heatmap */}
              <SubAdminHeatmap
                heatmap={heatmap}
                title="Your Activity Heatmap"
                subtitle={
                  loadingHome
                    ? 'Loading your 12-month history…'
                    : `Personal consistency for ${session.email || displayName}`
                }
              />

              {/* Quick Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <BentoCard spotlight className="p-5">
                  <Users className="h-4 w-4 text-brand" aria-hidden="true" />
                  <p className="mt-3 text-xs text-ink-muted">Students</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                    <CountUpNumber value={metrics.totalStudents} />
                  </p>
                </BentoCard>
                {canReview && (
                  <button
                    type="button"
                    onClick={() => setActivePage('review')}
                    className="w-full text-left rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 cursor-pointer"
                  >
                    <BentoCard interactive spotlight className="p-5 h-full">
                      <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
                      <p className="mt-3 text-xs text-ink-muted">Pending Review</p>
                      <p className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                        <CountUpNumber value={metrics.pendingModeration} />
                      </p>
                    </BentoCard>
                  </button>
                )}
                {canVoting && (
                  <button
                    type="button"
                    onClick={() => setActivePage('voting')}
                    className="w-full text-left rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 cursor-pointer"
                  >
                    <BentoCard interactive spotlight className="p-5 h-full">
                      <Vote className="h-4 w-4 text-brand" aria-hidden="true" />
                      <p className="mt-3 text-xs text-ink-muted">Active Polls</p>
                      <p className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                        <CountUpNumber value={metrics.activeCampaigns} />
                      </p>
                    </BentoCard>
                  </button>
                )}
                <BentoCard spotlight className="p-5">
                  <CalendarDays className="h-4 w-4 text-brand" aria-hidden="true" />
                  <p className="mt-3 text-xs text-ink-muted">Open Events</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                    <CountUpNumber value={metrics.openEvents} />
                  </p>
                </BentoCard>
              </div>

              {/* Recent Personal Actions */}
              <BentoCard className="p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-brand" aria-hidden="true" />
                    <h3 className="font-heading text-base font-bold text-ink">Recent Personal Actions</h3>
                  </div>
                  <span className="font-mono text-xs text-ink-muted">Latest {recentActivity.length}</span>
                </div>
                {recentActivity.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-edge py-8 text-center">
                    <Clock className="mx-auto h-6 w-6 text-ink-muted/60" aria-hidden="true" />
                    <p className="mt-2 text-sm font-medium text-ink">No recent activity yet</p>
                  </div>
                ) : (
                  <ul className="divide-y divide-edge">
                    {recentActivity.map((entry) => (
                      <li key={entry.id} className="flex items-start justify-between gap-4 py-3">
                        <div className="min-w-0">
                          <span className="font-semibold text-sm text-ink">{entry.action}</span>
                          {entry.details && (
                            <p className="mt-0.5 text-xs text-ink-secondary truncate max-w-2xl">
                              {entry.details}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 font-mono text-xs text-ink-muted">
                          {formatRelativeTime(entry.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </BentoCard>
            </motion.div>
          )}

          {activePage === 'students' && isTeacher && (
            <motion.div
              key="students"
              initial={shouldReduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={shouldReduce ? { duration: 0 } : CANVAS_TRANSITION}
            >
              <TeacherStudentsView />
            </motion.div>
          )}

          {activePage === 'review' && canReview && (
            <motion.div
              key="review"
              initial={shouldReduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={shouldReduce ? { duration: 0 } : CANVAS_TRANSITION}
            >
              {isTeacher ? (
                <TeacherReviewsView onActionDone={() => void loadHome()} />
              ) : (
                <SubAdminReviewView onActionDone={() => void loadHome()} />
              )}
            </motion.div>
          )}

          {activePage === 'voting' && canVoting && (
            <motion.div
              key="voting"
              initial={shouldReduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={shouldReduce ? { duration: 0 } : CANVAS_TRANSITION}
            >
              {isTeacher ? <TeacherVotingView /> : <SubAdminVotingView />}
            </motion.div>
          )}

          {activePage === 'analytics' && canAnalytics && (
            <motion.div
              key="analytics"
              initial={shouldReduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={shouldReduce ? { duration: 0 } : CANVAS_TRANSITION}
            >
              {isTeacher ? <TeacherAnalyticsView /> : <SubAdminAnalyticsView />}
            </motion.div>
          )}

          {activePage === 'announcements' && canAnnouncements && (
            <motion.div
              key="announcements"
              initial={shouldReduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={shouldReduce ? { duration: 0 } : CANVAS_TRANSITION}
            >
              {isTeacher ? <TeacherAnnouncementsView /> : <SubAdminAnnouncementsView />}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
};

export default SubAdminPortalPage;
