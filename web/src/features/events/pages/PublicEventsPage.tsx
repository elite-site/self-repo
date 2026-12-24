import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Calendar,
  CalendarX2,
  ChevronRight,
  Clock,
  Lock,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { eventsApi } from '../api';
import { Event, classifyEventState, sortEvents } from '../types';
import { StudentSession } from '@/shared/types';
import { Navbar } from '@/shared/layout/Navbar';
import { FooterReveal } from '@/shared/layout/FooterReveal';
import { usePublicShell } from '@/shared/layout/PublicShellContext';
import { EmptyState } from '@/shared/ui/EmptyState';
import { ErrorState } from '@/shared/ui/ErrorState';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { AsymGrid, AsymFeatured, AsymSide } from '@/shared/layout/AsymLayout';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryLayout';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { MOTION_DURATIONS, MOTION_EASINGS, transitionReduced } from '@/shared/lib/motion';
import {
  BentoCard,
  CountUpNumber,
  KineticHeading,
  MorphFilterBar,
  ViewModeMorph,
  type ViewMode,
} from '@/shared/motion';

interface PublicEventsPageProps {
  session?: StudentSession | null;
  onLogout?: () => void;
}

function formatEventDateParts(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return {
    month: date.toLocaleDateString(undefined, { month: 'short' }).toUpperCase(),
    day: date.toLocaleDateString(undefined, { day: '2-digit' }),
    full: date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long' }),
  };
}

export const PublicEventsPage: React.FC<PublicEventsPageProps> = ({ session, onLogout }) => {
  const { hasShell } = usePublicShell();
  const shouldReduce = useReducedMotion();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'FULL' | 'CLOSED'>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);

  const loadEvents = useCallback(() => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    eventsApi
      .getPublicEvents()
      .then((data) => {
        if (!mountedRef.current || requestSeqRef.current !== seq) return;
        if (Array.isArray(data)) setEvents(sortEvents(data));
      })
      .catch(() => {
        if (!mountedRef.current || requestSeqRef.current !== seq) return;
        setError('We could not load department events right now.');
      })
      .finally(() => {
        if (!mountedRef.current || requestSeqRef.current !== seq) return;
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    document.title = 'Department Events — ELITE Portal';
    loadEvents();
    return () => {
      mountedRef.current = false;
    };
  }, [loadEvents]);

  const typeOptions = useMemo(() => {
    const uniqueTypes = Array.from(
      new Set(events.map((e) => (e.type || '').trim()).filter(Boolean)),
    );
    return [
      { value: 'ALL', label: 'All', count: events.length },
      ...uniqueTypes.map((type) => ({
        value: type,
        label: type,
        count: events.filter((e) => (e.type || '').trim() === type).length,
      })),
    ];
  }, [events]);

  const statusOptions = useMemo(() => {
    const counts = { OPEN: 0, FULL: 0, CLOSED: 0 };
    for (const e of events) {
      const state = classifyEventState(e);
      if (state.isOpenForRegistration) counts.OPEN += 1;
      else if (state.badgeLabel === 'Full') counts.FULL += 1;
      else counts.CLOSED += 1;
    }
    return [
      { value: 'ALL' as const, label: 'All', count: events.length },
      { value: 'OPEN' as const, label: 'Open', count: counts.OPEN },
      { value: 'FULL' as const, label: 'Full', count: counts.FULL },
      { value: 'CLOSED' as const, label: 'Closed', count: counts.CLOSED },
    ];
  }, [events]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (typeFilter !== 'ALL' && (e.type || '').trim() !== typeFilter) return false;
      if (statusFilter !== 'ALL') {
        const state = classifyEventState(e);
        if (statusFilter === 'OPEN' && !state.isOpenForRegistration) return false;
        if (statusFilter === 'FULL' && (state.isOpenForRegistration || state.badgeLabel !== 'Full')) return false;
        if (statusFilter === 'CLOSED' && (state.isOpenForRegistration || state.badgeLabel === 'Full')) return false;
      }
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        (e.description && e.description.toLowerCase().includes(q)) ||
        (e.type && e.type.toLowerCase().includes(q))
      );
    });
  }, [events, search, typeFilter, statusFilter]);

  const renderEventCard = (e: Event, index: number) => {
    const parts = formatEventDateParts(e.date);
    const isList = viewMode === 'list';
    const eventState = classifyEventState(e);
    const statusBadgeClass =
      eventState.badgeLabel === 'Open'
        ? 'badge badge-pending'
        : eventState.badgeLabel === 'Closed'
          ? 'badge badge-draft'
          : 'badge badge-rejected';

    return (
      <motion.article
        key={e.id}
        layout={!shouldReduce}
        initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          shouldReduce
            ? transitionReduced
            : {
                duration: MOTION_DURATIONS.normal,
                delay: Math.min(index * 0.03, 0.24),
                ease: MOTION_EASINGS.snappy,
              }
        }
        className="h-full"
        role="listitem"
      >
        <BentoCard
          interactive
          className={cn(
            'h-full overflow-hidden p-6',
            isList
              ? 'flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between'
              : 'flex flex-col justify-between',
          )}
        >
          <div className={cn('space-y-4', isList && 'flex-1')}>
            <div
              style={{ viewTransitionName: `event-cover-${e.id}` }}
              className="flex items-start justify-between gap-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-brand">{e.type || 'EVENT'}</span>
                <span className={cn(statusBadgeClass, 'inline-flex items-center gap-1')}>
                  {eventState.isOpenForRegistration ? (
                    <Clock size={12} strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <Lock size={12} strokeWidth={2} aria-hidden="true" />
                  )}
                  {eventState.badgeLabel}
                </span>
                {e.maxTeamSize && e.maxTeamSize > 1 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-edge bg-surface-sunken px-2.5 py-0.5 font-mono text-label-xs font-semibold tabular-nums text-ink-secondary">
                    <Users size={11} aria-hidden="true" />
                    Team ≤ {e.maxTeamSize}
                  </span>
                )}
              </div>

              {parts && (
                <div className="flex shrink-0 flex-col items-center rounded-xl border border-edge bg-surface-sunken px-2.5 py-1 text-center">
                  <span className="font-mono text-label-xs font-bold uppercase tracking-wider text-ink-muted">
                    {parts.month}
                  </span>
                  <span className="font-display text-lg font-extrabold leading-tight tabular-nums text-ink">
                    {parts.day}
                  </span>
                </div>
              )}
            </div>

            <div>
              <h2
                style={{ viewTransitionName: `event-title-${e.id}` }}
                className="font-display text-xl font-bold tracking-tight text-ink transition-colors group-hover:text-ink-brand"
              >
                <Link
                  to={`/events/${e.id}`}
                  className="focus-visible:outline-none focus-visible:underline"
                >
                  {e.title}
                </Link>
              </h2>
              {e.description && (
                <p
                  className={cn(
                    'mt-2 text-body-sm leading-relaxed text-ink-secondary',
                    isList ? 'line-clamp-2 max-w-2xl' : 'line-clamp-3',
                  )}
                >
                  {e.description}
                </p>
              )}
            </div>
          </div>

          <div
            className={cn(
              'flex items-center justify-between gap-4',
              isList
                ? 'border-t border-edge pt-4 sm:shrink-0 sm:border-t-0 sm:pt-0'
                : 'mt-6 border-t border-edge pt-4',
            )}
          >
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              {parts ? parts.full : 'Date TBA'}
            </span>

            <Link
              to={`/events/${e.id}`}
              className="inline-flex min-h-[44px] items-center gap-1 text-label-sm font-semibold text-ink-brand hover:underline"
              aria-label={`View details for ${e.title}`}
            >
              <span>View details</span>
              <ChevronRight size={14} strokeWidth={2.5} aria-hidden="true" />
            </Link>
          </div>
        </BentoCard>
      </motion.article>
    );
  };

  return (
    <div
      className={cn(
        'flex min-h-[100dvh] flex-col bg-surface-canvas text-ink',
        !hasShell && 'pb-24 md:pb-0',
      )}
    >
      {!hasShell && <Navbar session={session ?? null} onLogout={onLogout ?? (() => {})} />}

      <main className="flex-1 py-10 sm:py-14">
        <div className="mx-auto max-w-canvas px-6 sm:px-10">
          <header className="mb-10" data-reveal>
            <AsymGrid>
              <AsymFeatured cols="8" className="flex flex-col justify-between">
                <div>
                  <KineticHeading
                    as="h1"
                    kicker="SASI IT · SEASON 2026"
                    className="text-4xl font-extrabold leading-[1.06] tracking-[-0.04em] sm:text-5xl"
                  >
                    Department Events
                  </KineticHeading>
                  <p className="mt-3 max-w-2xl text-body-lg text-ink-secondary">
                    Hackathons, technical symposiums, coding competitions, and guest lectures
                    hosted by SASI IT.
                  </p>
                </div>

                <div className="mt-7 space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative w-full max-w-md">
                      <label htmlFor="public-events-search" className="sr-only">
                        Search events
                      </label>
                      <Search
                        size={16}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
                        aria-hidden="true"
                      />
                      <input
                        id="public-events-search"
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search events by title, description, or type…"
                        className="input min-h-[44px] rounded-xl pl-10"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <p className="shrink-0 font-mono text-xs tabular-nums text-ink-muted">
                        <CountUpNumber value={filtered.length} className="font-semibold text-ink" />{' '}
                        {filtered.length === 1 ? 'event' : 'events'} listed
                      </p>

                      <ViewModeMorph
                        value={viewMode}
                        onChange={(m) => setViewMode(m === 'list' ? 'list' : 'grid')}
                        modes={['grid', 'list']}
                        layoutId="public-events-view-mode"
                        ariaLabel="Events layout mode"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <MorphFilterBar
                      items={statusOptions}
                      value={statusFilter}
                      onChange={setStatusFilter}
                      layoutId="public-events-status-filter"
                      ariaLabel="Filter events by registration status"
                    />
                    {typeOptions.length > 1 && (
                      <MorphFilterBar
                        items={typeOptions}
                        value={typeFilter}
                        onChange={setTypeFilter}
                        layoutId="public-events-type-filter"
                        ariaLabel="Filter events by type"
                      />
                    )}
                  </div>
                </div>
              </AsymFeatured>

              <AsymSide cols="4">
                <BentoCard className="flex h-full flex-col justify-between p-6">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 font-display text-base font-bold text-ink">
                      <Calendar size={17} className="text-ink-brand" aria-hidden="true" />
                      <span>Participation Guide</span>
                    </div>
                    <p className="text-body-xs leading-relaxed text-ink-secondary">
                      All schedules and venue details are public. To register as an individual or
                      team, sign in with your SASI student account.
                    </p>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-edge pt-4 font-mono text-xs text-ink-secondary">
                    <span className="inline-flex items-center gap-1.5 text-ink-brand">
                      <ShieldCheck size={14} aria-hidden="true" />
                      <span>SASI Students</span>
                    </span>
                    <span className="badge badge-brand">
                      <CountUpNumber value={events.length} /> Active
                    </span>
                  </div>
                </BentoCard>
              </AsymSide>
            </AsymGrid>
          </header>

          <div className="mt-8">
            {loading ? (
              <SkeletonPage label="Loading events" cards={3} rows={2} />
            ) : error ? (
              <ErrorState title="Unable to load events" message={error} onRetry={loadEvents} />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={CalendarX2}
                title="No events found"
                description={
                  search || typeFilter !== 'ALL'
                    ? 'Try clearing your search query or switching filters.'
                    : 'There are no department events scheduled at this moment.'
                }
              />
            ) : viewMode === 'grid' ? (
              <MasonryGrid cols={3} role="list" aria-label="Department events">
                {filtered.map((e, index) => (
                  <MasonryItem key={e.id}>{renderEventCard(e, index)}</MasonryItem>
                ))}
              </MasonryGrid>
            ) : (
              <div className="space-y-4" role="list" aria-label="Department events">
                {filtered.map((e, index) => renderEventCard(e, index))}
              </div>
            )}
          </div>
        </div>
      </main>

      <FooterReveal />
    </div>
  );
};

export default PublicEventsPage;
