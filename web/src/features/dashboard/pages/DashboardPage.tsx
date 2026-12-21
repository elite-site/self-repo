import React, { useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { RadialRing } from '@/shared/ui/RadialRing';
import { ErrorState } from '@/shared/ui/ErrorState';
import { CountUpNumber, KineticHeading } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { prefetchRoute } from '@/shared/utils/prefetch';
import { useDashboard } from '../hooks/useDashboard';
import {
  DashboardSkeleton,
  DashboardLearningCard,
  DashboardGithubBanner,
  DashboardTaskBoard,
  DashboardActivityFeed,
  DashboardSidebar,
  DashboardQuickActions,
} from '../components';

type FocusTab = 'overview' | 'checklist' | 'activity';

const CANVAS_TRANSITION = { duration: 0.28, ease: [0.4, 0, 0.2, 1] } as const;
const isLearningHubEnabled = import.meta.env.VITE_FEATURE_LEARNINGHUB !== 'false';
const isCodeChefEnabled = import.meta.env.VITE_FEATURE_CODECHEF !== 'false';

export const DashboardPage: React.FC = () => {
  const {
    dashboardData,
    profile,
    upcomingEvents,
    registrations,
    votingCampaigns,
    notifications,
    isLoading,
    profileError,
    eventsError,
    votingError,
    notifError,
    showGithubBanner,
    tasks,
    completionPercentage,
    courseProgress,
    firstName,
    contextLine,
    quickActions,
    refetch,
    handleNotificationClick,
    handleClearAllNotifications,
    clearingNotifs,
    handleSnoozeGithub,
  } = useDashboard();

  const [focusTab, setFocusTab] = useState<FocusTab>('overview');
  const shouldReduce = useReducedMotion();
  const focusTabId = useId();
  const focusTabRefs = useRef<Record<FocusTab, HTMLButtonElement | null>>({
    overview: null,
    checklist: null,
    activity: null,
  });
  const codechefSummary = dashboardData?.codechef;
  const hasCodeChef = Boolean(codechefSummary?.connected);
  const completedTasksCount = tasks.filter((t) => t.state === 'done').length;
  const unreadCount = notifications.filter((n) => !n.isRead && n.status !== 'READ').length;

  if (isLoading && !dashboardData) {
    return <DashboardSkeleton />;
  }

  const focusTabs: Array<{ id: FocusTab; label: string; meta?: string }> = [
    { id: 'overview', label: 'Overview' },
    {
      id: 'checklist',
      label: 'Setup Checklist',
      meta: tasks.length > 0 ? `${completedTasksCount}/${tasks.length}` : undefined,
    },
    {
      id: 'activity',
      label: 'Events & Activity',
      meta: upcomingEvents.length + unreadCount > 0 ? String(upcomingEvents.length + unreadCount) : undefined,
    },
  ];

  return (
    <div className="space-y-8">
      {/* 1. EDITORIAL HERO SPLIT — Open canvas with zero bento grid boxes */}
      <section
        aria-label="Student overview"
        className="relative border-b border-edge/80 pb-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none -top-24 right-0 absolute size-72 rounded-full bg-brand/10 blur-3xl"
        />

        <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center lg:gap-10">
          {/* Left: RadialRing paired closely with Greeting, Placement Priority, and CTAs */}
          <div className="min-w-0 flex-1 flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-7">
            <div className="flex shrink-0 items-center justify-center sm:justify-start">
              <RadialRing
                value={completionPercentage}
                size={108}
                strokeWidth={9}
                className="text-brand"
              >
                <div className="flex flex-col items-center">
                  <CountUpNumber
                    value={completionPercentage}
                    suffix="%"
                    className="font-mono text-headline-md sm:text-headline-lg font-bold text-ink leading-none"
                  />
                  <span className="mt-0.5 font-mono text-label-xs uppercase tracking-wider text-ink-muted">
                    Profile
                  </span>
                </div>
              </RadialRing>
            </div>

            <div className="min-w-0 flex-1 space-y-4">
              <KineticHeading
                as="h1"
                indexLabel="01"
                kicker="Student Cockpit"
                className="text-headline-lg-mobile sm:text-headline-xl font-bold tracking-tight"
              >
                Welcome back, {firstName}
              </KineticHeading>

              <p className="max-w-2xl text-body-sm sm:text-body-md text-ink-secondary">
                {contextLine || 'Welcome to the ELITE engineering student portal.'}
              </p>

              {/* Inline Placement Priority flow */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-body-xs sm:text-body-sm">
                <span className="inline-flex items-center gap-2 font-medium text-ink">
                  <span className="size-2 rounded-full bg-brand shrink-0" aria-hidden="true" />
                  <span>Placement Priority</span>
                </span>
                {tasks.length > 0 && (
                  <span className="rounded-full border border-brand/25 bg-brand-soft/60 px-2.5 py-0.5 font-mono text-label-xs font-semibold tabular-nums text-brand-soft-text">
                    <CountUpNumber value={completedTasksCount} />/{tasks.length} ready
                  </span>
                )}
                <Link
                  to="/resume"
                  className="font-semibold text-ink-brand transition-colors duration-quick ease-in-out hover:text-brand-hover hover:underline"
                >
                  Update Resume
                </Link>
                <span className="text-edge-strong" aria-hidden="true">·</span>
                <Link
                  to="/portfolio"
                  className="font-semibold text-ink-secondary transition-colors duration-quick ease-in-out hover:text-ink hover:underline"
                >
                  Portfolio
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {isLearningHubEnabled ? (
                  <Link
                    to="/learning"
                    className="btn btn-primary min-h-[44px] rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors duration-normal ease-in-out"
                  >
                    <span>{courseProgress.value > 0 ? 'Continue Learning' : 'Explore Courses'}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                ) : (
                  <Link
                    to="/resources"
                    className="btn btn-primary min-h-[44px] rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors duration-normal ease-in-out"
                  >
                    <span>Browse Resources</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                )}

                <Link
                  to="/onboarding"
                  viewTransition
                  onMouseEnter={() => prefetchRoute('/onboarding')}
                  onFocus={() => prefetchRoute('/onboarding')}
                  className="btn btn-secondary min-h-[44px] rounded-full px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors duration-normal ease-in-out"
                >
                  <Sparkles size={14} aria-hidden="true" />
                  <span>
                    {completionPercentage < 100
                      ? 'Continue in Intro Studio'
                      : 'Replay Intro Showcase'}
                  </span>
                </Link>

                {profile?.rollNo && (
                  <Link
                    to={`/students/${encodeURIComponent(profile.rollNo)}`}
                    viewTransition
                    className="btn btn-secondary min-h-[44px] rounded-full px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors duration-normal ease-in-out"
                  >
                    <span>Public showcase</span>
                    <ExternalLink size={13} strokeWidth={2} aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Right: Telemetry Anchor (Course Progress + CodeChef) */}
          <div className="flex shrink-0 flex-col lg:w-72 lg:border-l lg:border-edge/70 lg:pl-8">
            <div className="min-w-0 divide-y divide-edge/70">
              <Link
                to={isLearningHubEnabled ? '/learning' : '/resources'}
                className="group block pb-3 transition-colors duration-quick ease-in-out"
              >
                <div className="flex items-center gap-1.5 font-mono text-label-xs font-semibold uppercase tracking-wider text-ink-muted">
                  <Clock size={12} aria-hidden="true" className="text-ink-brand" />
                  <span>Course Progress</span>
                </div>
                <p className="mt-1 font-ui text-headline-sm font-bold tabular-nums text-ink group-hover:text-ink-brand transition-colors duration-quick ease-in-out">
                  {courseProgress.value}
                  {courseProgress.suffix}
                </p>
                {courseProgress.subLabel && (
                  <p className="mt-0.5 text-label-sm text-ink-secondary">
                    {courseProgress.subLabel}
                  </p>
                )}
              </Link>

              {isCodeChefEnabled && hasCodeChef && codechefSummary && (
                <Link
                  to="/codechef"
                  className="group block pt-3 transition-colors duration-quick ease-in-out"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-mono text-label-xs font-semibold uppercase tracking-wider text-ink-muted">
                      <Terminal size={12} aria-hidden="true" className="text-status-pending" />
                      <span>CodeChef</span>
                      {codechefSummary.verified && (
                        <ShieldCheck size={12} className="text-status-approved" aria-label="Verified" />
                      )}
                    </span>
                    <span className="font-mono text-label-xs text-ink-muted">
                      @{codechefSummary.handle}
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-3 font-ui tabular-nums">
                    <span className="text-headline-sm font-bold text-ink group-hover:text-ink-brand transition-colors duration-quick ease-in-out">
                      {codechefSummary.currentRating
                        ? `${Math.round(codechefSummary.currentRating)} rating`
                        : 'Unrated'}
                    </span>
                    <span className="font-mono text-label-sm text-ink-secondary">
                      {codechefSummary.totalSolved ?? 0} solved
                    </span>
                  </div>
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Conditional status banners */}
      {showGithubBanner && <DashboardGithubBanner onSnooze={handleSnoozeGithub} />}

      {profileError && (
        <ErrorState
          title="We could not load your profile"
          message={profileError}
          onRetry={() => refetch()}
        />
      )}

      {/* 2. SYBIOSME HORIZONTAL PILL STRIP (replaces 7 square boxes) */}
      {quickActions.length > 0 && <DashboardQuickActions actions={quickActions} />}

      {/* 3. SINGLE MORPHING FOCUS CANVAS (replaces multi-row bento grids) */}
      <section
        aria-label="Student workspace canvas"
        className="rounded-3xl border border-edge/80 bg-surface/65 p-5 sm:p-7 backdrop-blur-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge/70 pb-4">
          <div
            role="tablist"
            aria-label="Dashboard workspace views"
            className="inline-flex flex-wrap items-center gap-1 rounded-full border border-edge bg-surface-sunken/80 p-1"
          >
            {focusTabs.map((tab, index) => {
              const active = focusTab === tab.id;
              const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                event.preventDefault();
                const delta = event.key === 'ArrowRight' ? 1 : -1;
                const nextTab = focusTabs[(index + delta + focusTabs.length) % focusTabs.length];
                setFocusTab(nextTab.id);
                focusTabRefs.current[nextTab.id]?.focus();
              };
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    focusTabRefs.current[tab.id] = el;
                  }}
                  id={`${focusTabId}-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`${focusTabId}-panel-${tab.id}`}
                  onClick={() => setFocusTab(tab.id)}
                  onKeyDown={handleTabKeyDown}
                  className={cn(
                    'relative inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-1.5 font-ui text-label-md font-medium transition-colors duration-normal ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
                    active ? 'font-semibold text-on-primary' : 'text-ink-secondary hover:text-ink',
                  )}
                >
                  {active &&
                    (shouldReduce ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-brand shadow-brand"
                      />
                    ) : (
                      <motion.span
                        layoutId={`dashboard-focus-${focusTabId}`}
                        aria-hidden="true"
                        transition={CANVAS_TRANSITION}
                        className="absolute inset-0 rounded-full bg-brand shadow-brand"
                      />
                    ))}
                  <span className="relative z-10">{tab.label}</span>
                  {tab.meta ? (
                    <span
                      className={cn(
                        'relative z-10 rounded-full px-1.5 py-0.5 font-mono text-label-xs leading-none tabular-nums',
                        active
                          ? 'bg-surface/20 text-on-primary'
                          : 'bg-surface-inset text-ink-secondary',
                      )}
                    >
                      {tab.meta}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <span className="font-mono text-label-xs text-ink-muted">
            {focusTab === 'overview'
              ? 'Learning & live campus pulse'
              : focusTab === 'checklist'
                ? 'Onboarding & readiness items'
                : 'Announcements, events & voting'}
          </span>
        </div>

        <div className="pt-6">
          <AnimatePresence mode="wait" initial={false}>
            {focusTab === 'overview' && (
              <motion.div
                key="overview"
                role="tabpanel"
                id={`${focusTabId}-panel-overview`}
                aria-labelledby={`${focusTabId}-tab-overview`}
                initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={shouldReduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={shouldReduce ? { duration: 0 } : CANVAS_TRANSITION}
                className="space-y-8"
              >
                <DashboardLearningCard bare />

                {/* Clean hairline-divided live stream (zero nested grid boxes) */}
                <div className="border-t border-edge/70 pt-6">
                  <div className="mb-3 flex flex-wrap items-center gap-3">
                    <h2 className="font-heading text-headline-sm font-bold text-ink">
                      Next up &amp; live updates
                    </h2>
                    <button
                      type="button"
                      onClick={() => setFocusTab('activity')}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-edge bg-surface-sunken/70 px-3.5 text-label-xs font-semibold text-ink-brand transition-colors duration-quick ease-in-out hover:border-brand/40 hover:text-brand-hover"
                    >
                      <span>Open full feed</span>
                      <ArrowRight size={12} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="divide-y divide-edge/60">
                    {upcomingEvents.slice(0, 2).map((evt) => {
                      const isRegistered = registrations.some(
                        (r) =>
                          r.eventId === evt.id &&
                          (r.status === 'PENDING' || r.status === 'CONFIRMED' || r.status === 'WAITLISTED'),
                      );
                      return (
                        <Link
                          key={evt.id}
                          to={`/events/${evt.id}`}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-2 py-3 transition-colors duration-quick ease-in-out hover:bg-surface-sunken/70"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-soft-text">
                              <Calendar size={14} aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-ui text-label-md font-semibold text-ink">
                                {evt.title}
                              </p>
                              <p className="truncate text-body-xs text-ink-muted">
                                {evt.type || 'Event'}
                                {evt.date ? ` · ${new Date(evt.date).toLocaleDateString()}` : ''}
                              </p>
                            </div>
                          </div>
                          <span className={isRegistered ? 'badge badge-approved' : 'badge badge-draft'}>
                            {isRegistered ? (
                              <>
                                <CheckCircle2 size={12} aria-hidden="true" />
                                Registered
                              </>
                            ) : (
                              'Open'
                            )}
                          </span>
                        </Link>
                      );
                    })}

                    {notifications.slice(0, 2).map((n) => {
                      const isUnread = !n.isRead && n.status !== 'READ';
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleNotificationClick(n)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-3 text-left transition-colors duration-quick ease-in-out hover:bg-surface-sunken/70"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink-secondary">
                              <Bell size={14} aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className={cn('truncate text-label-md text-ink', isUnread && 'font-semibold')}>
                                {n.title || 'Department update'}
                              </p>
                              <p className="truncate text-body-xs text-ink-muted">
                                {n.message || n.content}
                              </p>
                            </div>
                          </div>
                          {isUnread && (
                            <span className="size-2 shrink-0 rounded-full bg-brand" role="img" aria-label="Unread" />
                          )}
                        </button>
                      );
                    })}

                    {upcomingEvents.length === 0 && notifications.length === 0 && (
                      <p className="py-3 text-body-sm text-ink-muted">
                        All caught up — new events, voting campaigns, and notifications will surface here.
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {focusTab === 'checklist' && (
              <motion.div
                key="checklist"
                role="tabpanel"
                id={`${focusTabId}-panel-checklist`}
                aria-labelledby={`${focusTabId}-tab-checklist`}
                initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={shouldReduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={shouldReduce ? { duration: 0 } : CANVAS_TRANSITION}
              >
                <DashboardTaskBoard tasks={tasks} />
              </motion.div>
            )}

            {focusTab === 'activity' && (
              <motion.div
                key="activity"
                role="tabpanel"
                id={`${focusTabId}-panel-activity`}
                aria-labelledby={`${focusTabId}-tab-activity`}
                initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={shouldReduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={shouldReduce ? { duration: 0 } : CANVAS_TRANSITION}
                className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-10"
              >
                <div className="min-w-0 flex-1">
                  <DashboardActivityFeed
                    bare
                    notifications={notifications}
                    error={notifError}
                    onRetry={() => refetch()}
                    onNotificationClick={handleNotificationClick}
                    onClearAll={handleClearAllNotifications}
                    clearing={clearingNotifs}
                  />
                </div>

                <div className="min-w-0 lg:w-80 xl:w-96 lg:border-l lg:border-edge/70 lg:pl-8">
                  <DashboardSidebar
                    bare
                    events={upcomingEvents}
                    registrations={registrations}
                    eventsError={eventsError}
                    votingCampaigns={votingCampaigns}
                    votingError={votingError}
                    onRetry={() => refetch()}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
};

export default DashboardPage;
