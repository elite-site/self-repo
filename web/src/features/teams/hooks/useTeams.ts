import { useState, useCallback, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { teamsApi } from '../api';
import {
  DEFAULT_TEAM_MAX,
  Team,
  TeamInvitation,
} from '../types';
import { client } from '@/shared/api/client';
import type { Event } from '@/features/events/types';
import { useToast } from '@/shared/ui/Toast';
import { useConfirm } from '@/shared/ui/ConfirmDialog';

export const teamsKeys = {
  all: ['teams'] as const,
  overview: () => [...teamsKeys.all, 'overview'] as const,
};

interface TeamsQueryData {
  teams: Team[];
  invitations: TeamInvitation[];
  events: Event[];
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const msg = (err as { response?: { data?: { message?: unknown } } }).response?.data?.message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return fallback;
}

export function useTeams() {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [removingTeamId, setRemovingTeamId] = useState<string | null>(null);
  const [removingMemberKey, setRemovingMemberKey] = useState<string | null>(null);
  const [respondingInviteId, setRespondingInviteId] = useState<string | null>(null);
  const [respondingAction, setRespondingAction] = useState<'accept' | 'decline' | null>(null);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [teamNotice, setTeamNotice] = useState<string | null>(null);

  const removingMemberRef = useRef<string | null>(null);
  const respondingInviteRef = useRef<string | null>(null);
  const inviteCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearInviteCloseTimer = useCallback(() => {
    if (inviteCloseTimerRef.current !== null) {
      clearTimeout(inviteCloseTimerRef.current);
      inviteCloseTimerRef.current = null;
    }
  }, []);

  // Create modal state (standalone by default, event optional)
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [teamDescription, setTeamDescription] = useState('');
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Invite modal state
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [inviteRollNo, setInviteRollNo] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState(false);

  useEffect(() => {
    if (!inviteModalOpen) {
      clearInviteCloseTimer();
    }
  }, [inviteModalOpen, clearInviteCloseTimer]);

  useEffect(() => () => clearInviteCloseTimer(), [clearInviteCloseTimer]);

  const { data, isPending, isError, refetch } = useQuery<TeamsQueryData>({
    queryKey: teamsKeys.overview(),
    queryFn: async () => {
      const [tData, iData, eRes] = await Promise.all([
        teamsApi.getMyTeams(),
        teamsApi.getTeamInvitations().catch(() => []),
        client.get<Event[]>('/student/events').then((r) => r.data).catch(() => []),
      ]);
      const eventsList = (Array.isArray(eRes) ? eRes : []).filter(
        (ev: Event) => ev.teamEnabled !== false
      );
      return {
        teams: Array.isArray(tData) ? tData : [],
        invitations: Array.isArray(iData) ? iData : [],
        events: eventsList,
      };
    },
    staleTime: 60_000,
  });

  const teams = data?.teams ?? [];
  const invitations = data?.invitations ?? [];
  const events = data?.events ?? [];

  const loadTeamsData = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const handleRemoveTeam = async (team: Team) => {
    const name = team?.name || 'this team';
    const confirmed = await confirm({
      title: `Remove ${name}?`,
      description:
        'All members and pending invitations will be removed. Linked projects and registrations will keep existing without this team.',
      confirmLabel: 'Remove team',
      tone: 'danger',
    });
    if (!confirmed) return;
    setRemovingTeamId(team.id);
    setTeamError(null);
    try {
      const res = await teamsApi.removeTeam(team.id);
      queryClient.setQueryData<TeamsQueryData>(teamsKeys.overview(), (prev) =>
        prev ? { ...prev, teams: prev.teams.filter((t) => t.id !== team.id) } : prev,
      );
      setTeamNotice(res?.message || `Team "${name}" has been removed.`);
      void queryClient.invalidateQueries({ queryKey: teamsKeys.overview() });
      void queryClient.invalidateQueries({ queryKey: ['portfolio'] });
    } catch (err: unknown) {
      setTeamError(getApiErrorMessage(err, 'Could not remove the team. Please try again.'));
    } finally {
      setRemovingTeamId(null);
    }
  };

  const handleLeaveTeam = async (team: Team) => {
    const confirmed = await confirm({
      title: `Leave ${team.name}?`,
      description: 'You will be removed from this squad and any event registration linked to it.',
      confirmLabel: 'Leave team',
      tone: 'danger',
    });
    if (!confirmed) return;
    setRemovingTeamId(team.id);
    setTeamError(null);
    try {
      const res = await teamsApi.leaveTeam(team.id);
      showToast(res?.message || `You left ${team.name}.`);
      void queryClient.invalidateQueries({ queryKey: teamsKeys.overview() });
    } catch (err: unknown) {
      setTeamError(getApiErrorMessage(err, 'Failed to leave team.'));
    } finally {
      setRemovingTeamId(null);
    }
  };

  const handleRemoveMember = async (teamId: string, studentId: string, memberName: string) => {
    const memberKey = `${teamId}:${studentId}`;
    if (removingMemberRef.current === memberKey) return;

    const confirmed = await confirm({
      title: `Remove ${memberName}?`,
      description: 'They will be removed from the team roster.',
      confirmLabel: 'Remove member',
      tone: 'danger',
    });
    if (!confirmed) return;

    removingMemberRef.current = memberKey;
    setRemovingMemberKey(memberKey);
    setTeamError(null);
    try {
      const res = await teamsApi.removeMember(teamId, studentId);
      showToast(res?.message || `${memberName} removed from team.`);
      void queryClient.invalidateQueries({ queryKey: teamsKeys.overview() });
    } catch (err: unknown) {
      setTeamError(getApiErrorMessage(err, 'Failed to remove member.'));
    } finally {
      removingMemberRef.current = null;
      setRemovingMemberKey(null);
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    setCreating(true);
    setCreateError(null);

    try {
      await teamsApi.createTeam({
        name: teamName.trim(),
        description: teamDescription.trim() || null,
        ...(selectedEventId ? { eventId: selectedEventId } : {}),
      });
      setCreateModalOpen(false);
      setTeamName('');
      setTeamDescription('');
      setSelectedEventId('');
      showToast('Team created.');
      void queryClient.invalidateQueries({ queryKey: teamsKeys.overview() });
    } catch (err: unknown) {
      setCreateError(getApiErrorMessage(err, 'Failed to create team.'));
    } finally {
      setCreating(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedRollNo = inviteRollNo.trim().toUpperCase();
    if (!selectedTeamId || !normalizedRollNo) {
      setInviteError('Please enter a valid student roll number.');
      return;
    }

    const targetTeam = teams.find((t) => t.id === selectedTeamId);
    if (targetTeam) {
      const members = targetTeam.members ?? [];
      const pendingInvites = targetTeam.invitations ?? [];
      const alreadyMember = members.some(
        (m) => (m.student?.rollNo || m.rollNo || '').trim().toUpperCase() === normalizedRollNo,
      );
      if (alreadyMember) {
        setInviteError(`${normalizedRollNo} is already a member of this team.`);
        return;
      }

      const alreadyInvited = pendingInvites.some(
        (inv) => (inv.student?.rollNo || '').trim().toUpperCase() === normalizedRollNo,
      );
      if (alreadyInvited) {
        setInviteError(`An invitation is already pending for ${normalizedRollNo}.`);
        return;
      }

      const maxMembers =
        targetTeam.maxMembers ?? targetTeam.event?.teamMax ?? DEFAULT_TEAM_MAX;
      if (members.length >= maxMembers) {
        setInviteError(`This team has reached its maximum size of ${maxMembers} members.`);
        return;
      }
      if (members.length + pendingInvites.length >= maxMembers) {
        setInviteError(
          `Team capacity reached (${members.length} members and ${pendingInvites.length} pending invites, max ${maxMembers}).`,
        );
        return;
      }
    }

    clearInviteCloseTimer();
    setInviting(true);
    setInviteError(null);

    try {
      await teamsApi.inviteToTeam(selectedTeamId, normalizedRollNo);
      setInviteSuccess(true);
      void queryClient.invalidateQueries({ queryKey: teamsKeys.overview() });
      inviteCloseTimerRef.current = setTimeout(() => {
        inviteCloseTimerRef.current = null;
        setInviteModalOpen(false);
        setInviteRollNo('');
        setInviteSuccess(false);
      }, 1200);
    } catch (err: unknown) {
      setInviteError(getApiErrorMessage(err, 'Student not found or already invited.'));
    } finally {
      setInviting(false);
    }
  };

  const handleAcceptInvite = async (id: string) => {
    if (respondingInviteRef.current === id) return;
    respondingInviteRef.current = id;
    setRespondingInviteId(id);
    setRespondingAction('accept');
    try {
      await teamsApi.acceptInvitation(id);
      showToast('Invitation accepted.');
      void queryClient.invalidateQueries({ queryKey: teamsKeys.overview() });
    } catch (err: unknown) {
      showToast(getApiErrorMessage(err, 'Failed to accept invitation.'), 'error');
    } finally {
      respondingInviteRef.current = null;
      setRespondingInviteId(null);
      setRespondingAction(null);
    }
  };

  const handleDeclineInvite = async (id: string) => {
    if (respondingInviteRef.current === id) return;
    respondingInviteRef.current = id;
    setRespondingInviteId(id);
    setRespondingAction('decline');
    try {
      await teamsApi.declineInvitation(id);
      showToast('Invitation declined.');
      void queryClient.invalidateQueries({ queryKey: teamsKeys.overview() });
    } catch {
      showToast('Failed to decline invitation.', 'error');
    } finally {
      respondingInviteRef.current = null;
      setRespondingInviteId(null);
      setRespondingAction(null);
    }
  };

  const openCreateModal = () => {
    setTeamName('');
    setTeamDescription('');
    setSelectedEventId('');
    setCreateError(null);
    setCreateModalOpen(true);
  };

  const openInviteModal = (teamId: string) => {
    clearInviteCloseTimer();
    setSelectedTeamId(teamId);
    setInviteRollNo('');
    setInviteError(null);
    setInviteSuccess(false);
    setInviteModalOpen(true);
  };

  return {
    teams,
    invitations,
    events,
    loading: isPending && !data,
    error: isError && !data ? 'Could not load teams information.' : null,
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
  };
}
