import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutGroup } from 'framer-motion';
import { Search, CalendarX2, Sparkles, ArrowRight } from 'lucide-react';
import { EmptyState } from '@/shared/ui/EmptyState';
import { ErrorState } from '@/shared/ui/ErrorState';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import {
  CountUpNumber,
  KineticHeading,
  MorphFilterBar,
  ViewModeMorph,
  type MorphFilterItem,
  type ViewMode,
} from '@/shared/motion';
import { useEvents } from '../hooks/useEvents';
import { classifyEventState } from '../types';
import { EventCard } from '../components';

type EventTab = 'All' | 'Open' | 'Registered';

export const EventsPage: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const {
    events,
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

  const spotlightEvent =
    filteredEvents.find((e) => classifyEventState(e).isOpenForRegistration) ||
    filteredEvents[0];
  const openCount = events.filter(
    (e) => classifyEventState(e).isOpenForRegistration && !registeredEventIds.has(e.id),
  ).length;
  const filterItems: MorphFilterItem<EventTab>[] = [
    { value: 'All', label: 'All', count: events.length },
    { value: 'Open', label: 'Open', count: openCount },
    { value: 'Registered', label: 'Registered', count: registeredEventIds.size },
  ];

  return (
    <div className="space-y-8 max-w-6xl mx-auto text-left pb-12">
      {/* 1. ASYMMETRICAL UPCOMING EVENT SPOTLIGHT */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <header className="space-y-2">
            <KineticHeading
              as="h1"
              indexLabel="14"
              kicker="Live · Hackathons & Workshops"
              className="text-2xl sm:text-4xl font-bold text-ink"
            >
              Events & Hackathons
            </KineticHeading>
            <p className="text-body-md text-ink-secondary max-w-xl">
              Competitions, technical symposiums, hackathons and guest industry sessions.
            </p>
          </header>

          <div className="flex flex-col gap-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <MorphFilterBar
                items={filterItems}
                value={activeTab}
                onChange={setActiveTab}
                ariaLabel="Filter events"
              />

              <ViewModeMorph
                value={viewMode}
                onChange={setViewMode}
                modes={['grid', 'list']}
                ariaLabel="Events view layout"
              />
            </div>

            <div className="relative min-w-0 max-w-md">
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
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-headline-sm font-bold text-ink flex items-center gap-2">
                  <Sparkles size={16} className="text-brand shrink-0" aria-hidden="true" />
                  <span>Event Spotlight</span>
                </h2>
                <span className="badge badge-brand text-label-xs tabular-nums">
                  <CountUpNumber value={registeredEventIds.size} duration={0.45} suffix=" Registered" />
                </span>
              </div>
              {spotlightEvent ? (
                <div>
                  <h3 className="font-heading text-body-sm font-bold text-ink line-clamp-1">
                    {spotlightEvent.title}
                  </h3>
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
                to="/registrations"
                className="btn btn-primary text-xs px-4 py-2 min-h-[44px] rounded-full inline-flex items-center gap-1.5"
              >
                <span>My Registrations</span>
                <ArrowRight size={12} aria-hidden="true" />
              </Link>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. MORPHING EVENTS GRID / LIST */}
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
        <LayoutGroup>
          {viewMode === 'list' ? (
            <div className="space-y-4" role="list" aria-label="Events list">
              {filteredEvents.map((e) => (
                <EventCard
                  key={e.id}
                  event={e}
                  isRegistered={registeredEventIds.has(e.id)}
                  layoutMode="list"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" role="list" aria-label="Events grid">
              {filteredEvents.map((e) => (
                <EventCard
                  key={e.id}
                  event={e}
                  isRegistered={registeredEventIds.has(e.id)}
                  layoutMode="grid"
                />
              ))}
            </div>
          )}
        </LayoutGroup>
      )}
    </div>
  );
};

export default EventsPage;
