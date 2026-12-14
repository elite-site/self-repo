import React, { useEffect, useMemo, useState } from 'react';
import { Search, CalendarX2, Calendar, ShieldCheck } from 'lucide-react';
import { eventsApi } from '../api';
import { Event } from '../types';
import { StudentSession } from '@/shared/types';
import { Navbar } from '@/shared/layout/Navbar';
import { FooterReveal } from '@/shared/layout/FooterReveal';
import { EmptyState } from '@/shared/ui/EmptyState';
import { ErrorState } from '@/shared/ui/ErrorState';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { AsymGrid, AsymFeatured, AsymSide } from '@/shared/layout/AsymLayout';
import { EventCard } from '../components';

interface PublicEventsPageProps {
  session?: StudentSession | null;
  onLogout?: () => void;
}

export const PublicEventsPage: React.FC<PublicEventsPageProps> = ({ session, onLogout }) => {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const loadEvents = () => {
    setLoading(true);
    setError(null);
    eventsApi
      .getPublicEvents()
      .then((data) => {
        if (Array.isArray(data)) setEvents(data);
      })
      .catch(() => setError('We could not load department events right now.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return events;
    const q = search.trim().toLowerCase();
    return events.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        (e.description && e.description.toLowerCase().includes(q)) ||
        (e.type && e.type.toLowerCase().includes(q))
    );
  }, [events, search]);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-surface-canvas text-ink">
      <Navbar session={session ?? null} onLogout={onLogout ?? (() => {})} />

      <main className="flex-1 py-10 sm:py-14">
        <div className="mx-auto max-w-canvas px-6 sm:px-10">
          <header className="mb-10" data-reveal>
            <AsymGrid>
              <AsymFeatured cols="8" className="flex flex-col justify-between">
                <div>
                  <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-ink sm:text-5xl">
                    Department Events
                  </h1>
                  <p className="mt-3 max-w-2xl text-body-lg text-ink-secondary">
                    Hackathons, technical symposiums, coding competitions, and guest lectures hosted by SASI IT.
                  </p>
                </div>

                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
                  <p className="shrink-0 font-mono text-xs tabular-nums text-ink-muted">
                    {filtered.length} {filtered.length === 1 ? 'event' : 'events'} listed
                  </p>
                </div>
              </AsymFeatured>

              <AsymSide cols="4">
                <div className="flex h-full flex-col justify-between rounded-2xl border border-edge bg-surface p-6">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 font-display text-base font-bold text-ink">
                      <Calendar size={17} className="text-ink-brand" aria-hidden="true" />
                      <span>Participation Guide</span>
                    </div>
                    <p className="text-body-xs leading-relaxed text-ink-secondary">
                      All schedules and venue details are public. To register as an individual or team, sign in with your verified SASI student account.
                    </p>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-edge pt-4 font-mono text-xs text-ink-secondary">
                    <span className="inline-flex items-center gap-1.5 text-ink-brand">
                      <ShieldCheck size={14} aria-hidden="true" />
                      <span>SASI Students</span>
                    </span>
                    <span className="badge badge-brand">Active Season</span>
                  </div>
                </div>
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
                description={search ? 'Try clearing your search query.' : 'There are no department events scheduled at this moment.'}
              />
            ) : (
              <div
                className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
                role="list"
                aria-label="Department events"
              >
                {filtered.map((e) => (
                  <div key={e.id} className="card-lift rounded-2xl">
                    <EventCard event={e} />
                  </div>
                ))}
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
