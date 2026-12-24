import { useState, useCallback, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { githubApi } from '../api/index';
import { GithubOverview, GithubLog, isGithubSyncInProgress } from '../types';
import type { MorphActionStatus } from '@/shared/motion';

export const ADMIN_GITHUB_QUERY_KEY = ['admin', 'github'] as const;

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const record = err as { response?: { data?: { message?: string } }; message?: string };
    if (record.response?.data?.message) return record.response.data.message;
    if (record.message) return record.message;
  }
  return fallback;
}

export const useGithub = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const [logFilter, setLogFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('');
  const [sectionFilter, setSectionFilter] = useState<string>('');
  const [syncStatusFilter, setSyncStatusFilter] = useState<string>('');
  const [languageFilter, setLanguageFilter] = useState<string>('');
  const [resyncingId, setResyncingId] = useState<string | null>(null);
  const [batchStatus, setBatchStatus] = useState<MorphActionStatus>('idle');
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const pollCountRef = useRef(0);

  const query = useQuery<{ overview: GithubOverview; logs: GithubLog[] }>({
    queryKey: [
      ...ADMIN_GITHUB_QUERY_KEY,
      search,
      yearFilter,
      sectionFilter,
      syncStatusFilter,
      languageFilter,
      logFilter,
      isSuperAdmin,
    ],
    queryFn: async () => {
      const [overviewData, logsData] = await Promise.all([
        githubApi.getGithubOverview({
          search: search || undefined,
          year: yearFilter ? parseInt(yearFilter, 10) : undefined,
          section: sectionFilter || undefined,
          syncStatus: syncStatusFilter || undefined,
          language: languageFilter || undefined,
          limit: 50,
        }),
        isSuperAdmin
          ? githubApi.getGithubLogs(logFilter === 'errors' ? { filter: 'errors' } : {})
          : Promise.resolve([]),
      ]);
      return {
        overview: overviewData || { total: 0, accounts: [] },
        logs: logsData || [],
      };
    },
    placeholderData: (previous) => previous,
    refetchInterval: (q) => {
      const accounts = q.state.data?.overview?.accounts ?? [];
      if (!accounts.some(isGithubSyncInProgress)) {
        pollCountRef.current = 0;
        return false;
      }
      pollCountRef.current += 1;
      if (pollCountRef.current > 24) return false;
      if (pollCountRef.current <= 6) return 3000;
      if (pollCountRef.current <= 14) return 5000;
      return 10000;
    },
  });

  useEffect(() => {
    if (query.isError) {
      setMessage({
        text: extractErrorMessage(query.error, 'Failed to load GitHub management data'),
        type: 'error',
      });
    }
  }, [query.isError, query.error]);

  const fetchData = useCallback(async () => {
    await query.refetch();
  }, [query]);

  const handleResync = async (studentId: string, studentName: string) => {
    setResyncingId(studentId);
    setMessage(null);
    try {
      const res = await githubApi.resyncStudentGithub(studentId);
      setMessage({
        text: `Sync queued for ${studentName}: ${res?.status || 'Success'}`,
        type: 'success',
      });
      void queryClient.invalidateQueries({ queryKey: ADMIN_GITHUB_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'student', studentId] });
    } catch (err: unknown) {
      const msg = extractErrorMessage(err, 'Sync failed');
      setMessage({ text: `Failed to sync ${studentName}: ${msg}`, type: 'error' });
    } finally {
      setResyncingId(null);
    }
  };

  const handleBatchSync = async () => {
    const accounts = query.data?.overview?.accounts ?? [];
    const attentionAccounts = accounts.filter(
      (a) => a.syncStatus === 'FAILED' || (a.syncStatus === 'IDLE' && !a.lastSyncedAt),
    );
    const targets = (attentionAccounts.length > 0 ? attentionAccounts : accounts).slice(0, 8);

    if (targets.length === 0) {
      await fetchData();
      return;
    }

    setBatchStatus('loading');
    setMessage(null);
    try {
      const results = await Promise.allSettled(
        targets.map((acc) => githubApi.resyncStudentGithub(acc.studentId)),
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;

      if (succeeded > 0) {
        setBatchStatus('success');
        setMessage({
          text:
            failed > 0
              ? `Batch sync queued for ${succeeded} accounts (${failed} failed).`
              : `Batch sync queued for ${succeeded} GitHub account${succeeded === 1 ? '' : 's'}.`,
          type: failed > 0 ? 'error' : 'success',
        });
        void queryClient.invalidateQueries({ queryKey: ADMIN_GITHUB_QUERY_KEY });
        void queryClient.invalidateQueries({ queryKey: ['admin', 'student'] });
      } else {
        setBatchStatus('error');
        setMessage({ text: 'Batch sync failed for all queued accounts.', type: 'error' });
      }
    } catch (err: unknown) {
      setBatchStatus('error');
      setMessage({ text: extractErrorMessage(err, 'Batch sync failed'), type: 'error' });
    } finally {
      setTimeout(() => setBatchStatus('idle'), 2200);
    }
  };

  return {
    loading: query.isPending,
    overview: query.data?.overview ?? { total: 0, accounts: [] },
    logs: query.data?.logs ?? [],
    logFilter,
    setLogFilter,
    search,
    setSearch,
    yearFilter,
    setYearFilter,
    sectionFilter,
    setSectionFilter,
    syncStatusFilter,
    setSyncStatusFilter,
    languageFilter,
    setLanguageFilter,
    resyncingId,
    batchStatus,
    message,
    setMessage,
    fetchData,
    handleResync,
    handleBatchSync,
  };
};
