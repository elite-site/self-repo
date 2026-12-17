import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Users, AlertCircle } from 'lucide-react';
import { eventsApi } from '@/features/events/api/index';
import { ADMIN_EVENTS_QUERY_KEY } from '@/features/events/hooks/useEvents';
import { EventItem } from '@/features/events/types';
import { useTeams } from '../hooks/useTeams';
import { TeamsView } from '../components/TeamsView';
import { RegistrationFilters } from '../components/RegistrationFilters';
import { RemoveTeamMemberModal } from '../components/RemoveTeamMemberModal';

export const AdminTeamsPage: React.FC = () => {
  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const eventsQuery = useQuery<EventItem[]>({
    queryKey: ADMIN_EVENTS_QUERY_KEY,
    queryFn: async () => {
      const res = await eventsApi.getEvents();
      return res.events || [];
    },
  });

  const teamsHook = useTeams(
    selectedEventId,
    selectedStatus,
    searchQuery,
    'teams',
  );

  const hasActiveFilters =
    selectedEventId !== 'all' ||
    selectedStatus !== 'ALL' ||
    Boolean(searchQuery.trim());

  const handleResetFilters = () => {
    setSelectedEventId('all');
    setSelectedStatus('ALL');
    setSearchQuery('');
  };

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-brand" aria-hidden="true" />
            <h1 className="text-xl font-bold text-ink">Project &amp; Event Teams</h1>
          </div>
          <p className="text-xs text-ink-muted mt-1">
            Manage standalone project squads and event-linked teams, rosters, and linked projects.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void teamsHook.fetchTeams()}
          className="btn btn-secondary inline-flex items-center gap-1.5 text-xs self-start sm:self-center cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {teamsHook.teamsError && (
        <div className="p-3 bg-status-bg-rejected border border-edge-strong rounded-xl text-xs text-status-rejected flex items-center gap-2" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{teamsHook.teamsError}</span>
        </div>
      )}

      <RegistrationFilters
        activeView="teams"
        events={eventsQuery.data ?? []}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedEventId={selectedEventId}
        setSelectedEventId={setSelectedEventId}
        selectedStatus={selectedStatus}
        setSelectedStatus={setSelectedStatus}
        selectedYear="ALL"
        setSelectedYear={() => {}}
        selectedSection="ALL"
        setSelectedSection={() => {}}
        selectedTeamFilter="all"
        setSelectedTeamFilter={() => {}}
        setPage={() => {}}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
        onSearchSubmit={(e) => {
          e.preventDefault();
          void teamsHook.fetchTeams();
        }}
      />

      <TeamsView
        teams={teamsHook.teams}
        teamsLoading={teamsHook.teamsLoading}
        deletingTeamId={teamsHook.deletingTeamId}
        onUpdateTeamStatus={teamsHook.handleUpdateTeamStatus}
        onSetMemberToRemove={teamsHook.setMemberToRemove}
        onDeleteTeam={teamsHook.handleDeleteTeam}
      />

      {teamsHook.memberToRemove && (
        <RemoveTeamMemberModal
          memberToRemove={teamsHook.memberToRemove}
          removeReason={teamsHook.removeReason}
          removingMember={teamsHook.removingMember}
          onClose={() => teamsHook.setMemberToRemove(null)}
          onRemoveReasonChange={teamsHook.setRemoveReason}
          onConfirmRemove={teamsHook.handleConfirmRemoveMember}
        />
      )}
    </div>
  );
};

export default AdminTeamsPage;
