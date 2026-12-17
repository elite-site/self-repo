import { createElement, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  getVideoCache: vi.fn(),
  retryVideoCache: vi.fn(),
  purgeIdleVideoCache: vi.fn(),
  evictVideoCacheEntry: vi.fn(),
  prewarmLesson: vi.fn(),
}));
vi.mock('../api/index', () => ({ storageApi: apiMock }));

import { ApiError } from '@/shared/api';
import { createQueryClient } from '@/shared/lib/queryClient';
import {
  useEvictVideoCacheMutation,
  usePrewarmLessonMutation,
  usePurgeIdleVideoCacheMutation,
  useRetryVideoCacheMutation,
  useVideoCache,
  useVideoCacheQuery,
} from './useVideoCache';

const cachePage = {
  entries: [],
  totals: { usedBytes: '0', maxBytes: '1000000', counts: { ready: 0, copying: 0, failed: 0, total: 0 } },
  pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
};

const withClient = (client: ReturnType<typeof createQueryClient>) => {
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
};

beforeEach(() => {
  apiMock.getVideoCache.mockReset().mockResolvedValue(cachePage);
  apiMock.retryVideoCache.mockReset();
  apiMock.purgeIdleVideoCache.mockReset();
  apiMock.evictVideoCacheEntry.mockReset();
  apiMock.prewarmLesson.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useVideoCacheQuery', () => {
  it('maps filter state to the API request and exposes the cache page', async () => {
    const { result } = renderHook(() => useVideoCacheQuery(2, 'FAILED'), {
      wrapper: withClient(createQueryClient()),
    });

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(apiMock.getVideoCache).toHaveBeenCalledWith({ page: 2, limit: 10, status: 'FAILED' });
    expect(result.current.data).toEqual(cachePage);
    expect(result.current.error).toBeNull();
  });

  it('debounces search input by 300ms before querying', async () => {
    vi.useFakeTimers();
    const { rerender } = renderHook(
      ({ search }: { search: string }) => useVideoCacheQuery(1, 'ALL', search),
      {
        initialProps: { search: '' },
        wrapper: withClient(createQueryClient()),
      },
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(apiMock.getVideoCache).toHaveBeenCalledTimes(1);
    expect(apiMock.getVideoCache).toHaveBeenLastCalledWith({ page: 1, limit: 10, status: undefined });

    rerender({ search: 'graphs' });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(apiMock.getVideoCache).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(120);
    });
    expect(apiMock.getVideoCache).toHaveBeenCalledTimes(2);
    expect(apiMock.getVideoCache).toHaveBeenLastCalledWith({
      page: 1,
      limit: 10,
      status: undefined,
      search: 'graphs',
    });
  });

  it('preserves real ApiError.message when loading fails', async () => {
    apiMock.getVideoCache.mockRejectedValue(
      new ApiError({ message: 'R2 inventory index unavailable', status: 503 }),
    );
    const { result } = renderHook(() => useVideoCacheQuery(1, 'ALL'), {
      wrapper: withClient(createQueryClient()),
    });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('R2 inventory index unavailable');
  });

  it('auto-polls every 4000ms while copying count > 0 and stops when 0', async () => {
    vi.useFakeTimers();
    apiMock.getVideoCache
      .mockResolvedValueOnce({
        ...cachePage,
        totals: { ...cachePage.totals, counts: { ready: 0, copying: 1, failed: 0, total: 1 } },
      })
      .mockResolvedValue({
        ...cachePage,
        totals: { ...cachePage.totals, counts: { ready: 1, copying: 0, failed: 0, total: 1 } },
      });

    renderHook(() => useVideoCache({ page: 1, status: 'ALL' }), {
      wrapper: withClient(createQueryClient()),
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(apiMock.getVideoCache).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4050);
    });
    expect(apiMock.getVideoCache).toHaveBeenCalledTimes(2);

    // Next 4s window should not poll since copying is now 0
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4500);
    });
    expect(apiMock.getVideoCache).toHaveBeenCalledTimes(2);
  });
});

describe('video cache mutations', () => {
  it('invalidates the cache after a successful retry', async () => {
    const client = createQueryClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    apiMock.retryVideoCache.mockResolvedValue({ success: true, message: 'queued' });
    const { result } = renderHook(() => useRetryVideoCacheMutation(), {
      wrapper: withClient(client),
    });

    await act(async () => {
      await result.current.mutateAsync('cache-1');
    });

    expect(apiMock.retryVideoCache).toHaveBeenCalledWith('cache-1');
    expect(invalidate).toHaveBeenCalled();
  });

  it('invalidates the cache after a successful purge', async () => {
    const client = createQueryClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    apiMock.purgeIdleVideoCache.mockResolvedValue({ success: true, message: 'done', evictedCount: 0, freedBytes: '0' });
    const { result } = renderHook(() => usePurgeIdleVideoCacheMutation(), {
      wrapper: withClient(client),
    });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(invalidate).toHaveBeenCalled();
  });

  it('evicts a cache entry and invalidates queries', async () => {
    const client = createQueryClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    apiMock.evictVideoCacheEntry.mockResolvedValue({ success: true, id: 'cache-2', freedBytes: '1048576' });
    const { result } = renderHook(() => useEvictVideoCacheMutation(), {
      wrapper: withClient(client),
    });

    await act(async () => {
      await result.current.mutateAsync('cache-2');
    });

    expect(apiMock.evictVideoCacheEntry).toHaveBeenCalledWith('cache-2');
    expect(invalidate).toHaveBeenCalled();
  });

  it('prewarms a lesson and invalidates queries', async () => {
    const client = createQueryClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    apiMock.prewarmLesson.mockResolvedValue({ lessonId: 'lesson-1', status: 'READY' });
    const { result } = renderHook(() => usePrewarmLessonMutation(), {
      wrapper: withClient(client),
    });

    await act(async () => {
      await result.current.mutateAsync('lesson-1');
    });

    expect(apiMock.prewarmLesson).toHaveBeenCalledWith('lesson-1');
    expect(invalidate).toHaveBeenCalled();
  });
});
