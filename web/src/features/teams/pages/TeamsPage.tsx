import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGroup } from 'framer-motion';
import { Users, Plus, Check, AlertCircle, Sparkles } from 'lucide-react';
import { ErrorState } from '@/shared/ui/ErrorState';
import { SkeletonListPage } from '@/shared/ui/Skeleton';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import {
  CountUpNumber,
  KineticHeading,
  MorphActionButton,
  MorphFilterBar,
  ViewModeMorph,
  type MorphFilterItem,
  type ViewMode,
} from '@/shared/motion';
import { useTeams } from '../hooks/useTeams';
import { Team } from '../types';
import { TeamCard, TeamInvitationsList, CreateTeamModal, InviteMemberModal } from '../components';

type TeamFilter = 'all' | 'standalone' | 'event' | 'leading' | 'member';

const isStandaloneTeam = (t: Team) => t.isStandalone ?? (!t.eventId && !t.event);

export const TeamsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const highlightedTeamId = searchParams.get('teamId');
  const [roleFilter, setRoleFilter] = useState<TeamFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const {
    teams,
    invitations,
    events,
    loading,
    error,
    removingTeamId,
    removingMemberKey,
    respondingInviteId,
    respondingAction,
    teamError,
    teamNotice,
    createModalOpen,
    setCreateModalOpen,
    teamName,
    setTeamName,
    teamDescription,
    setTeamDescription,
    selectedEventId,
    setSelectedEventId,
    creating,
    createError,
    inviteModalOpen,
    setInviteModalOpen,
    inviteRollNo,
    setInviteRollNo,
    inviting,
    inviteError,
    inviteSuccess,
    loadTeamsData,
    handleRemoveTeam,
    handleLeaveTeam,
    handleRemoveMember,
    handleCreateTeam,
    handleInvite,
    handleAcceptInvite,
    handleDeclineInvite,
    openCreateModal,
    openInviteModal,
  } = useTeams();

  const filteredTeams = useMemo(() => {
    if (roleFilter === 'standalone') return teams.filter((t) => isStandaloneTeam(t));
    if (roleFilter === 'event') return teams.filter((t) => !isStandaloneTeam(t));
    if (roleFilter === 'leading') return teams.filter((t) => Boolean(t.isLeader));
    if (roleFilter === 'member') return teams.filter((t) => !t.isLeader);
    return teams;
  }, [teams, roleFilter]);

  useEffect(() => {
    if (!highlightedTeamId || loading) return;
    if (!teams.some((t) => t.id === highlightedTeamId)) return;
    const el = document.getElementById(`team-${highlightedTeamId}`);
    el?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }, [highlightedTeamId, loading, teams]);

  if (loading) {
    return <SkeletonListPage label="Loading teams and invitations" rows={4} />;
  }

  const standaloneCount = teams.filter((t) => isStandaloneTeam(t)).length;
  const eventTeamCount = teams.length - standaloneCount;

  const filterItems: MorphFilterItem<TeamFilter>[] = [
    { value: 'all', label: 'All Teams', count: teams.length },
    { value: 'standalone', label: 'Project Teams', count: standaloneCount },
    { value: 'event', label: 'Event Teams', count: eventTeamCount },
    { value: 'leading', label: 'Leading', count: teams.filter((t) => Boolean(t.isLeader)).length },
    { value: 'member', label: 'Member', count: teams.filter((t) => !t.isLeader).length },
  ];

  return (
    <div className="space-y-8 text-left max-w-6xl mx-auto pb-12">
      {/* 1. ASYMMETRICAL TEAM HEADER */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <KineticHeading
                  as="h1"
                  indexLabel="11"
                  kicker="Collaborative Teams"
                  className="text-2xl sm:text-4xl font-bold text-ink"
                >
                  Project &amp; Event Teams
                </KineticHeading>
                <p className="text-body-sm text-ink-muted">
                  Build project squads (2–6 members) independently, link them to portfolio projects, and reuse them for department events.
                </p>
              </div>

              {teams.length > 0 && (
                <MorphActionButton
                  status="idle"
                  onClick={openCreateModal}
                  label="Create team"
                  icon={<Plus className="w-4 h-4" aria-hidden="true" />}
                  className="shrink-0"
                />
              )}
            </div>

            {teams.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <MorphFilterBar
                  items={filterItems}
                  value={roleFilter}
                  onChange={setRoleFilter}
                  ariaLabel="Filter teams"
                />
                <ViewModeMorph
                  value={viewMode}
                  onChange={setViewMode}
                  modes={['grid', 'list']}
                  ariaLabel="Teams view layout"
                />
              </div>
            )}

            <TeamInvitationsList
              invitations={invitations}
              respondingInviteId={respondingInviteId}
              respondingAction={respondingAction}
              onAccept={handleAcceptInvite}
              onDecline={handleDeclineInvite}
            />
          </div>
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex flex-col justify-between h-full shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-headline-sm font-bold text-ink flex items-center gap-2">
                  <Sparkles size={16} className="text-brand shrink-0" aria-hidden="true" />
                  <span>Teamwork Spotlight</span>
                </h2>
                <span className="badge badge-brand text-label-xs tabular-nums">
                  <CountUpNumber value={teams.length} duration={0.45} suffix=" Teams" />
                </span>
              </div>
              <p className="text-body-xs text-ink-secondary leading-relaxed">
                Form squads without waiting for an event. Link projects directly to your team and attach your squad during event registration.
              </p>
              <div className="space-y-1.5 pt-1 text-label-xs font-mono text-ink-secondary tabular-nums">
                <div>Active Teams: <CountUpNumber value={teams.length} duration={0.45} className="font-bold text-ink" /></div>
                <div>Pending Invites: <CountUpNumber value={invitations.length} duration={0.45} className="text-ink" /></div>
              </div>
            </div>

            {teams.length === 0 && (
              <div className="mt-4 pt-3 border-t border-brand/20">
                <MorphActionButton
                  status="idle"
                  onClick={openCreateModal}
                  label="Start a New Team"
                  icon={<Plus size={14} aria-hidden="true" />}
                  className="text-xs w-full"
                />
              </div>
            )}
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {error && teams.length > 0 && (
        <ErrorState bare message={error} onRetry={loadTeamsData} />
      )}

      {teamNotice && (
        <div className="p-4 bg-status-bg-approved border border-edge-strong rounded-2xl text-status-approved text-body-sm flex items-center gap-2" role="status">
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{teamNotice}</span>
        </div>
      )}

      {teamError && (
        <div className="p-4 bg-status-bg-rejected border border-edge-strong rounded-2xl text-status-rejected text-body-sm flex items-center gap-2" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{teamError}</span>
        </div>
      )}

      {/* 2. MORPHING TEAM CARDS */}
      <div>
        {error && teams.length === 0 ? (
          <ErrorState
            title="Unable to load teams"
            message={error}
            onRetry={loadTeamsData}
          />
        ) : teams.length === 0 ? (
          <div className="surface text-center py-20 px-4 rounded-2xl border border-edge" role="status">
            <Users className="w-12 h-12 text-ink-muted mx-auto mb-3" aria-hidden="true" />
            <h3 className="text-body-md font-bold text-ink font-heading">No teams formed yet</h3>
            <p className="text-body-sm text-ink-muted mt-1 max-w-sm mx-auto mb-4">
              Create a standalone project team or join a classmate's squad to collaborate on projects and hackathons.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="btn btn-primary inline-flex items-center gap-1.5 min-h-[44px] px-5"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Create team</span>
            </button>
          </div>
        ) : filteredTeams.length === 0 ? (
          <div className="surface text-center py-12 px-4 rounded-2xl border border-edge" role="status">
            <p className="text-body-sm text-ink-muted">No teams in this filter.</p>
          </div>
        ) : (
          <LayoutGroup>
            {viewMode === 'list' ? (
              <div className="space-y-4 max-w-4xl" role="list" aria-label="Teams list">
                {filteredTeams.map((t) => (
                  <TeamCard
                    key={t.id}
                    team={t}
                    removing={removingTeamId === t.id}
                    removingMemberKey={removingMemberKey}
                    highlighted={highlightedTeamId === t.id}
                    onInvite={openInviteModal}
                    onRemove={handleRemoveTeam}
                    onLeave={handleLeaveTeam}
                    onRemoveMember={handleRemoveMember}
                    layoutMode="list"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" role="list" aria-label="Teams grid">
                {filteredTeams.map((t) => (
                  <TeamCard
                    key={t.id}
                    team={t}
                    removing={removingTeamId === t.id}
                    removingMemberKey={removingMemberKey}
                    highlighted={highlightedTeamId === t.id}
                    onInvite={openInviteModal}
                    onRemove={handleRemoveTeam}
                    onLeave={handleLeaveTeam}
                    onRemoveMember={handleRemoveMember}
                    layoutMode="grid"
                  />
                ))}
              </div>
            )}
          </LayoutGroup>
        )}
      </div>

      <CreateTeamModal
        isOpen={createModalOpen}
        events={events}
        selectedEventId={selectedEventId}
        teamName={teamName}
        teamDescription={teamDescription}
        creating={creating}
        createError={createError}
        onEventChange={setSelectedEventId}
        onTeamNameChange={setTeamName}
        onTeamDescriptionChange={setTeamDescription}
        onClose={() => setCreateModalOpen(false)}
        onSubmit={handleCreateTeam}
      />

      <InviteMemberModal
        isOpen={inviteModalOpen}
        inviteRollNo={inviteRollNo}
        inviting={inviting}
        inviteError={inviteError}
        inviteSuccess={inviteSuccess}
        onRollNoChange={setInviteRollNo}
        onClose={() => setInviteModalOpen(false)}
        onSubmit={handleInvite}
      />
    </div>
  );
};

export default TeamsPage;
