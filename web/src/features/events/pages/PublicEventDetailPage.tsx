import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Calendar, Clock, Users, ArrowLeft, ShieldCheck, AlertCircle, Timer } from 'lucide-react';
import { eventsApi } from '../api';
import {
  DEFAULT_TEAM_MAX,
  DEFAULT_TEAM_MIN,
  PublicEventDetail,
  classifyEventState,
} from '../types';
import { StudentSession } from '@/shared/types';
import { Navbar } from '@/shared/layout/Navbar';
import { FooterReveal } from '@/shared/layout/FooterReveal';
import { usePublicShell } from '@/shared/layout/PublicShellContext';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { AsymGrid, AsymFeatured, AsymSide } from '@/shared/layout/AsymLayout';
import { cn } from '@/shared/lib/cn';
import {
  BentoCard,
  CountUpNumber,
  KineticHeading,
  MorphAccordion,
  MorphActionButton,
  type MorphAccordionItemData,
} from '@/shared/motion';
import { authApi } from '@/features/auth/api';

interface PublicEventDetailPageProps {
  session?: StudentSession | null;
  onLogout?: () => void;
}

function getDaysUntil(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr).getTime();
  if (Number.isNaN(target)) return null;
  const diffDays = Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 ? diffDays : null;
}

export const PublicEventDetailPage: React.FC<PublicEventDetailPageProps> = ({
  session,
  onLogout,
}) => {
  const { hasShell } = usePublicShell();
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<PublicEventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ssoStatus, setSsoStatus] = useState<'idle' | 'loading'>('idle');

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
      .catch((err: unknown) => {
        if (mounted) {
          const status =
            typeof err === 'object' && err !== null
              ? (err as { response?: { status?: number } }).response?.status
              : undefined;
          setError(status === 404 ? 'Event not found.' : 'Failed to load event details.');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [id]);

  useEffect(() => {
    if (event?.title) {
      document.title = `${event.title} — ELITE Portal`;
    }
  }, [event?.title]);

  const formatDate = (val?: string | null) => (val ? new Date(val).toLocaleDateString() : 'TBA');
  const daysUntil = getDaysUntil(event?.date);
  const isTeamEvent = Boolean(
    event?.teamEnabled || (event?.teamMax ?? event?.maxTeamSize ?? 1) > 1,
  );
  const teamMax =
    event?.teamMax ?? event?.maxTeamSize ?? (isTeamEvent ? DEFAULT_TEAM_MAX : 1);
  const teamMin =
    event?.teamMin ?? event?.minTeamSize ?? (isTeamEvent ? DEFAULT_TEAM_MIN : 1);
  const eventState = event ? classifyEventState(event) : null;

  const scheduleAndFaqItems = useMemo<MorphAccordionItemData[]>(() => {
    if (!event) return [];
    return [
      {
        id: 'schedule',
        title: 'Schedule & Key Milestones',
        subtitle: 'Registration cutoff and event date',
        badge: <span className="badge badge-brand text-label-xs">Timeline</span>,
        content: (
          <div className="space-y-2">
            <p>
              <strong>Registration closes:</strong> {formatDate(event.deadline)}
            </p>
            <p>
              <strong>Event date:</strong> {formatDate(event.date)}
            </p>
            <p className="text-ink-muted">
              Registered SASI IT participants receive confirmation and squad updates directly in
              their ELITE Portal notifications.
            </p>
          </div>
        ),
      },
      {
        id: 'eligibility',
        title: 'Eligibility & Team Rules',
        subtitle: teamMax > 1 ? `Squad format (${teamMin}–${teamMax} members)` : 'Individual entry',
        content: (
          <div className="space-y-2">
            <p>
              <strong>Eligibility:</strong> {event.eligibility || 'Open to SASI IT students'}
            </p>
            <p>
              <strong>Format:</strong>{' '}
              {teamMax > 1
                ? `Teams of ${teamMin} to ${teamMax} members. Create a team inside the portal and share your squad invite code.`
                : 'Individual participation. Sign in with your institutional Google Workspace account to reserve a seat.'}
            </p>
          </div>
        ),
      },
      {
        id: 'faq',
        title: 'How do I register and manage my entry?',
        subtitle: 'SASI student account required',
        content: (
          <p>
            Click <strong>Sign in to register</strong> to authenticate with your{' '}
            <code className="font-mono text-xs text-ink">@sasi.ac.in</code> account. Once signed
            in, you can submit your registration fields, form or join a team, and track your
            status in <em>My Registrations</em>.
          </p>
        ),
      },
    ];
  }, [event, teamMax, teamMin]);

  const handleRegisterSignIn = () => {
    setSsoStatus('loading');
    const returnToPath = id ? `/events/${encodeURIComponent(id)}` : undefined;
    window.location.href = authApi.getOAuthAuthorizeUrl(returnToPath);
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
            <BentoCard className="mx-auto max-w-md space-y-4 p-8 text-center">
              <AlertCircle className="mx-auto h-12 w-12 text-status-rejected" aria-hidden="true" />
              <h1 className="font-display text-2xl font-bold text-ink">
                {error || 'Event not found'}
              </h1>
              <Link to="/events" className="btn btn-primary min-h-[44px]">
                Browse events
              </Link>
            </BentoCard>
          ) : (
            <article className="space-y-8" data-reveal>
              <AsymGrid>
                <AsymFeatured cols="8">
                  <BentoCard className="space-y-6 p-6 sm:p-8">
                    <div
                      style={{ viewTransitionName: `event-cover-${event.id}` }}
                      className="flex flex-wrap items-center justify-between gap-3 border-b border-edge pb-4"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="badge badge-brand text-xs">{event.type || 'EVENT'}</span>
                        {event.eligibility && (
                          <span className="badge badge-draft text-xs">{event.eligibility}</span>
                        )}
                      </div>

                      {daysUntil !== null && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 font-mono text-xs font-semibold text-brand-soft-text">
                          <Timer size={13} aria-hidden="true" />
                          <span>
                            <CountUpNumber value={daysUntil} />{' '}
                            {daysUntil === 1 ? 'day' : 'days'} left
                          </span>
                        </span>
                      )}
                    </div>

                    <KineticHeading
                      as="h1"
                      kicker="SASI IT · EVENT BRIEF"
                      className="text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-4xl"
                    >
                      <span style={{ viewTransitionName: `event-title-${event.id}` }}>
                        {event.title}
                      </span>
                    </KineticHeading>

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
                          <div className="text-label-xs text-ink-muted">Team capacity</div>
                          <div className="font-mono text-sm font-bold tabular-nums text-ink">
                            {teamMax > 1 ? (
                              <>
                                Max <CountUpNumber value={teamMax} />
                              </>
                            ) : (
                              'Individual'
                            )}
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
                  </BentoCard>

                  {/* MorphAccordion Schedule & FAQ */}
                  <section aria-label="Schedule and frequently asked questions" className="space-y-4">
                    <h2 className="font-display text-xl font-bold tracking-tight text-ink">
                      Schedule &amp; FAQ
                    </h2>
                    <MorphAccordion
                      items={scheduleAndFaqItems}
                      allowMultiple
                      defaultOpenIds={['schedule']}
                    />
                  </section>
                </AsymFeatured>

                <AsymSide cols="4">
                  <BentoCard className="sticky top-24 flex flex-col justify-between p-6">
                    <div className="space-y-4">
                      <h2 className="font-display text-lg font-bold text-ink">Registration</h2>
                      <p className="text-body-xs leading-relaxed text-ink-secondary">
                        {eventState && !eventState.isOpenForRegistration
                          ? eventState.reason || 'Registrations are currently closed for this event.'
                          : 'Registration is open exclusively to SASI students. Sign in to submit your entry or invite teammates to your squad.'}
                      </p>
                      <div className="space-y-2.5 border-t border-edge pt-4 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-ink-muted">Status</span>
                          <span className="font-semibold text-ink">
                            {eventState?.badgeLabel ?? 'Open'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-ink-muted">Eligibility</span>
                          <span className="font-semibold text-ink">
                            {event.eligibility || 'Open to All'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-ink-muted">Team max</span>
                          <span className="font-mono font-semibold tabular-nums text-ink">
                            <CountUpNumber value={teamMax} />{' '}
                            {teamMax === 1 ? 'member' : 'members'}
                          </span>
                        </div>
                        {daysUntil !== null && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-ink-muted">Countdown</span>
                            <span className="font-mono font-semibold tabular-nums text-ink-brand">
                              <CountUpNumber value={daysUntil} />d remaining
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-6 border-t border-edge pt-5">
                      <MorphActionButton
                        variant="primary"
                        status={ssoStatus}
                        disabled={Boolean(eventState && !eventState.isOpenForRegistration)}
                        label={
                          eventState && !eventState.isOpenForRegistration
                            ? eventState.badgeLabel
                            : 'Sign in to register'
                        }
                        loadingLabel="Connecting"
                        compactOnLoading={false}
                        icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
                        onClick={handleRegisterSignIn}
                        className="w-full rounded-xl"
                      />
                    </div>
                  </BentoCard>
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
