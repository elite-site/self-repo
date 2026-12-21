import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Award,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  FolderGit2,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
  Vote,
  Download,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { BentoCard, CountUpNumber, KineticHeading } from '@/shared/motion';
import { getAdminRoleLabel, isTabAllowedForRole } from '@/shared/lib/roles';
import { prefetchAdminRoute } from '@/router/routePrefetch';
import { analyticsApi } from '../api';
import { PersonalActivityHeatmap } from '../components/PersonalActivityHeatmap';

type FocusTab = 'overview' | 'activity' | 'queue';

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

const ProgressRing: React.FC<{
  value: number;
  max: number;
  label: string;
  shouldReduce: boolean;
}> = ({ value, max, label, shouldReduce }) => {
  const size = 108;
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : (value > 0 ? 100 : 0);
  const offset = circumference * (1 - pct / 100);

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-surface-sunken"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={shouldReduce ? { strokeDashoffset: offset } : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={shouldReduce ? { duration: 0 } : { duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="text-brand"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <CountUpNumber
          value={value}
          className="font-mono text-headline-md font-bold text-ink leading-none tabular-nums"
        />
        <span className="mt-0.5 font-mono text-label-xs uppercase tracking-wider text-ink-muted">
          {label}
        </span>
      </div>
    </div>
  );
};

export const SubAdminHomePage: React.FC = () => {
  const { user } = useAuth();
  const shouldReduce = useReducedMotion();
  const tabIdPrefix = useId();
  const [focusTab, setFocusTab] = useState<FocusTab>('overview');

  const role = user?.role ?? 'TEACHER';
  const canModeration = isTabAllowedForRole('moderation', role);
  const canStudents = isTabAllowedForRole('students', role);
  const canEvents = isTabAllowedForRole('events', role);
  const canVoting = isTabAllowedForRole('voting', role);
  const canAnnouncements = isTabAllowedForRole('communications', role);
  const canExports = isTabAllowedForRole('exports', role);

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'me', 'home', user?.userId ?? 'anon', role],
    queryFn: () => analyticsApi.getSubAdminHome(),
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });

  const displayName = user?.username || user?.email?.split('@')[0] || 'there';
  const roleLabel = getAdminRoleLabel(role);

  const metrics = data?.metrics ?? {
    totalStudents: 0,
    reviewedByMe: 0,
    pendingModeration: 0,
    pendingBreakdown: { videos: 0, resumes: 0, achievements: 0, certificates: 0, projects: 0 },
    openEvents: 0,
    activeCampaigns: 0,
  };

  const heatmap = data?.heatmap ?? {
    totalActions: 0,
    activeDays: 0,
    currentStreak: 0,
    longestStreak: 0,
    dailyContributions: [],
  };

  const recentActivity = data?.recentActivity ?? [];

  const focusTabs: Array<{ id: FocusTab; label: string; meta?: string }> = [
    { id: 'overview', label: 'Overview' },
    {
      id: 'activity',
      label: 'Heatmap & Activity',
      meta: heatmap.totalActions > 0 ? String(heatmap.totalActions) : undefined,
    },
    ...(canModeration
      ? [
          {
            id: 'queue' as FocusTab,
            label: 'Queue Breakdown',
            meta: metrics.pendingModeration > 0 ? String(metrics.pendingModeration) : undefined,
          },
        ]
      : []),
  ];

  const queueItems = [
    { label: 'Intro Videos', count: metrics.pendingBreakdown.videos, icon: Video },
    { label: 'Resumes', count: metrics.pendingBreakdown.resumes, icon: FileText },
    { label: 'Achievements', count: metrics.pendingBreakdown.achievements, icon: Award },
    { label: 'Certificates', count: metrics.pendingBreakdown.certificates, icon: CheckCircle2 },
    { label: 'Projects', count: metrics.pendingBreakdown.projects, icon: FolderGit2 },
  ];
  const maxQueueCount = Math.max(1, ...queueItems.map((q) => q.count));

  // Build ONLY quick actions the current role is permitted to access.
  const quickActions = [
    canModeration && {
      id: 'moderation',
      title: 'Moderation Queue',
      description:
        metrics.pendingModeration > 0
          ? `${metrics.pendingModeration} items waiting for review`
          : 'All caught up — zero pending items',
      to: '/admin/moderation',
      icon: ShieldCheck,
      badge: metrics.pendingModeration > 0 ? `${metrics.pendingModeration} pending` : 'Clear',
    },
    canStudents && {
      id: 'students',
      title: 'Student Directory',
      description: `Browse ${metrics.totalStudents || 'all'} students across branches & years`,
      to: '/admin/students',
      icon: Users,
      badge: metrics.totalStudents > 0 ? String(metrics.totalStudents) : undefined,
    },
    canEvents && {
      id: 'events',
      title: 'Events',
      description: `${metrics.openEvents} open campus events ready to manage`,
      to: '/admin/events',
      icon: CalendarDays,
      badge: metrics.openEvents > 0 ? `${metrics.openEvents} open` : undefined,
    },
    canVoting && {
      id: 'voting',
      title: 'Voting Management',
      description: `${metrics.activeCampaigns} active voting campaigns`,
      to: '/admin/voting',
      icon: Vote,
      badge: metrics.activeCampaigns > 0 ? 'Live' : undefined,
    },
    canAnnouncements && {
      id: 'communications',
      title: 'Announcements',
      description: 'Publish updates directly to students',
      to: '/admin/communications',
      icon: Megaphone,
    },
    canExports && {
      id: 'exports',
      title: 'Exports',
      description: 'Download rosters & event reports',
      to: '/admin/exports',
      icon: Download,
    },
  ].filter(Boolean) as Array<{
    id: string;
    title: string;
    description: string;
    to: string;
    icon: React.FC<{ className?: string }>;
    badge?: string;
  }>;

  const ringValue = canModeration
    ? metrics.reviewedByMe
    : canEvents
      ? metrics.openEvents
      : metrics.totalStudents;
  const ringMax = canModeration
    ? Math.max(metrics.reviewedByMe + metrics.pendingModeration, 1)
    : Math.max(ringValue, 1);
  const ringLabel = canModeration ? 'Reviewed' : canEvents ? 'Open' : 'Students';

  return (
    <div className="space-y-8 text-left">
      {/* 1. EDITORIAL HERO SPLIT — matches Student DashboardPage */}
      <section aria-label={`${roleLabel} overview`} className="relative border-b border-edge/80 pb-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 right-0 size-72 rounded-full bg-brand/10 blur-3xl"
        />

        <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center lg:gap-10">
          <div className="min-w-0 flex-1 flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-7">
            <ProgressRing
              value={ringValue}
              max={ringMax}
              label={ringLabel}
              shouldReduce={shouldReduce}
            />

            <div className="min-w-0 flex-1 space-y-4">
              <KineticHeading
                as="h1"
                kicker={`01 · ${roleLabel} Cockpit`}
                className="text-headline-lg-mobile sm:text-headline-xl font-bold tracking-tight"
              >
                Welcome back, {displayName}
              </KineticHeading>

              <p className="max-w-2xl text-body-sm sm:text-body-md text-ink-secondary">
                {canModeration
                  ? metrics.pendingModeration > 0
                    ? `${metrics.pendingModeration} student submission${metrics.pendingModeration === 1 ? '' : 's'} are ready for your review. Your personal activity heatmap updates live.`
                    : 'Your moderation queue is clear. Nice consistency keeping student profiles verified.'
                  : canEvents
                    ? `You have ${metrics.openEvents} open event${metrics.openEvents === 1 ? '' : 's'} and ${metrics.activeCampaigns} active voting campaign${metrics.activeCampaigns === 1 ? '' : 's'}.`
                    : 'Your personal workspace shows only the tools assigned to your role.'}
              </p>

              {/* Inline priority strip */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs sm:text-sm">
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
                  <CountUpNumber value={heatmap.activeDays} /> active days
                </span>
              </div>

              {/* Rounded-full pill CTAs — strictly role-scoped */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {canModeration ? (
                  <Link
                    to="/admin/moderation"
                    onMouseEnter={() => prefetchAdminRoute('moderation')}
                    className="btn btn-primary min-h-[44px] rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <span>
                      {metrics.pendingModeration > 0 ? 'Open Moderation Queue' : 'View Reviewed Items'}
                    </span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                ) : canEvents ? (
                  <Link
                    to="/admin/events"
                    onMouseEnter={() => prefetchAdminRoute('events')}
                    className="btn btn-primary min-h-[44px] rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <span>Manage Events</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                ) : null}

                {canStudents && (
                  <Link
                    to="/admin/students"
                    onMouseEnter={() => prefetchAdminRoute('students')}
                    className="btn btn-secondary min-h-[44px] rounded-full px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5"
                  >
                    <Sparkles size={14} aria-hidden="true" />
                    <span>Browse Students</span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => void refetch()}
                  aria-label="Refresh overview"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-edge bg-surface text-ink-muted hover:text-ink hover:bg-surface-sunken transition-colors cursor-pointer"
                >
                  <RefreshCw size={15} className={isFetching ? 'animate-spin text-brand' : ''} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {isError && (
        <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
          Could not load live activity stats. Showing cached structure — try refreshing.
        </div>
      )}

      {/* 2. SMOOTH FOCUS TABS (Framer Motion layoutId pill) */}
      <div className="flex items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Cockpit view"
          className="inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-edge bg-surface-sunken/70 p-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {focusTabs.map((tab) => {
            const active = focusTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`${tabIdPrefix}-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFocusTab(tab.id)}
                className={`relative shrink-0 min-h-[44px] sm:min-h-[38px] rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active ? 'text-ink' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={shouldReduce ? undefined : 'subadmin-focus-tab-pill'}
                    transition={shouldReduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-surface shadow-xs border border-edge"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <span>{tab.label}</span>
                  {tab.meta && (
                    <span className="rounded-full bg-brand-soft px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand-soft-text tabular-nums">
                      {tab.meta}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. ANIMATED TAB PANELS */}
      <AnimatePresence mode="wait">
        {focusTab === 'overview' && (
          <motion.div
            key="overview"
            initial={shouldReduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={shouldReduce ? { duration: 0 } : CANVAS_TRANSITION}
            className="space-y-6"
          >
            {/* Personal Activity Heatmap */}
            <PersonalActivityHeatmap
              heatmap={heatmap}
              title="Your Activity Heatmap"
              subtitle={
                isLoading
                  ? 'Loading your 12-month review & action history…'
                  : `Personal review & action consistency for ${displayName}`
              }
            />

            {/* Role-scoped Quick Access Grid */}
            {quickActions.length > 0 && (
              <section aria-label="Your available tools" className="space-y-3">
                <h2 className="font-display text-base font-bold text-ink">Your Workspace</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {quickActions.map((item, idx) => {
                    const Icon = item.icon;
                    return (
                      <motion.div
                        key={item.id}
                        initial={shouldReduce ? false : { opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={
                          shouldReduce
                            ? { duration: 0 }
                            : { duration: 0.28, delay: idx * 0.05 }
                        }
                      >
                        <Link
                          to={item.to}
                          onMouseEnter={() => prefetchAdminRoute(item.id)}
                          className="group block h-full"
                        >
                          <BentoCard spotlight className="h-full p-5 transition-colors hover:border-brand/40">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand border border-brand/20">
                                <Icon className="h-5 w-5" aria-hidden="true" />
                              </div>
                              {item.badge && (
                                <span className="rounded-full border border-edge bg-surface-sunken px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-secondary">
                                  {item.badge}
                                </span>
                              )}
                            </div>
                            <h3 className="mt-4 font-display text-base font-bold text-ink group-hover:text-brand transition-colors">
                              {item.title}
                            </h3>
                            <p className="mt-1 text-xs sm:text-sm text-ink-muted leading-relaxed">
                              {item.description}
                            </p>
                            <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
                              <span>Open</span>
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                            </div>
                          </BentoCard>
                        </Link>
                      </motion.div>
                    );
                  })}
                </div>
              </section>
            )}
          </motion.div>
        )}

        {focusTab === 'activity' && (
          <motion.div
            key="activity"
            initial={shouldReduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={shouldReduce ? { duration: 0 } : CANVAS_TRANSITION}
            className="space-y-6"
          >
            <PersonalActivityHeatmap
              heatmap={heatmap}
              title="12-Month Personal Activity"
              subtitle="Every review, approval, and workspace action attributed to your account"
            />

            <BentoCard className="p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-brand" aria-hidden="true" />
                  <h3 className="font-display text-base font-bold text-ink">Recent Personal Actions</h3>
                </div>
                <span className="font-mono text-xs text-ink-muted">Latest {recentActivity.length}</span>
              </div>

              {recentActivity.length === 0 ? (
                <div className="rounded-xl border border-dashed border-edge py-10 text-center">
                  <Clock className="mx-auto h-6 w-6 text-ink-muted/60" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-ink">No recent activity logged yet</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Your reviews and actions will appear here and light up your heatmap.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-edge">
                  {recentActivity.map((entry) => (
                    <li key={entry.id} className="flex items-start justify-between gap-4 py-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-ink">{entry.action}</span>
                          <span className="rounded-full bg-surface-sunken px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                            {entry.category}
                          </span>
                        </div>
                        {entry.details && (
                          <p className="mt-0.5 text-xs text-ink-secondary truncate max-w-2xl">
                            {entry.details}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-xs text-ink-muted whitespace-nowrap">
                        {formatRelativeTime(entry.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </BentoCard>
          </motion.div>
        )}

        {focusTab === 'queue' && canModeration && (
          <motion.div
            key="queue"
            initial={shouldReduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={shouldReduce ? { duration: 0 } : CANVAS_TRANSITION}
          >
            <BentoCard className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-ink">
                    Moderation Queue Breakdown
                  </h3>
                  <p className="text-xs sm:text-sm text-ink-muted">
                    Pending student items grouped by content type
                  </p>
                </div>
                <Link
                  to="/admin/moderation"
                  className="btn btn-primary min-h-[40px] rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 self-start"
                >
                  <span>Start Reviewing</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="space-y-4">
                {queueItems.map((item, idx) => {
                  const Icon = item.icon;
                  const pct = Math.round((item.count / maxQueueCount) * 100);
                  return (
                    <Link
                      key={item.label}
                      to="/admin/moderation"
                      className="block rounded-xl border border-edge bg-surface-sunken/40 p-3.5 hover:border-brand/40 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                          <Icon className="h-4 w-4 text-brand" aria-hidden="true" />
                          <span>{item.label}</span>
                        </span>
                        <span className="font-mono text-sm font-bold text-ink tabular-nums">
                          {item.count}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
                        <motion.div
                          initial={shouldReduce ? { scaleX: pct / 100 } : { scaleX: 0 }}
                          animate={{ scaleX: item.count > 0 ? Math.max(pct / 100, 0.04) : 0 }}
                          transition={
                            shouldReduce
                              ? { duration: 0 }
                              : { duration: 0.55, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }
                          }
                          className="h-full w-full origin-left rounded-full bg-brand"
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </BentoCard>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SubAdminHomePage;
