import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { invalidateApiCache } from '@/shared/api';
import { ONBOARDING_QUERY_KEY } from '@/shared/lib/queryClient';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { codechefApi } from '../api';
import type { CodeChefStatus, CodeChefDetails } from '../types';

export const CODECHEF_QUERY_KEY = ['codechef', 'status'];
export const CODECHEF_DETAILS_KEY = ['codechef', 'details'];

const MAX_SYNC_POLLS = 24;

function extractCodeChefError(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const resp = (err as { response?: { data?: { message?: string } } }).response;
    if (resp?.data?.message) return resp.data.message;
    if (err instanceof Error && err.message) return err.message;
  }
  return fallback;
}

const DISCONNECTED_CODECHEF_STATUS: CodeChefStatus = {
  connected: false,
  status: 'NOT_CONNECTED',
  handle: null,
  displayName: null,
  avatarUrl: null,
  verified: false,
  verifiedAt: null,
  verifyCode: null,
  verifyCodeExpiresAt: null,
  country: null,
  institution: null,
  showPublic: false,
  currentRating: null,
  maxRating: null,
  stars: null,
  globalRank: null,
  totalSolved: null,
  totalContests: null,
  lastSyncedAt: null,
  lastError: null,
  syncCooldown: {
    canSync: false,
    nextSyncAllowedAt: null,
    cooldownMinutes: 15,
    manualSyncCountToday: 0,
    dailyCap: 10,
  },
};

export function useCodeChef() {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [actionError, setActionError] = useState<string | null>(null);
  const syncPollCountRef = useRef(0);
  const [syncTimedOut, setSyncTimedOut] = useState(false);

  const statusQuery = useQuery<CodeChefStatus>({
    queryKey: CODECHEF_QUERY_KEY,
    queryFn: () => codechefApi.getStatus(),
    staleTime: 60 * 1000,
    refetchInterval: (query) => {
      if (syncTimedOut || syncPollCountRef.current >= MAX_SYNC_POLLS) return false;
      const s = query.state.data;
      if (!s?.connected || s.lastSyncedAt || s.status === 'ERROR') return false;
      const count = syncPollCountRef.current;
      if (count < 6) return 2500;
      if (count < 14) return 5000;
      return 10000;
    },
  });

  const isConnected = Boolean(statusQuery.data?.connected);
  const initialSyncPending = Boolean(
    isConnected && !statusQuery.data?.lastSyncedAt && statusQuery.data?.status !== 'ERROR',
  );

  useEffect(() => {
    if (!initialSyncPending) {
      syncPollCountRef.current = 0;
      setSyncTimedOut(false);
      return;
    }
    if (statusQuery.dataUpdatedAt > 0) {
      syncPollCountRef.current += 1;
      if (syncPollCountRef.current >= MAX_SYNC_POLLS) {
        setSyncTimedOut(true);
      }
    }
  }, [initialSyncPending, statusQuery.dataUpdatedAt]);

  const detailsQuery = useQuery<CodeChefDetails>({
    queryKey: CODECHEF_DETAILS_KEY,
    queryFn: () => codechefApi.getDetails(),
    enabled: isConnected,
    staleTime: 2 * 60 * 1000,
  });

  const syncRelatedCaches = useCallback(() => {
    invalidateApiCache();
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['profile'] });
    void queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEY });
  }, [queryClient]);

  // Refresh rich details, dashboard, profile, and onboarding as soon as initial/background sync lands.
  const prevSyncedAtRef = useRef<string | null | undefined>(statusQuery.data?.lastSyncedAt);
  useEffect(() => {
    const currentSyncedAt = statusQuery.data?.lastSyncedAt ?? null;
    const prev = prevSyncedAtRef.current;
    prevSyncedAtRef.current = currentSyncedAt;

    if (currentSyncedAt && currentSyncedAt !== prev) {
      void queryClient.invalidateQueries({ queryKey: CODECHEF_DETAILS_KEY });
      syncRelatedCaches();
    }
  }, [statusQuery.data?.lastSyncedAt, queryClient, syncRelatedCaches]);

  const connectMutation = useMutation({
    mutationFn: (handle: string) => codechefApi.connect({ handle }),
    onSuccess: (data) => {
      setActionError(null);
      syncPollCountRef.current = 0;
      setSyncTimedOut(false);
      queryClient.setQueryData(CODECHEF_QUERY_KEY, data);
      void queryClient.invalidateQueries({ queryKey: CODECHEF_DETAILS_KEY });
      syncRelatedCaches();
    },
    onError: (err: unknown) => {
      setActionError(extractCodeChefError(err, 'Failed to link CodeChef handle'));
    },
  });

  const syncMutation = useMutation({
    mutationFn: () => codechefApi.sync(),
    onSuccess: (data) => {
      setActionError(null);
      syncPollCountRef.current = 0;
      setSyncTimedOut(false);
      queryClient.setQueryData(CODECHEF_QUERY_KEY, data);
      void queryClient.invalidateQueries({ queryKey: CODECHEF_DETAILS_KEY });
      syncRelatedCaches();
    },
    onError: (err: unknown) => {
      setActionError(extractCodeChefError(err, 'Sync failed'));
    },
  });

  const visibilityMutation = useMutation({
    mutationFn: (showPublic: boolean) => codechefApi.setVisibility(showPublic),
    onSuccess: (data) => {
      queryClient.setQueryData<CodeChefStatus>(CODECHEF_QUERY_KEY, (old) =>
        old ? { ...old, showPublic: data.showPublic } : old,
      );
      syncRelatedCaches();
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: () => codechefApi.disconnect(),
    onSuccess: () => {
      setActionError(null);
      prevSyncedAtRef.current = null;
      syncPollCountRef.current = 0;
      setSyncTimedOut(false);
      queryClient.setQueryData(CODECHEF_QUERY_KEY, DISCONNECTED_CODECHEF_STATUS);
      queryClient.removeQueries({ queryKey: CODECHEF_DETAILS_KEY });
      syncRelatedCaches();
    },
    onError: (err: unknown) => {
      setActionError(extractCodeChefError(err, 'Failed to unlink account'));
    },
  });

  const nextSyncAllowedAt = statusQuery.data?.syncCooldown?.nextSyncAllowedAt ?? null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!nextSyncAllowedAt) return;
    const expiresAt = new Date(nextSyncAllowedAt).getTime();
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return;
    setNow(Date.now());
    const interval = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= expiresAt) {
        clearInterval(interval);
      }
    }, 15_000);
    return () => clearInterval(interval);
  }, [nextSyncAllowedAt]);

  const cooldownRemainingMs = nextSyncAllowedAt
    ? new Date(nextSyncAllowedAt).getTime() - now
    : 0;
  const isCooldownActive = Boolean(nextSyncAllowedAt && cooldownRemainingMs > 0);

  const cooldownText = useMemo(() => {
    const cd = statusQuery.data?.syncCooldown;
    if (!cd || cd.canSync || !isCooldownActive) return null;
    const mins = Math.ceil(cooldownRemainingMs / 60000);
    return `Available in ${mins}m`;
  }, [statusQuery.data?.syncCooldown, isCooldownActive, cooldownRemainingMs]);

  const canSync = Boolean(
    statusQuery.data?.syncCooldown?.canSync ||
      (statusQuery.data?.syncCooldown &&
        statusQuery.data.syncCooldown.nextSyncAllowedAt &&
        cooldownRemainingMs <= 0),
  );

  const handleDisconnect = useCallback(async () => {
    const confirmed = await confirm({
      title: 'Disconnect CodeChef Account?',
      description:
        'This will unlink your CodeChef handle and remove synced ratings and contest history from your profile.',
      confirmLabel: 'Disconnect',
      tone: 'danger',
    });
    if (!confirmed) return;
    disconnectMutation.mutate();
  }, [confirm, disconnectMutation]);

  return {
    status: statusQuery.data,
    details: detailsQuery.data,
    loading: statusQuery.isLoading,
    detailsLoading: detailsQuery.isLoading,
    initialSyncPending,
    syncTimedOut,
    error: statusQuery.error ? extractCodeChefError(statusQuery.error, 'Failed to load CodeChef') : null,
    actionError,
    setActionError,
    cooldownText,
    canSync,
    connect: (handle: string) => connectMutation.mutate(handle),
    connecting: connectMutation.isPending,
    sync: () => syncMutation.mutate(),
    syncing: syncMutation.isPending,
    setVisibility: (show: boolean) => visibilityMutation.mutate(show),
    updatingVisibility: visibilityMutation.isPending,
    disconnect: () => {
      void handleDisconnect();
    },
    disconnecting: disconnectMutation.isPending,
    refetch: () => {
      syncPollCountRef.current = 0;
      setSyncTimedOut(false);
      statusQuery.refetch();
      if (isConnected) detailsQuery.refetch();
    },
  };
}
