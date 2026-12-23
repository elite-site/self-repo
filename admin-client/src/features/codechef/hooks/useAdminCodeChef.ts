import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api/client';
import { adminCodeChefApi } from '../api';
import type { AdminCodeChefFilters } from '../types';
import type { MorphActionStatus } from '@/shared/motion';

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const record = err as { response?: { data?: { message?: string } }; message?: string };
    if (record.response?.data?.message) return record.response.data.message;
    if (record.message) return record.message;
  }
  return fallback;
}

export function useAdminCodeChef() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<AdminCodeChefFilters>({ page: 1, limit: 20 });
  const [leaderboardYear, setLeaderboardYear] = useState<number | undefined>(undefined);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [batchStatus, setBatchStatus] = useState<MorphActionStatus>('idle');
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const studentsQuery = useQuery({
    queryKey: ['admin', 'codechef', 'students', filters],
    queryFn: () => adminCodeChefApi.getStudents(filters),
    staleTime: 30 * 1000,
  });

  const statsQuery = useQuery({
    queryKey: ['admin', 'codechef', 'stats'],
    queryFn: () => adminCodeChefApi.getStats(),
    staleTime: 60 * 1000,
  });

  const leaderboardQuery = useQuery({
    queryKey: ['admin', 'codechef', 'leaderboard', leaderboardYear],
    queryFn: () => adminCodeChefApi.getLeaderboard({ year: leaderboardYear, limit: 10 }),
    staleTime: 60 * 1000,
  });

  const studentDetailsQuery = useQuery({
    queryKey: ['admin', 'codechef', 'student', selectedStudentId],
    queryFn: () => adminCodeChefApi.getStudentDetails(selectedStudentId!),
    enabled: Boolean(selectedStudentId),
  });

  const resyncMutation = useMutation({
    mutationFn: (studentId: string) => adminCodeChefApi.resyncStudent(studentId),
    onSuccess: () => {
      setMessage({ text: 'Sync initiated successfully', type: 'success' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'codechef'] });
    },
    onError: (err: unknown) => {
      setMessage({ text: extractErrorMessage(err, 'Failed to resync student'), type: 'error' });
    },
  });

  const verifyMutation = useMutation({
    mutationFn: (studentId: string) => adminCodeChefApi.verifyStudent(studentId),
    onSuccess: () => {
      setMessage({ text: 'Student verified successfully', type: 'success' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'codechef'] });
    },
    onError: (err: unknown) => {
      setMessage({ text: extractErrorMessage(err, 'Failed to verify student'), type: 'error' });
    },
  });

  const unlinkMutation = useMutation({
    mutationFn: (studentId: string) => adminCodeChefApi.unlinkStudent(studentId),
    onSuccess: () => {
      setMessage({ text: 'Account unlinked', type: 'success' });
      setSelectedStudentId(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'codechef'] });
    },
    onError: (err: unknown) => {
      setMessage({ text: extractErrorMessage(err, 'Failed to unlink student'), type: 'error' });
    },
  });

  const handleBatchSync = useCallback(async () => {
    const list = studentsQuery.data?.students ?? [];
    const connected = list.filter((s) => Boolean(s.handle));
    const staleOrErrored = connected.filter(
      (s) => s.status === 'STALE' || s.status === 'ERROR',
    );
    const targets = (staleOrErrored.length > 0 ? staleOrErrored : connected).slice(0, 8);

    if (targets.length === 0) {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'codechef'] });
      return;
    }

    setBatchStatus('loading');
    setMessage(null);
    try {
      const results = await Promise.allSettled(
        targets.map((s) => adminCodeChefApi.resyncStudent(s.studentId || s.id)),
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;

      if (succeeded > 0) {
        setBatchStatus('success');
        setMessage({
          text:
            failed > 0
              ? `Batch sync queued for ${succeeded} CodeChef handles (${failed} failed).`
              : `Batch sync queued for ${succeeded} CodeChef handle${succeeded === 1 ? '' : 's'}.`,
          type: failed > 0 ? 'error' : 'success',
        });
        await queryClient.invalidateQueries({ queryKey: ['admin', 'codechef'] });
      } else {
        setBatchStatus('error');
        setMessage({ text: 'Batch sync failed for all queued handles.', type: 'error' });
      }
    } catch (err: unknown) {
      setBatchStatus('error');
      setMessage({ text: extractErrorMessage(err, 'Batch sync failed'), type: 'error' });
    } finally {
      setTimeout(() => setBatchStatus('idle'), 2200);
    }
  }, [studentsQuery.data, queryClient]);

  const handleExportCsv = useCallback(async () => {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.year) params.set('year', String(filters.year));
    if (filters.section) params.set('section', filters.section);
    if (filters.minRating) params.set('minRating', String(filters.minRating));
    if (filters.stars) params.set('stars', String(filters.stars));
    if (filters.status) params.set('status', filters.status);
    if (filters.connected !== undefined) params.set('connected', String(filters.connected));
    try {
      const response = await apiClient.get(`/admin/api/codechef/export?${params.toString()}`, {
        responseType: 'blob',
      });
      const blob = response.data instanceof Blob ? response.data : new Blob([response.data], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'codechef_students.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setMessage({ text: extractErrorMessage(err, 'CSV export failed'), type: 'error' });
    }
  }, [filters]);

  return {
    students: studentsQuery.data?.students || [],
    total: studentsQuery.data?.total || 0,
    page: studentsQuery.data?.page || 1,
    limit: studentsQuery.data?.limit || 20,
    totalPages: studentsQuery.data?.totalPages || 1,
    loading: studentsQuery.isLoading,
    stats: statsQuery.data,
    statsLoading: statsQuery.isLoading,
    leaderboard: leaderboardQuery.data?.leaderboard || [],
    leaderboardLoading: leaderboardQuery.isLoading,
    leaderboardYear,
    setLeaderboardYear,
    filters,
    setFilters,
    selectedStudentId,
    setSelectedStudentId,
    selectedStudentDetails: studentDetailsQuery.data,
    detailsLoading: studentDetailsQuery.isLoading,
    batchStatus,
    message,
    setMessage,
    handleExportCsv,
    handleBatchSync,
    resyncStudent: (id: string) => resyncMutation.mutate(id),
    resyncing: resyncMutation.isPending,
    verifyStudent: (id: string) => verifyMutation.mutate(id),
    verifying: verifyMutation.isPending,
    unlinkStudent: (id: string) => unlinkMutation.mutate(id),
    unlinking: unlinkMutation.isPending,
  };
}
