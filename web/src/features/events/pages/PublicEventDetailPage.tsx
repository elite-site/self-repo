import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Calendar, Clock, Users, ArrowLeft, ShieldCheck, AlertCircle } from 'lucide-react';
import { eventsApi } from '../api';
import { PublicEventDetail } from '../types';
import { StudentSession } from '@/shared/types';
import { Navbar } from '@/shared/layout/Navbar';
import { FooterReveal } from '@/shared/layout/FooterReveal';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { AsymGrid, AsymFeatured, AsymSide } from '@/shared/layout/AsymLayout';
import { authApi } from '@/features/auth/api';

interface PublicEventDetailPageProps {
  session?: StudentSession | null;
  onLogout?: () => void;
}

export const PublicEventDetailPage: React.FC<PublicEventDetailPageProps> = ({ session, onLogout }) => {
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<PublicEventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let mounted = true;
    setLoading(true);
    setError(null);

    eventsApi
      .getPublicEvent(id)
      .then((data) => {
        if (mounted) setEvent(data ?? null);
      })
      .catch((err) => {
        if (mounted) {
          setError(err?.response?.status === 404 ? 'Event not found.' : 'Failed to load event details.');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [id]);

  const formatDate = (val?: string | null) => (val ? new Date(val).toLocaleDateString() : 'TBA');

  return (
    <div className="flex min-h-[100dvh] flex-col bg-surface-canvas text-ink">
      <Navbar session={session ?? null} onLogout={onLogout ?? (() => {})} />

      <main className="flex-1 py-10 sm:py-14">
        <div className="mx-auto max-w-canvas px-6 sm:px-10">
          <Link
            to="/events"
            className="mb-6 inline-flex min-h-[44px] items-center gap-1.5 text-body-sm font-semibold text-ink-secondary transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to all events</span>
          </Link>

          {loading ? (
            <SkeletonPage label="Loading event details" cards={1} rows={4} />
          ) : error || !event ? (
            <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-edge bg-surface p-8 text-center">
              <AlertCircle className="mx-auto h-12 w-12 text-status-rejected" aria-hidden="true" />
              <h1 className="font-display text-2xl font-bold text-ink">{error || 'Event not found'}</h1>
              <Link to="/events" className="btn btn-primary min-h-[44px]">
                Browse events
              </Link>
            </div>
          ) : (
            <article className="space-y-8" data-reveal>
              <AsymGrid>
                <AsymFeatured cols="8" className="space-y-6 rounded-2xl border border-edge bg-surface p-6 sm:p-8">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge badge-brand text-xs">{event.type || 'EVENT'}</span>
                      {event.eligibility && (
                        <span className="badge badge-draft text-xs">{event.eligibility}</span>
                      )}
                    </div>
                    <h1 className="font-display text-3xl font-extrabold leading-[1.1] tracking-[-0.025em] text-ink sm:text-4xl">
                      {event.title}
                    </h1>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="flex items-center gap-3 rounded-xl border border-edge bg-surface-sunken p-4">
                      <Calendar className="h-5 w-5 shrink-0 text-ink-brand" aria-hidden="true" />
                      <div>
                        <div className="text-label-xs text-ink-muted">Event date</div>
                        <div className="font-mono text-sm font-bold tabular-nums text-ink">
                          {formatDate(event.date)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 rounded-xl border border-edge bg-surface-sunken p-4">
                      <Clock className="h-5 w-5 shrink-0 text-status-review" aria-hidden="true" />
                      <div>
                        <div className="text-label-xs text-ink-muted">Registration deadline</div>
                        <div className="font-mono text-sm font-bold tabular-nums text-ink">
                          {formatDate(event.deadline)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 rounded-xl border border-edge bg-surface-sunken p-4">
                      <Users className="h-5 w-5 shrink-0 text-status-changes" aria-hidden="true" />
                      <div>
                        <div className="text-label-xs text-ink-muted">Format</div>
                        <div className="font-mono text-sm font-bold tabular-nums text-ink">
                          {event.maxTeamSize && event.maxTeamSize > 1 ? `Team (max ${event.maxTeamSize})` : 'Individual'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {event.description && (
                    <div className="space-y-3 border-t border-edge pt-5">
                      <h2 className="font-display text-xl font-bold text-ink">Event Overview</h2>
                      <p className="max-w-[65ch] whitespace-pre-wrap text-body-md leading-relaxed text-ink-secondary">
                        {event.description}
                      </p>
                    </div>
                  )}
                </AsymFeatured>

                <AsymSide cols="4">
                  <div className="flex h-full flex-col justify-between rounded-2xl border border-edge bg-surface p-6">
                    <div className="space-y-4">
                      <h2 className="font-display text-lg font-bold text-ink">
                        Registration
                      </h2>
                      <p className="text-body-xs leading-relaxed text-ink-secondary">
                        Registration is open exclusively to SASI students. Sign in to submit your entry or invite teammates to your squad.
                      </p>
                      <div className="space-y-2.5 border-t border-edge pt-4 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-ink-muted">Eligibility</span>
                          <span className="font-semibold text-ink">
                            {event.eligibility || 'Open to All'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-ink-muted">Team max</span>
                          <span className="font-mono tabular-nums font-semibold text-ink">
                            {event.maxTeamSize || 1} {(event.maxTeamSize || 1) === 1 ? 'member' : 'members'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 border-t border-edge pt-5">
                      <a
                        href={authApi.getOAuthAuthorizeUrl()}
                        className="btn btn-primary w-full min-h-[44px] rounded-xl"
                      >
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        <span>Sign in to register</span>
                      </a>
                    </div>
                  </div>
                </AsymSide>
              </AsymGrid>
            </article>
          )}
        </div>
      </main>

      <FooterReveal />
    </div>
  );
};

export default PublicEventDetailPage;
