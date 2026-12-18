import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { eventsApi } from '../api';
import { eventsKeys } from './useEvents';
import {
  DEFAULT_TEAM_MAX,
  DEFAULT_TEAM_MIN,
  Event,
  EventRegistration,
  classifyEventState,
  isActiveRegistration,
} from '../types';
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

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const msg = (err as { response?: { data?: { message?: unknown } } }).response?.data?.message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return fallback;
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
  const [retryTeamId, setRetryTeamId] = useState<string | null>(null);

  const teamCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTeamCloseTimer = useCallback(() => {
    if (teamCloseTimerRef.current !== null) {
      clearTimeout(teamCloseTimerRef.current);
      teamCloseTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    clearTeamCloseTimer();
    setModalOpen(false);
    setAnswers({});
    setRegTeamMode('solo');
    setRegTeamId('');
    setRegNewTeamName('');
    setRegError(null);
    setTeamModalOpen(false);
    setTeamActionMode('existing');
    setAttachTeamId('');
    setTeamName('');
    setTeamError(null);
    setTeamSuccess(null);
    setRetryTeamId(null);
  }, [id, clearTeamCloseTimer]);

  useEffect(() => () => clearTeamCloseTimer(), [clearTeamCloseTimer]);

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

  const { eligibleTeams, undersizedTeamCount } = useMemo(() => {
    const ev = data?.event;
    const teams = data?.teams ?? [];
    if (!ev) return { eligibleTeams: [] as Team[], undersizedTeamCount: 0 };
    const isTeamEvt = Boolean(
      ev.teamEnabled || (ev.teamMax ?? ev.maxTeamSize ?? 1) > 1,
    );
    const minSize =
      ev.teamMin ?? ev.minTeamSize ?? (isTeamEvt ? DEFAULT_TEAM_MIN : 1);
    const maxSize =
      ev.teamMax ?? ev.maxTeamSize ?? (isTeamEvt ? DEFAULT_TEAM_MAX : 1);

    let undersized = 0;
    const eligible = teams.filter((t) => {
      if (t.status === 'REJECTED') return false;
      if (t.isLeader === false) return false;
      if (t.eventId && t.eventId !== ev.id) return false;
      const memberCount = t.members?.length ?? 0;
      if (t.id === retryTeamId && memberCount <= maxSize) return true;
      if (memberCount < minSize) {
        undersized += 1;
        return false;
      }
      return memberCount <= maxSize;
    });

    return { eligibleTeams: eligible, undersizedTeamCount: undersized };
  }, [data?.event, data?.teams, retryTeamId]);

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
    if (data?.event) {
      const state = classifyEventState(data.event);
      if (!state.isOpenForRegistration) {
        setRegError(state.reason || 'Registrations are closed for this event.');
        return;
      }
    }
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
    } catch (err: unknown) {
      setRegError(getApiErrorMessage(err, 'Failed to register. Please try again.'));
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
    } catch (err: unknown) {
      showToast(getApiErrorMessage(err, 'Failed to cancel registration.'), 'error');
    } finally {
      setCancelling(false);
    }
  };

  const openTeamModal = () => {
    clearTeamCloseTimer();
    setTeamError(null);
    setTeamSuccess(null);
    setTeamName('');
    setRetryTeamId(null);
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

  const closeTeamModal = useCallback(() => {
    if (creatingTeam) return;
    clearTeamCloseTimer();
    setTeamModalOpen(false);
    setRetryTeamId(null);
  }, [creatingTeam, clearTeamCloseTimer]);

  const handleTeamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !data?.registration) return;
    clearTeamCloseTimer();
    setCreatingTeam(true);
    setTeamError(null);

    try {
      if (teamActionMode === 'existing') {
        if (!attachTeamId) return;
        await eventsApi.attachTeamToRegistration(data.registration.id, attachTeamId);
        setRetryTeamId(null);
        setTeamSuccess('Team linked to your registration!');
      } else {
        if (!teamName.trim()) return;
        const created = await teamsApi.createTeam({ name: teamName.trim(), eventId: id });
        try {
          await eventsApi.attachTeamToRegistration(data.registration.id, created.id);
          setTeamSuccess('Team created and linked to your registration!');
        } catch (attachErr: unknown) {
          queryClient.setQueryData<EventDetailData>(eventsKeys.detail(id), (prev) => {
            if (!prev) return prev;
            const exists = prev.teams.some((t) => t.id === created.id);
            return exists ? prev : { ...prev, teams: [...prev.teams, created] };
          });
          setRetryTeamId(created.id);
          setTeamActionMode('existing');
          setAttachTeamId(created.id);
          setTeamName('');
          const detailMsg = getApiErrorMessage(attachErr, '');
          setTeamError(
            detailMsg
              ? `Team "${created.name}" was created, but linking failed (${detailMsg}). Click Link team to retry.`
              : `Team "${created.name}" was created, but linking failed. Click Link team to retry.`,
          );
          void queryClient.invalidateQueries({ queryKey: teamsKeys.all });
          return;
        }
      }

      teamCloseTimerRef.current = setTimeout(() => {
        teamCloseTimerRef.current = null;
        setTeamModalOpen(false);
        setTeamName('');
        setTeamSuccess(null);
        setRetryTeamId(null);
        invalidateEventCaches();
      }, 1000);
    } catch (err: unknown) {
      setTeamError(getApiErrorMessage(err, 'Failed to update team.'));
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
    } catch (err: unknown) {
      setTeamError(getApiErrorMessage(err, 'Failed to detach team.'));
    } finally {
      setCreatingTeam(false);
    }
  };

  return {
    event: data?.event ?? null,
    registration: data?.registration ?? null,
    eligibleTeams,
    undersizedTeamCount,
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
    setTeamModalOpen: (open: boolean) => {
      if (!open) {
        closeTeamModal();
      } else {
        setTeamModalOpen(true);
      }
    },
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
    closeTeamModal,
    handleCreateTeam: handleTeamSubmit,
    handleDetachTeam,
  };
}
