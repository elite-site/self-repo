import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { invalidateApiCache } from '@/shared/api';
import { ONBOARDING_QUERY_KEY } from '@/shared/lib/queryClient';
import { codechefApi } from '../api';
import type { CodeChefStatus, CodeChefDetails } from '../types';

export const CODECHEF_QUERY_KEY = ['codechef', 'status'];
export const CODECHEF_DETAILS_KEY = ['codechef', 'details'];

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
  const [actionError, setActionError] = useState<string | null>(null);

  const statusQuery = useQuery<CodeChefStatus>({
    queryKey: CODECHEF_QUERY_KEY,
    queryFn: () => codechefApi.getStatus(),
    staleTime: 60 * 1000,
    refetchInterval: (query) => {
      const s = query.state.data;
      return s?.connected && !s.lastSyncedAt && s.status !== 'ERROR' ? 2500 : false;
    },
  });

  const isConnected = Boolean(statusQuery.data?.connected);
  const initialSyncPending = Boolean(
    isConnected && !statusQuery.data?.lastSyncedAt && statusQuery.data?.status !== 'ERROR',
  );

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
      queryClient.setQueryData(CODECHEF_QUERY_KEY, data);
      void queryClient.invalidateQueries({ queryKey: CODECHEF_DETAILS_KEY });
      syncRelatedCaches();
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || err.message || 'Failed to link CodeChef handle');
    },
  });

  const syncMutation = useMutation({
    mutationFn: () => codechefApi.sync(),
    onSuccess: (data) => {
      setActionError(null);
      queryClient.setQueryData(CODECHEF_QUERY_KEY, data);
      void queryClient.invalidateQueries({ queryKey: CODECHEF_DETAILS_KEY });
      syncRelatedCaches();
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || err.message || 'Sync failed');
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
      queryClient.setQueryData(CODECHEF_QUERY_KEY, DISCONNECTED_CODECHEF_STATUS);
      queryClient.removeQueries({ queryKey: CODECHEF_DETAILS_KEY });
      syncRelatedCaches();
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || err.message || 'Failed to unlink account');
    },
  });

  const cooldownText = useMemo(() => {
    const cd = statusQuery.data?.syncCooldown;
    if (!cd || cd.canSync || !cd.nextSyncAllowedAt) return null;
    const diffMs = new Date(cd.nextSyncAllowedAt).getTime() - Date.now();
    if (diffMs <= 0) return null;
    const mins = Math.ceil(diffMs / 60000);
    return `Available in ${mins}m`;
  }, [statusQuery.data?.syncCooldown]);

  return {
    status: statusQuery.data,
    details: detailsQuery.data,
    loading: statusQuery.isLoading,
    detailsLoading: detailsQuery.isLoading,
    initialSyncPending,
    error: statusQuery.error ? ((statusQuery.error as any).message || 'Failed to load CodeChef') : null,
    actionError,
    setActionError,
    cooldownText,
    canSync: Boolean(statusQuery.data?.syncCooldown?.canSync),
    connect: (handle: string) => connectMutation.mutate(handle),
    connecting: connectMutation.isPending,
    sync: () => syncMutation.mutate(),
    syncing: syncMutation.isPending,
    setVisibility: (show: boolean) => visibilityMutation.mutate(show),
    updatingVisibility: visibilityMutation.isPending,
    disconnect: () => disconnectMutation.mutate(),
    disconnecting: disconnectMutation.isPending,
    refetch: () => {
      statusQuery.refetch();
      if (isConnected) detailsQuery.refetch();
    },
  };
}
