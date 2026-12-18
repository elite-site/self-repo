import React from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Users,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import {
  BentoCard,
  KineticHeading,
  MorphAccordion,
  MorphActionButton,
  type MorphAccordionItemData,
} from '@/shared/motion';
import { useEventDetail } from '../hooks/useEventDetail';
import {
  DEFAULT_TEAM_MAX,
  DEFAULT_TEAM_MIN,
  classifyEventState,
} from '../types';
import { RegistrationModal, EventTeamModal } from '../components';

export const EventDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const {
    event,
    registration,
    eligibleTeams,
    loading,
    error,
    modalOpen,
    setModalOpen,
    answers,
    setAnswers,
    regTeamMode,
    setRegTeamMode,
    regTeamId,
    setRegTeamId,
    regNewTeamName,
    setRegNewTeamName,
    submitting,
    regError,
    cancelling,
    teamModalOpen,
    teamActionMode,
    setTeamActionMode,
    attachTeamId,
    setAttachTeamId,
    teamName,
    setTeamName,
    creatingTeam,
    teamError,
    teamSuccess,
    handleRegister,
    handleCancelRegistration,
    openTeamModal,
    handleCreateTeam,
    handleDetachTeam,
    closeTeamModal,
    undersizedTeamCount,
  } = useEventDetail(id);

  if (loading) {
    return <SkeletonPage label="Loading event details" cards={1} rows={4} />;
  }

  if (error || !event) {
    return (
      <div className="surface max-w-xl mx-auto p-8 text-center space-y-4 rounded-2xl border border-edge">
        <AlertCircle className="w-12 h-12 text-status-rejected mx-auto" aria-hidden="true" />
        <h2 className="text-body-md font-bold text-ink font-heading">Event Not Found</h2>
        <p className="text-body-sm text-ink-muted">{error || 'This event does not exist.'}</p>
        <Link to="/events" className="btn btn-secondary inline-flex items-center gap-1.5 min-h-[44px]">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to events
        </Link>
      </div>
    );
  }

  const formatDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString() : 'TBA');
  const isTeamEvent = Boolean(
    event.teamEnabled || (event.teamMax ?? event.maxTeamSize ?? 1) > 1,
  );
  const maxTeam = event.teamMax ?? event.maxTeamSize ?? (isTeamEvent ? DEFAULT_TEAM_MAX : 1);
  const minTeam = event.teamMin ?? event.minTeamSize ?? (isTeamEvent ? DEFAULT_TEAM_MIN : 1);
  const eventState = classifyEventState(event);

  const faqItems: MorphAccordionItemData[] = [
    {
      id: 'eligibility',
      title: 'Eligibility & Participation Guidelines',
      subtitle: event.eligibility || 'Open to all enrolled IT department students',
      content: (
        <p className="leading-relaxed">
          {event.eligibility
            ? `Eligibility: ${event.eligibility}. Please ensure your institutional profile is active before the registration deadline.`
            : 'All enrolled students are eligible to participate. Registrations are confirmed immediately unless capacity is reached.'}
        </p>
      ),
    },
    {
      id: 'team-rules',
      title: isTeamEvent ? 'Team Formation & Squad Rules' : 'Individual Participation Format',
      subtitle: isTeamEvent
        ? `${minTeam} to ${maxTeam} members per squad`
        : 'Solo registration',
      content: (
        <p className="leading-relaxed">
          {isTeamEvent
            ? `Select an existing squad (including standalone project teams) or create a new team of ${minTeam}–${maxTeam} members.`
            : 'This is an individual event. Your registration links directly to your student profile and verified attendance record.'}
        </p>
      ),
    },
    {
      id: 'cancellation',
      title: 'Schedule & Cancellation Policy',
      subtitle: `Deadline: ${formatDate(event.deadline)}`,
      content: (
        <p className="leading-relaxed">
          You can cancel your registration anytime before the event closes from this page or from My Registrations.
        </p>
      ),
    },
  ];

  return (
    <div className="space-y-8 text-left max-w-6xl mx-auto pb-12" role="main">
      <div>
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 min-h-[44px] text-body-sm text-ink-secondary hover:text-ink font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to events
        </Link>
      </div>

      {/* 1. ASYMMETRIC EVENT SPOTLIGHT HEADER */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <BentoCard
            style={{ viewTransitionName: `event-card-${event.id}` }}
            className="space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-edge pb-6">
              <div className="space-y-2">
                <KineticHeading
                  as="h1"
                  indexLabel={event.type || 'EVENT'}
                  kicker={eventState.isOpenForRegistration ? event.status || 'Active' : eventState.badgeLabel}
                  className="text-xl sm:text-3xl font-bold text-ink"
                >
                  {event.title}
                </KineticHeading>
                <p className="text-body-sm text-ink-secondary">
                  {event.eligibility || 'Open to all students'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {registration ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="badge badge-approved inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Registered
                    </span>
                    <MorphActionButton
                      status={cancelling ? 'loading' : 'idle'}
                      variant="ghost"
                      onClick={handleCancelRegistration}
                      disabled={cancelling}
                      label="Cancel"
                      loadingLabel="Cancelling"
                      icon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                      className="text-status-rejected hover:bg-status-bg-rejected text-xs"
                    />
                  </div>
                ) : (
                  <MorphActionButton
                    status={submitting ? 'loading' : 'idle'}
                    onClick={() => setModalOpen(true)}
                    disabled={!eventState.isOpenForRegistration}
                    label={eventState.isOpenForRegistration ? 'Register now' : eventState.badgeLabel}
                    loadingLabel="Opening"
                    className="px-6"
                  />
                )}
              </div>
            </div>

            {!registration && !eventState.isOpenForRegistration && (
              <div
                className="flex items-start gap-2.5 rounded-xl border border-status-rejected/30 bg-status-bg-rejected px-4 py-3 text-body-sm text-status-rejected"
                role="status"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{eventState.reason || 'Registrations are closed for this event.'}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
              <div className="bg-surface-sunken p-4 rounded-xl border border-edge flex items-center gap-3">
                <Calendar className="w-5 h-5 text-brand shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-label-xs text-ink-muted">Event date</div>
                  <div className="font-mono text-body-sm font-bold text-ink">{formatDate(event.date)}</div>
                </div>
              </div>
              <div className="bg-surface-sunken p-4 rounded-xl border border-edge flex items-center gap-3">
                <Clock className="w-5 h-5 text-status-review shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-label-xs text-ink-muted">Deadline</div>
                  <div className="font-mono text-body-sm font-bold text-ink">{formatDate(event.deadline)}</div>
                </div>
              </div>
              <div className="bg-surface-sunken p-4 rounded-xl border border-edge flex items-center gap-3">
                <Users className="w-5 h-5 text-status-changes shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-label-xs text-ink-muted">Team size</div>
                  <div className="font-mono text-body-sm font-bold text-ink">
                    {isTeamEvent
                      ? `${minTeam}–${maxTeam} members`
                      : 'Individual'}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <h2 className="font-heading text-body-md font-bold text-ink">About this event</h2>
              <p className="text-body-sm text-ink-secondary leading-relaxed whitespace-pre-wrap max-w-[65ch]">
                {event.description || 'No detailed description provided for this event.'}
              </p>
            </div>
          </BentoCard>
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex flex-col justify-between h-full shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-3">
              <h2 className="font-heading text-headline-sm font-bold text-ink flex items-center gap-2">
                <Sparkles size={16} className="text-brand shrink-0" aria-hidden="true" />
                <span>Registration Status</span>
              </h2>
              <p className="text-body-xs text-ink-secondary leading-relaxed">
                {registration
                  ? `You are registered for this event. Status: ${registration.status}.`
                  : eventState.isOpenForRegistration
                    ? 'Registrations are currently open. Reserve your spot before the deadline.'
                    : eventState.reason || 'Registrations are currently closed for this event.'}
              </p>
              <div className="space-y-1.5 pt-1 text-label-xs font-mono text-ink-secondary">
                <div>Type: <span className="text-ink">{event.type || 'Event'}</span></div>
                <div>
                  Status:{' '}
                  <span className="text-ink">
                    {eventState.isOpenForRegistration ? event.status || 'Open' : eventState.badgeLabel}
                  </span>
                </div>
                {registration?.team && (
                  <div>
                    Team:{' '}
                    <Link
                      to={`/teams?teamId=${encodeURIComponent(registration.team.id)}`}
                      className="text-ink-brand font-bold hover:underline"
                    >
                      {registration.team.name}
                    </Link>
                  </div>
                )}
                {isTeamEvent && undersizedTeamCount > 0 && eligibleTeams.length === 0 && (
                  <p className="font-sans text-label-xs text-ink-muted pt-1">
                    Note: Existing teams need at least {minTeam} members to be attached here.
                  </p>
                )}
              </div>
            </div>

            {isTeamEvent && registration && (
              <div className="mt-4 pt-3 border-t border-brand/20">
                <button
                  type="button"
                  onClick={openTeamModal}
                  className="btn btn-primary text-xs w-full min-h-[44px] inline-flex items-center justify-center gap-1.5"
                >
                  <Plus size={14} aria-hidden="true" />
                  <span>{registration.team ? 'Change / Manage Team' : 'Attach / Create Team'}</span>
                </button>
              </div>
            )}
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. MORPH ACCORDION FAQ & RULES */}
      <section aria-label="Event guidelines and FAQ" className="space-y-3">
        <h2 className="font-heading text-headline-sm font-bold text-ink">
          Participation Guide & FAQ
        </h2>
        <MorphAccordion items={faqItems} defaultOpenIds={['eligibility']} />
      </section>

      <RegistrationModal
        isOpen={modalOpen}
        event={event}
        answers={answers}
        eligibleTeams={eligibleTeams}
        teamMode={regTeamMode}
        selectedTeamId={regTeamId}
        newTeamName={regNewTeamName}
        submitting={submitting}
        regError={regError}
        onAnswerChange={(qId, val) => setAnswers((prev) => ({ ...prev, [qId]: val }))}
        onTeamModeChange={setRegTeamMode}
        onSelectedTeamChange={setRegTeamId}
        onNewTeamNameChange={setRegNewTeamName}
        onClose={() => setModalOpen(false)}
        onSubmit={handleRegister}
      />

      <EventTeamModal
        isOpen={teamModalOpen}
        eventTitle={event.title}
        eligibleTeams={eligibleTeams}
        mode={teamActionMode}
        selectedTeamId={attachTeamId}
        currentTeamId={registration?.teamId}
        teamName={teamName}
        creatingTeam={creatingTeam}
        teamError={teamError}
        teamSuccess={teamSuccess}
        onModeChange={setTeamActionMode}
        onSelectedTeamChange={setAttachTeamId}
        onTeamNameChange={setTeamName}
        onDetachTeam={handleDetachTeam}
        onClose={closeTeamModal}
        onSubmit={handleCreateTeam}
      />
    </div>
  );
};

export default EventDetailPage;
