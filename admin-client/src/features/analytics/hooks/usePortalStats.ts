import { useQuery } from '@tanstack/react-query';
import { analyticsApi } from '../api/index';
import { AdminStats } from '../types';
import { ACTIVE_EVENT_ID } from '@/shared/layout/Sidebar';
import { useAuth } from '@/context/AuthContext';
import { isTeacherRole } from '@/shared/lib/roles';

export const getAdminStatsQueryKey = (eventId?: string) =>
  ['admin', 'stats', eventId ?? 'default'] as const;

/** Header badge data, sharing the same cache entry as the dashboard stats hook. */
export function usePortalStats(): AdminStats | null {
  const { user } = useAuth();
  const enabled = Boolean(user) && !isTeacherRole(user);

  const { data } = useQuery<AdminStats>({
    queryKey: getAdminStatsQueryKey(ACTIVE_EVENT_ID),
    queryFn: () => analyticsApi.getStats(ACTIVE_EVENT_ID),
    enabled,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  return enabled ? (data ?? null) : null;
}
