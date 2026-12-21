import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Users,
  Briefcase,
  CalendarDays,
  Vote,
  Layers,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Clapperboard,
  ShieldCheck,
  BookOpen,
  LucideIcon,
} from 'lucide-react';
import { AdminStats } from '../types';
import { AdminTab } from '@/shared/layout/Sidebar';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymGrid';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryGrid';
import { BentoCard, CountUpNumber, KineticHeading } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';

interface StatsDashboardProps {
  stats: AdminStats | null;
  loading: boolean;
  onNavigateTab?: (target: string) => void;
}

const RATING_META: Record<string, { dot: string; text: string; label: string }> = {
  GOOD: { dot: 'bg-status-approved', text: 'text-status-approved', label: 'Good' },
  AVERAGE: { dot: 'bg-status-pending', text: 'text-status-pending', label: 'Average' },
  POOR: { dot: 'bg-status-rejected', text: 'text-status-rejected', label: 'Poor' },
};

const metric = (value: number | null | undefined): number | null =>
  typeof value === 'number' ? value : null;

const DashboardSkeleton: React.FC = () => (
  <div className="space-y-6 animate-fade-in-up" aria-busy="true">
    <span className="sr-only" role="status">
      Loading portal statistics
    </span>
    <div className="space-y-2">
      <div className="skeleton h-8 w-72 max-w-full" />
      <div className="skeleton h-4 w-96 max-w-full" />
    </div>
    <div className="asym-grid">
      <div className="asym-featured skeleton h-64" />
      <div className="asym-side skeleton h-64" />
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="skeleton h-80" />
      <div className="skeleton h-80" />
      <div className="skeleton h-80" />
    </div>
  </div>
);

export const StatsDashboard: React.FC<StatsDashboardProps> = ({
  stats,
  loading,
  onNavigateTab,
}) => {
  const navigate = useNavigate();
  const shouldReduce = useReducedMotion();

  if (loading || !stats) {
    return <DashboardSkeleton />;
  }

  const portal = stats.portal;
  const submitted = stats.totalVideos ?? 0;
  const rated = stats.totalRated ?? 0;
  const ratedPct = submitted > 0 ? Math.round((rated / submitted) * 100) : 0;
  const bySection = Array.isArray(stats.bySection) ? stats.bySection : [];
  const maxSectionSubmitted = Math.max(1, ...bySection.map((s) => s.submitted ?? 0));
  const pendingModeration = portal?.pendingModeration ?? 0;
  const byRating = stats.byRating || {};
  const hasRatings = Boolean(byRating.GOOD || byRating.AVERAGE || byRating.POOR);

  const handleNavigate = (target: string) => {
    if (onNavigateTab) {
      onNavigateTab(target);
    } else {
      navigate(target.startsWith('/') ? target : `/admin/${target}`);
    }
  };

  const totalPortfolioItems = portal
    ? portal.totalProjects + portal.totalAchievements + portal.totalCertificates
    : null;

  const kpis = [
    {
      label: 'Enrolled students',
      value: metric(portal?.totalStudents),
      isZero: portal ? portal.totalStudents === 0 : false,
      hint: `${metric(portal?.totalProfiles) ?? '—'} active profiles`,
      hintTarget: '/admin/students?filter=active',
      icon: Users,
      tab: 'students' as AdminTab,
    },
    {
      label: 'Portfolio items',
      value: totalPortfolioItems,
      isZero: totalPortfolioItems === 0,
      hint: portal ? `${portal.totalProjects} builds · ${portal.totalAchievements} awards` : '—',
      hintTarget: '/admin/moderation',
      icon: Briefcase,
      tab: 'moderation' as AdminTab,
    },
    {
      label: 'Events',
      value: metric(portal?.totalEvents),
      isZero: portal ? portal.totalEvents === 0 : false,
      hint: `${metric(portal?.totalRegistrations) ?? '—'} registrations`,
      hintTarget: '/admin/events',
      icon: CalendarDays,
      tab: 'events' as AdminTab,
    },
    {
      label: 'Voting campaigns',
      value: metric(portal?.totalCampaigns),
      isZero: portal ? portal.totalCampaigns === 0 : false,
      hint: `${metric(portal?.totalVotes) ?? '—'} ballots cast`,
      hintTarget: '/admin/voting-results',
      icon: Vote,
      tab: 'voting' as AdminTab,
    },
  ];

  const shortcuts: {
    label: string;
    description: string;
    tab: AdminTab;
    icon: LucideIcon;
  }[] = [
    {
      label: 'Moderation queue',
      description: 'Review pending projects, achievements and certificates',
      tab: 'moderation',
      icon: ShieldCheck,
    },
    {
      label: 'Video submissions',
      description: 'Play clips, rate them and write feedback',
      tab: 'submissions',
      icon: Clapperboard,
    },
    {
      label: 'Student roster',
      description: 'Search and manage department student records',
      tab: 'students',
      icon: Users,
    },
    {
      label: 'Events',
      description: 'Create competitions, hackathons and workshops',
      tab: 'events',
      icon: CalendarDays,
    },
    {
      label: 'Elections',
      description: 'Configure ballots and track votes cast',
      tab: 'voting',
      icon: Vote,
    },
    {
      label: 'Study resources',
      description: 'Curate course notes, decks, and lab manuals',
      tab: 'resources',
      icon: BookOpen,
    },
  ];

  return (
    <div className="space-y-8">
      {/* 1. TOP ASYMMETRICAL HERO (12-col grid: 8 cols Featured KPIs, 4 cols Side Accent Block) */}
      <AsymGrid>
        <AsymFeatured cols={8} className="justify-between">
          <div className="pb-3 border-b border-edge">
            <KineticHeading
              as="h1"
              kicker="OPS COCKPIT · LIVE TELEMETRY"
              subtitle="Student roster, moderated portfolios, registrations and department voting in one place."
            >
              Operations dashboard
            </KineticHeading>
          </div>

          {/* KPI BENTO COCKPIT */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4 mt-2">
            {kpis.map((kpi) => {
              const isZero = kpi.isZero;
              return (
                <BentoCard
                  key={kpi.label}
                  spotlight={!isZero}
                  hoverLift={!isZero}
                  onClick={() => handleNavigate(kpi.tab)}
                  className={`min-h-[152px] h-full flex flex-col justify-between group p-4 sm:p-5 rounded-xl ${
                    isZero
                      ? 'bg-surface-sunken/40 border-edge/60 text-ink-muted shadow-none'
                      : 'hover:border-brand/40 hover:bg-surface-raised'
                  }`}
                >
                  <div className="flex h-full flex-col justify-between gap-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-medium ${isZero ? 'text-ink-muted' : 'text-ink-muted'}`}>
                        {kpi.label}
                      </span>
                      <kpi.icon
                        size={16}
                        strokeWidth={1.75}
                        className={`shrink-0 transition-transform duration-fast ${
                          isZero
                            ? 'text-ink-muted'
                            : 'text-brand group-hover:scale-110'
                        }`}
                        aria-hidden="true"
                      />
                    </div>

                    <div
                      className={`my-2 block font-mono font-bold text-3xl sm:text-4xl tabular-nums tracking-tight ${
                        isZero ? 'text-ink-muted' : 'text-ink'
                      }`}
                    >
                      {kpi.value !== null ? <CountUpNumber value={kpi.value} /> : '—'}
                    </div>

                    {isZero ? (
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                        <CheckCircle2 size={13} strokeWidth={2.5} className="shrink-0 text-ink-muted" aria-hidden="true" />
                        <span className="truncate text-ink-muted">{kpi.hint}</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleNavigate(kpi.hintTarget);
                        }}
                        className="inline-flex w-full items-center gap-1.5 min-h-[44px] text-xs font-semibold text-ink hover:text-brand transition-colors cursor-pointer group/hint text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-md"
                      >
                        <CheckCircle2 size={13} strokeWidth={2.5} className="shrink-0 text-status-approved" aria-hidden="true" />
                        <span className="min-w-0 leading-snug underline decoration-edge-strong underline-offset-2 group-hover/hint:decoration-[var(--brand)]">{kpi.hint}</span>
                        <ArrowRight size={11} className="opacity-60 group-hover/hint:opacity-100 group-hover/hint:translate-x-0.5 transition-[opacity,transform] shrink-0" />
                      </button>
                    )}
                  </div>
                </BentoCard>
              );
            })}
          </div>
        </AsymFeatured>

        {/* ASYM SIDE COLUMN: Brand Accent Block with urgent queue / alerts + rapid action */}
        <AsymSide cols={4}>
          <AsymAccent className="flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-brand text-on-primary">
                  <ShieldCheck size={13} className="shrink-0" />
                  Review Status
                </span>
                {pendingModeration > 0 && (
                  <span className="px-2.5 py-0.5 text-xs font-mono tabular-nums font-bold rounded-full bg-brand text-on-primary">
                    <CountUpNumber value={pendingModeration} /> Pending
                  </span>
                )}
              </div>

              <h2 className="font-display text-lg font-bold text-ink">
                {pendingModeration > 0 ? 'Action Required in Moderation' : 'Moderation Queue Clear'}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-ink-secondary leading-relaxed">
                {pendingModeration > 0
                  ? `${pendingModeration} student portfolio items, projects, or achievements are awaiting administrative verification.`
                  : 'All student submissions, achievements, and portfolio entries have been evaluated and verified.'}
              </p>

              {/* Quick stats counter */}
              <div className="mt-4 pt-3 border-t border-brand/20 grid grid-cols-2 gap-3 text-left">
                <div className="p-2.5 rounded-lg bg-surface/65 border border-brand/10">
                  <span className="text-xs text-ink-muted block">Videos Evaluated</span>
                  <span className="text-xl font-mono font-bold text-ink tabular-nums">
                    <CountUpNumber value={ratedPct} suffix="%" />
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-surface/65 border border-brand/10">
                  <span className="text-xs text-ink-muted block">Total Uploads</span>
                  <span className="text-xl font-mono font-bold text-ink tabular-nums">
                    <CountUpNumber value={submitted} />
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5">
              <button
                type="button"
                onClick={() => handleNavigate(pendingModeration > 0 ? 'moderation' : 'submissions')}
                className="btn btn-primary w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <AlertCircle size={15} strokeWidth={2} aria-hidden="true" />
                <span className="tabular-nums">{pendingModeration > 0 ? `${pendingModeration} awaiting review` : 'Review Submissions'}</span>
                <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. MASONRY LAYOUT FOR PROGRESS, BREAKDOWNS & JUMP ACTIONS */}
      <MasonryGrid cols={3}>
        {/* ITEM 1: CAMPAIGN PROGRESS & RATINGS */}
        <MasonryItem>
          <BentoCard hoverLift={false} className="p-5 sm:p-6">
            <section className="min-w-0 flex flex-col justify-between" aria-labelledby="campaign-heading">
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-edge">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-soft-text border border-brand/20">
                      <Clapperboard size={18} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h2 id="campaign-heading" className="font-sans font-semibold text-base sm:text-lg leading-snug text-ink">
                        Introduction video campaign
                      </h2>
                      <p className="text-xs sm:text-sm text-ink-secondary tabular-nums">
                        {rated} of {submitted} uploaded videos evaluated
                      </p>
                    </div>
                  </div>

                  <div className="flex items-baseline gap-1 bg-surface-sunken px-3.5 py-1.5 rounded-lg border border-edge self-start sm:self-center shrink-0">
                    <span className="font-mono font-bold text-2xl tabular-nums text-ink">
                      <CountUpNumber value={ratedPct} />
                    </span>
                    <span className="text-sm font-mono font-semibold text-ink-muted">%</span>
                  </div>
                </div>

                {/* Evaluation coverage progress bar */}
                <div className="mt-4">
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink-muted mb-2.5 flex-wrap">
                    <span className="font-medium text-ink-secondary">Evaluation coverage</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums font-semibold text-ink px-2 py-1 rounded-md bg-surface-sunken border border-edge text-xs">
                        {ratedPct}% complete
                      </span>
                      <button
                        type="button"
                        onClick={() => handleNavigate('/admin/submissions')}
                        className="btn btn-primary text-xs py-1.5 px-3 min-h-[44px] font-semibold shrink-0 cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Clapperboard size={13} strokeWidth={2} aria-hidden="true" />
                        <span>Start Evaluation</span>
                      </button>
                    </div>
                  </div>
                  <div
                    className="h-2.5 w-full overflow-hidden rounded-full bg-surface-sunken"
                    role="progressbar"
                    aria-valuenow={ratedPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Evaluation coverage"
                  >
                    <motion.div
                      initial={shouldReduce ? false : { scaleX: 0 }}
                      animate={{ scaleX: Math.min(1, Math.max(0, ratedPct / 100)) }}
                      transition={
                        shouldReduce
                          ? { duration: 0 }
                          : { duration: MOTION_DURATIONS.moderate, ease: MOTION_EASINGS.snappy }
                      }
                      style={{ transformOrigin: 'left center' }}
                      className="h-full w-full rounded-full bg-brand"
                    />
                  </div>
                </div>

                {hasRatings && (
                  <div className="mt-6 border-t border-edge pt-4">
                    <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
                      Evaluation ratings
                    </h3>
                    <dl className="mt-3 grid grid-cols-3 gap-2.5">
                      {(['GOOD', 'AVERAGE', 'POOR'] as const).map((rating) => {
                        const meta = RATING_META[rating];
                        return (
                          <div key={rating} className="p-3 rounded-lg bg-surface-sunken border border-edge text-center">
                            <dd className={`font-mono font-bold text-2xl tabular-nums ${meta.text}`}>
                              <CountUpNumber value={byRating[rating] || 0} />
                            </dd>
                            <dt className="mt-1 flex items-center justify-center gap-1.5 text-xs font-medium text-ink-secondary">
                              <span className={`h-2 w-2 rounded-full ${meta.dot}`} aria-hidden="true" />
                              {meta.label}
                            </dt>
                          </div>
                        );
                      })}
                    </dl>
                  </div>
                )}
              </div>
            </section>
          </BentoCard>
        </MasonryItem>

        {/* ITEM 2: SUBMISSIONS BY SECTION */}
        <MasonryItem>
          <BentoCard hoverLift={false} className="p-5 sm:p-6">
            <section className="min-w-0 flex flex-col justify-between" aria-label="Section Breakdown">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-edge">
                  <div>
                    <h2 className="font-sans font-semibold text-base sm:text-lg text-ink">
                      Submissions by section
                    </h2>
                    <p className="text-xs text-ink-muted mt-0.5">Click section to filter student list</p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-ink-muted bg-surface-sunken px-2.5 py-1 rounded-full border border-edge">
                    {bySection.length} Sections
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {bySection.length === 0 ? (
                    <p className="py-6 text-center text-sm text-ink-muted">No video submissions recorded yet.</p>
                  ) : (
                    bySection.map((sec, idx) => {
                      const ratio =
                        sec.submitted > 0
                          ? Math.max(0.06, Math.min(1, sec.submitted / maxSectionSubmitted))
                          : 0;
                      return (
                        <button
                          key={`${sec.label}-${idx}`}
                          type="button"
                          onClick={() => {
                            const params = new URLSearchParams();
                            if (sec.year) params.set('year', String(sec.year));
                            if (sec.section) params.set('section', sec.section);
                            params.set('uploaded', 'yes');
                            handleNavigate(`/admin/students?${params.toString()}`);
                          }}
                          className="w-full min-h-[44px] text-left p-3 rounded-lg border border-edge bg-surface hover:border-brand/40 hover:bg-surface-sunken/70 transition-colors duration-fast cursor-pointer group flex flex-col gap-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="truncate text-ink font-medium group-hover:text-brand transition-colors">
                                Section {sec.label}
                              </span>
                              <ArrowRight size={12} className="text-ink-muted opacity-100 sm:opacity-0 sm:group-hover:opacity-100 group-hover:translate-x-0.5 transition-[opacity,transform] shrink-0" />
                            </div>
                            <span className="shrink-0 font-mono tabular-nums text-ink-secondary font-semibold group-hover:text-ink">
                              {sec.submitted}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken group-hover:bg-surface-inset">
                            <motion.div
                              initial={shouldReduce ? false : { scaleX: 0 }}
                              animate={{ scaleX: ratio }}
                              transition={
                                shouldReduce
                                  ? { duration: 0 }
                                  : {
                                      duration: MOTION_DURATIONS.moderate,
                                      delay: Math.min(idx * 0.04, 0.24),
                                      ease: MOTION_EASINGS.snappy,
                                    }
                              }
                              style={{ transformOrigin: 'left center' }}
                              className="h-full w-full rounded-full bg-brand"
                            />
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </section>
          </BentoCard>
        </MasonryItem>

        {/* ITEM 3: QUICK JUMP ACTIONS */}
        <MasonryItem>
          <BentoCard hoverLift={false} className="p-5 sm:p-6">
            <section className="min-w-0 flex flex-col justify-between" aria-labelledby="shortcuts-heading">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-edge">
                  <h2 id="shortcuts-heading" className="font-sans font-semibold text-base sm:text-lg text-ink">
                    Jump to
                  </h2>
                  <span className="text-xs text-ink-muted font-medium">Quick admin actions</span>
                </div>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {shortcuts.map((shortcut) => {
                    const Icon = shortcut.icon;
                    const isModeration = shortcut.tab === 'moderation';
                    return (
                      <button
                        key={shortcut.tab}
                        type="button"
                        onClick={() => handleNavigate(shortcut.tab)}
                        className="surface border border-edge rounded-xl p-3.5 text-left transition-colors duration-fast hover:border-brand/40 hover:bg-surface-sunken/70 group flex flex-col justify-between min-h-[108px] w-full cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-sunken border border-edge text-ink-secondary group-hover:text-brand group-hover:border-brand/30 transition-colors">
                            <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                          </div>
                          {isModeration && pendingModeration > 0 ? (
                            <span className="px-2 py-0.5 text-xs font-mono tabular-nums font-bold rounded-full bg-brand text-on-primary leading-none">
                              {pendingModeration}
                            </span>
                          ) : (
                            <ArrowRight
                              size={14}
                              strokeWidth={2}
                              className="text-ink-muted group-hover:text-ink group-hover:translate-x-0.5 transition-[color,transform]"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <div className="mt-2">
                          <span className="block font-sans font-semibold text-xs sm:text-sm leading-snug text-ink group-hover:text-brand transition-colors">
                            {shortcut.label}
                          </span>
                          <span className="mt-0.5 block line-clamp-2 text-xs text-ink-muted">
                            {shortcut.description}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </BentoCard>
        </MasonryItem>
      </MasonryGrid>

      {!portal && (
        <p className="flex items-center gap-2 text-sm text-ink-muted">
          <Layers size={14} strokeWidth={2} aria-hidden="true" />
          <span>Portal totals are unavailable right now — the figures above only cover video submissions.</span>
        </p>
      )}
    </div>
  );
};

export default StatsDashboard;
