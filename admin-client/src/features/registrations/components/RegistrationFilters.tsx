import React from 'react';
import { Search } from 'lucide-react';
import { EventItem } from '@/features/events/types';
import { MorphFilterBar } from '@/shared/motion';

export interface RegistrationFiltersProps {
  activeView?: 'table' | 'teams';
  events: EventItem[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedEventId: string;
  setSelectedEventId: (id: string) => void;
  selectedStatus: string;
  setSelectedStatus: (status: string) => void;
  selectedYear: string;
  setSelectedYear: (yr: string) => void;
  selectedSection: string;
  setSelectedSection: (sec: string) => void;
  selectedTeamFilter: 'all' | 'team' | 'solo';
  setSelectedTeamFilter: (filter: 'all' | 'team' | 'solo') => void;
  setPage: (page: number) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  onSearchSubmit: (e: React.FormEvent) => void;
}

export const RegistrationFilters: React.FC<RegistrationFiltersProps> = ({
  activeView = 'table',
  events,
  searchQuery,
  setSearchQuery,
  selectedEventId,
  setSelectedEventId,
  selectedStatus,
  setSelectedStatus,
  selectedYear,
  setSelectedYear,
  selectedSection,
  setSelectedSection,
  selectedTeamFilter,
  setSelectedTeamFilter,
  setPage,
  hasActiveFilters,
  onResetFilters,
  onSearchSubmit,
}) => {
  return (
    <div className="bg-surface p-4 rounded-2xl border border-edge space-y-3 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MorphFilterBar
          ariaLabel={activeView === 'teams' ? 'Filter by team status' : 'Filter by registration status'}
          value={selectedStatus}
          onChange={(status) => {
            setSelectedStatus(status);
            setPage(1);
          }}
          options={
            activeView === 'teams'
              ? [
                  { id: 'ALL', label: 'All' },
                  { id: 'FORMING', label: 'Forming' },
                  { id: 'ACTIVE', label: 'Active' },
                  { id: 'COMPLETE', label: 'Complete' },
                  { id: 'REJECTED', label: 'Rejected' },
                ]
              : [
                  { id: 'ALL', label: 'All' },
                  { id: 'CONFIRMED', label: 'Confirmed' },
                  { id: 'PENDING', label: 'Pending' },
                  { id: 'WAITLISTED', label: 'Waitlisted' },
                  { id: 'CANCELLED', label: 'Cancelled' },
                  { id: 'REJECTED', label: 'Rejected' },
                ]
          }
        />

        {activeView === 'table' && (
          <MorphFilterBar<'all' | 'team' | 'solo'>
            ariaLabel="Filter by participation mode"
            value={selectedTeamFilter}
            onChange={(mode) => {
              setSelectedTeamFilter(mode);
              setPage(1);
            }}
            options={[
              { id: 'all', label: 'Team & Solo' },
              { id: 'team', label: 'In Team' },
              { id: 'solo', label: 'Solo Only' },
            ]}
          />
        )}
      </div>

      <form onSubmit={onSearchSubmit} className="flex flex-col md:flex-row gap-3">
        {/* Search bar */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by student name, roll number, email, or team name…"
            className="w-full min-h-[44px] pl-10 pr-4 py-2 text-xs bg-surface-sunken border border-edge rounded-xl focus:outline-none focus:border-brand"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Event Filter */}
          <select
            aria-label="Filter by event"
            value={selectedEventId}
            onChange={(e) => {
              setSelectedEventId(e.target.value);
              setPage(1);
            }}
            className="min-h-[44px] px-3 py-2 text-xs font-semibold bg-surface-sunken border border-edge rounded-xl text-ink focus:outline-none focus:border-brand cursor-pointer"
          >
            <option value="all">All Events</option>
            {activeView === 'teams' && (
              <option value="standalone">Standalone Project Teams (No Event)</option>
            )}
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name} ({ev.year})
              </option>
            ))}
          </select>

          {activeView === 'table' && (
            <>
              {/* Year Filter */}
              <select
                aria-label="Filter by year"
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value);
                  setPage(1);
                }}
                className="min-h-[44px] px-3 py-2 text-xs font-semibold bg-surface-sunken border border-edge rounded-xl text-ink focus:outline-none focus:border-brand cursor-pointer"
              >
                <option value="ALL">All Years</option>
                <option value="1">Year 1</option>
                <option value="2">Year 2</option>
                <option value="3">Year 3</option>
                <option value="4">Year 4</option>
              </select>

              {/* Section Filter */}
              <select
                aria-label="Filter by section"
                value={selectedSection}
                onChange={(e) => {
                  setSelectedSection(e.target.value);
                  setPage(1);
                }}
                className="min-h-[44px] px-3 py-2 text-xs font-semibold bg-surface-sunken border border-edge rounded-xl text-ink focus:outline-none focus:border-brand cursor-pointer"
              >
                <option value="ALL">All Sections</option>
                <option value="A">Section A</option>
                <option value="B">Section B</option>
                <option value="C">Section C</option>
                <option value="D">Section D</option>
              </select>
            </>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[44px] px-3.5 py-2 text-xs font-bold text-status-rejected hover:bg-status-bg-rejected rounded-xl transition-colors cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
