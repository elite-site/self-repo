import { useState, useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { eventsApi } from '../api';
import { eventsKeys } from './useEvents';
import { Event, EventRegistration, isActiveRegistration } from '../types';
import { useToast } from '@/shared/ui/Toast';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { celebrate } from '@/shared/lib/celebrate';
import { flyToTarget } from '@/shared/lib/flyToTarget';
import { teamsApi } from '@/features/teams/api';
import { Team } from '@/features/teams/types';
import { teamsKeys } from '@/features/teams/hooks/useTeams';

interface EventDetailData {
  event: Event;
  registration: EventRegistration | null;
  teams: Team[];
}

export type RegistrationTeamMode = 'solo' | 'existing' | 'new';

export function useEventDetail(id?: string) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [regTeamMode, setRegTeamMode] = useState<RegistrationTeamMode>('solo');
  const [regTeamId, setRegTeamId] = useState('');
  const [regNewTeamName, setRegNewTeamName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [teamActionMode, setTeamActionMode] = useState<'existing' | 'new'>('existing');
  const [attachTeamId, setAttachTeamId] = useState('');
  const [teamName, setTeamName] = useState('');
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [teamSuccess, setTeamSuccess] = useState<string | null>(null);

  const { data, isPending, isError, refetch } = useQuery<EventDetailData>({
    queryKey: eventsKeys.detail(id ?? ''),
    enabled: Boolean(id),
    queryFn: async () => {
      const eventId = id ?? '';
      const [evData, regList, myTeams] = await Promise.all([
        eventsApi.getEvent(eventId).catch(() => eventsApi.getPublicEvent(eventId)),
        eventsApi.getRegistrations().catch(() => []),
        teamsApi.getMyTeams().catch(() => []),
      ]);
      const found = Array.isArray(regList)
        ? regList.find(
            (r: EventRegistration) => r.eventId === eventId && isActiveRegistration(r.status),
          ) ?? null
        : null;
      return {
        event: evData,
        registration: found,
        teams: Array.isArray(myTeams) ? myTeams : [],
      };
    },
    staleTime: 60_000,
  });

  const eligibleTeams = useMemo(() => {
    const ev = data?.event;
    const teams = data?.teams ?? [];
    if (!ev) return [];
    const maxSize = ev.teamMax ?? ev.maxTeamSize ?? 4;
    return teams.filter((t) => {
      if (t.status === 'REJECTED') return false;
      if (t.eventId && t.eventId !== ev.id) return false;
      const memberCount = t.members?.length ?? 1;
      return memberCount <= maxSize;
    });
  }, [data?.event, data?.teams]);

  const loadEventAndReg = useCallback(async (_isInitial = true) => {
    await refetch();
  }, [refetch]);

  const invalidateEventCaches = () => {
    if (id) {
      void queryClient.invalidateQueries({ queryKey: eventsKeys.detail(id) });
    }
    void queryClient.invalidateQueries({ queryKey: eventsKeys.list() });
    void queryClient.invalidateQueries({ queryKey: eventsKeys.registrations() });
    void queryClient.invalidateQueries({ queryKey: teamsKeys.all });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    const triggerEl =
      (e.target as HTMLElement)?.querySelector('button[type="submit"]') ||
      (document.activeElement as HTMLElement | null);
    const fromRect = triggerEl?.getBoundingClientRect?.();
    setSubmitting(true);
    setRegError(null);

    try {
      const payload: Record<string, unknown> = { answers };
      if (regTeamMode === 'existing' && regTeamId) {
        payload.teamId = regTeamId;
      } else if (regTeamMode === 'new' && regNewTeamName.trim()) {
        payload.newTeamName = regNewTeamName.trim();
      }

      const res = await eventsApi.registerForEvent(id, payload);
      queryClient.setQueryData<EventDetailData>(eventsKeys.detail(id), (prev) =>
        prev ? { ...prev, registration: res } : prev,
      );
      setModalOpen(false);
      setRegTeamMode('solo');
      setRegTeamId('');
      setRegNewTeamName('');
      showToast('Successfully registered for the event!');
      if (fromRect) {
        void flyToTarget(fromRect);
      }
      void celebrate('success');
      invalidateEventCaches();
    } catch (err: any) {
      setRegError(err.response?.data?.message || 'Failed to register. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRegistration = async () => {
    const registration = data?.registration;
    if (!registration) return;
    const confirmed = await confirm({
      title: 'Cancel registration?',
      description: 'You will forfeit your spot for this event. You can re-register while spots remain.',
      confirmLabel: 'Cancel registration',
      tone: 'danger',
    });
    if (!confirmed) return;

    setCancelling(true);
    try {
      await eventsApi.cancelRegistration(registration.id);
      if (id) {
        queryClient.setQueryData<EventDetailData>(eventsKeys.detail(id), (prev) =>
          prev ? { ...prev, registration: null } : prev,
        );
      }
      showToast('Registration cancelled.');
      invalidateEventCaches();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to cancel registration.', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const openTeamModal = () => {
    setTeamError(null);
    setTeamSuccess(null);
    setTeamName('');
    const currentTeamId = data?.registration?.teamId || '';
    if (eligibleTeams.length > 0) {
      setTeamActionMode('existing');
      setAttachTeamId(currentTeamId || eligibleTeams[0].id);
    } else {
      setTeamActionMode('new');
      setAttachTeamId('');
    }
    setTeamModalOpen(true);
  };

  const handleTeamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !data?.registration) return;
    setCreatingTeam(true);
    setTeamError(null);

    try {
      if (teamActionMode === 'existing') {
        if (!attachTeamId) return;
        await eventsApi.attachTeamToRegistration(data.registration.id, attachTeamId);
        setTeamSuccess('Team linked to your registration!');
      } else {
        if (!teamName.trim()) return;
        const created = await teamsApi.createTeam({ name: teamName.trim(), eventId: id });
        await eventsApi.attachTeamToRegistration(data.registration.id, created.id);
        setTeamSuccess('Team created and linked to your registration!');
      }

      setTimeout(() => {
        setTeamModalOpen(false);
        setTeamName('');
        setTeamSuccess(null);
        invalidateEventCaches();
      }, 1000);
    } catch (err: any) {
      setTeamError(err.response?.data?.message || 'Failed to update team.');
    } finally {
      setCreatingTeam(false);
    }
  };

  const handleDetachTeam = async () => {
    if (!data?.registration) return;
    setCreatingTeam(true);
    setTeamError(null);
    try {
      await eventsApi.attachTeamToRegistration(data.registration.id, null);
      showToast('Team detached from registration.');
      setTeamModalOpen(false);
      invalidateEventCaches();
    } catch (err: any) {
      setTeamError(err.response?.data?.message || 'Failed to detach team.');
    } finally {
      setCreatingTeam(false);
    }
  };

  return {
    event: data?.event ?? null,
    registration: data?.registration ?? null,
    eligibleTeams,
    loading: Boolean(id) && isPending && !data,
    error: isError && !data ? 'Event not found or failed to load details.' : null,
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
    setTeamModalOpen,
    teamActionMode,
    setTeamActionMode,
    attachTeamId,
    setAttachTeamId,
    teamName,
    setTeamName,
    creatingTeam,
    teamError,
    teamSuccess,
    loadEventAndReg,
    handleRegister,
    handleCancelRegistration,
    openTeamModal,
    handleCreateTeam: handleTeamSubmit,
    handleDetachTeam,
  };
}
