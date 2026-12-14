import React, { useId } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, CalendarX2, Sparkles, ArrowRight } from 'lucide-react';
import { EmptyState } from '@/shared/ui/EmptyState';
import { ErrorState } from '@/shared/ui/ErrorState';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryLayout';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { transitionTabSpring } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/cn';
import { useEvents } from '../hooks/useEvents';
import { EventCard } from '../components';

export const EventsPage: React.FC = () => {
  const {
    filteredEvents,
    registeredEventIds,
    loading,
    error,
    activeTab,
    setActiveTab,
    search,
    setSearch,
    loadEventsData,
  } = useEvents();

  if (loading) {
    return <SkeletonPage label="Loading events" cards={3} rows={2} />;
  }

  if (error) {
    return (
      <ErrorState
        title="Unable to load events"
        message={error}
        onRetry={() => loadEventsData(true)}
      />
    );
  }

  const shouldReduce = useReducedMotion();
  const tabLayoutId = useId();
  const spotlightEvent = filteredEvents.find((e) => e.status === 'PUBLISHED') || filteredEvents[0];

  return (
    <div className="space-y-8 page-enter max-w-6xl mx-auto text-left pb-12">
      {/* 1. ASYMMETRICAL UPCOMING EVENT SPOTLIGHT */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <header className="space-y-1.5">
            <h1 className="font-heading text-headline-lg-mobile text-ink sm:text-headline-lg font-bold">
              Events & Hackathons
            </h1>
            <p className="text-body-md text-ink-secondary max-w-xl">
              Competitions, technical symposiums, hackathons and guest industry sessions.
            </p>
          </header>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div
              role="tablist"
              aria-label="Filter events"
              className="flex shrink-0 gap-1 rounded-xl border border-edge bg-surface-sunken p-1 items-center"
            >
              {(['All', 'Open', 'Registered'] as const).map((tab) => {
                const isSelected = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      'relative rounded-lg px-4 py-2 text-label-sm font-semibold transition-colors duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer min-h-[44px]',
                      isSelected ? 'text-ink' : 'text-ink-secondary hover:text-ink',
                    )}
                  >
                    {isSelected &&
                      (shouldReduce ? (
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 rounded-lg bg-surface border border-edge"
                        />
                      ) : (
                        <motion.span
                          aria-hidden="true"
                          layoutId={`events-tab-${tabLayoutId}`}
                          transition={transitionTabSpring}
                          className="absolute inset-0 rounded-lg bg-surface border border-edge"
                        />
                      ))}
                    <span className="relative z-10">{tab}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <label htmlFor="events-search" className="sr-only">Search events</label>
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="events-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search events…"
                className="input pl-10 min-h-[44px]"
              />
            </div>
          </div>
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex flex-col justify-between h-full shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-headline-sm font-bold text-ink flex items-center gap-2">
                  <Sparkles size={16} className="text-brand shrink-0" aria-hidden="true" />
                  <span>Event Spotlight</span>
                </h2>
                <span className="badge badge-brand text-[11px] tabular-nums">
                  {registeredEventIds.size} Registered
                </span>
              </div>
              {spotlightEvent ? (
                <div>
                  <h3 className="font-heading text-body-sm font-bold text-ink line-clamp-1">{spotlightEvent.title}</h3>
                  <p className="text-body-xs text-ink-secondary line-clamp-2 mt-0.5">
                    {spotlightEvent.description || 'Join upcoming department technical events to expand practical experience.'}
                  </p>
                </div>
              ) : (
                <p className="text-body-xs text-ink-secondary">
                  Participate in college and department level hackathons to earn achievement credentials.
                </p>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-brand/20 flex items-center justify-between">
              <Link
                to="/events/registrations"
                className="btn btn-primary text-xs px-4 py-2 min-h-[44px] rounded-full inline-flex items-center gap-1.5 transition-all duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)]"
              >
                <span>My Registrations</span>
                <ArrowRight size={12} aria-hidden="true" />
              </Link>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. MASONRY EVENTS GRID */}
      {filteredEvents.length === 0 ? (
        <EmptyState
          icon={CalendarX2}
          title="No events match your filter"
          description={
            search
              ? 'Try widening your search keywords or switching tabs.'
              : 'There are currently no events listed in this section.'
          }
        />
      ) : (
        <MasonryGrid cols={3}>
          {filteredEvents.map((e) => (
            <MasonryItem key={e.id} className="card-lift">
              <EventCard event={e} isRegistered={registeredEventIds.has(e.id)} />
            </MasonryItem>
          ))}
        </MasonryGrid>
      )}
    </div>
  );
};

export default EventsPage;
