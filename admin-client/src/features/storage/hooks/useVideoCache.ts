import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storageApi } from '../api/index';
import { VideoCacheResponse } from '../types';

export const VIDEO_CACHE_QUERY_KEY = ['admin', 'video-cache'] as const;

/** Extracts the real backend/ApiError message before falling back to a default string. */
export function extractStorageErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object') {
    const record = error as {
      message?: unknown;
      response?: { data?: { message?: unknown } };
    };
    if (
      typeof record.response?.data?.message === 'string' &&
      record.response.data.message.trim().length > 0
    ) {
      return record.response.data.message;
    }
    if (typeof record.message === 'string' && record.message.trim().length > 0) {
      return record.message;
    }
  }
  return fallback;
}

/**
 * Fetches paginated R2 video cache entries with 300ms debounced search
 * and automatic 4s polling while any entry is in the COPYING state.
 */
export function useVideoCacheQuery(page: number, status: string, search = '') {
  const [debouncedSearch, setDebouncedSearch] = useState(search);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const trimmedSearch = debouncedSearch.trim();

  const pollCountRef = useRef(0);

  const query = useQuery<VideoCacheResponse>({
    queryKey: [...VIDEO_CACHE_QUERY_KEY, page, status, trimmedSearch],
    queryFn: () => {
      const params: {
        page: number;
        limit: number;
        status?: string;
        search?: string;
      } = {
        page,
        limit: 10,
        status: status === 'ALL' ? undefined : status,
      };
      if (trimmedSearch) {
        params.search = trimmedSearch;
      }
      return storageApi.getVideoCache(params);
    },
    retry: false,
    refetchInterval: (currentQuery) => {
      if ((currentQuery.state.data?.totals?.counts?.copying ?? 0) <= 0) {
        pollCountRef.current = 0;
        return false;
      }
      pollCountRef.current += 1;
      if (pollCountRef.current > 24) return false;
      if (pollCountRef.current <= 6) return 4000;
      if (pollCountRef.current <= 14) return 8000;
      return 15000;
    },
  });

  return {
    data: query.data ?? null,
    loading: query.isPending || (query.isFetching && !query.data),
    isFetching: query.isFetching,
    error: query.isError
      ? extractStorageErrorMessage(query.error, 'Failed to load video cache status')
      : null,
    refetch: query.refetch,
  };
}

export function useRetryVideoCacheMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => storageApi.retryVideoCache(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: VIDEO_CACHE_QUERY_KEY }),
  });
}

export function usePurgeIdleVideoCacheMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => storageApi.purgeIdleVideoCache(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: VIDEO_CACHE_QUERY_KEY }),
  });
}

export function useEvictVideoCacheMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => storageApi.evictVideoCacheEntry(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: VIDEO_CACHE_QUERY_KEY }),
  });
}

export function usePrewarmLessonMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (lessonId: string) => storageApi.prewarmLesson(lessonId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: VIDEO_CACHE_QUERY_KEY }),
  });
}

/**
 * Combined video cache query + operational mutations hook exported for storage views.
 */
export function useVideoCache(options?: { page?: number; status?: string; search?: string }) {
  const page = options?.page ?? 1;
  const status = options?.status ?? 'ALL';
  const search = options?.search ?? '';

  const query = useVideoCacheQuery(page, status, search);
  const retryMutation = useRetryVideoCacheMutation();
  const purgeMutation = usePurgeIdleVideoCacheMutation();
  const evictMutation = useEvictVideoCacheMutation();
  const prewarmMutation = usePrewarmLessonMutation();

  return {
    ...query,
    retryMutation,
    purgeMutation,
    evictMutation,
    prewarmMutation,
  };
}
