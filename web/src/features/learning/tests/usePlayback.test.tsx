import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePlayback } from '../hooks/usePlayback';
import { learningApi } from '../api';

vi.mock('../api', () => ({
  learningApi: {
    getPlayback: vi.fn(),
    heartbeatPlayback: vi.fn(),
    releasePlayback: vi.fn().mockResolvedValue({ released: true }),
  },
}));

describe('usePlayback hook', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
  });

  it('initializes in IDLE when no lessonId provided', () => {
    const { result } = renderHook(() => usePlayback(''));
    expect(result.current.status).toBe('IDLE');
    expect(result.current.url).toBeNull();
  });

  it('handles PREPARING status and polls again after retryAfterSec', async () => {
    vi.mocked(learningApi.getPlayback)
      .mockResolvedValueOnce({
        status: 'PREPARING',
        retryAfterSec: 2,
      })
      .mockResolvedValueOnce({
        status: 'READY',
        url: 'https://r2.example.com/polled.mp4',
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        leaseId: 'lease-poll',
      });

    const { result } = renderHook(() => usePlayback('lesson-poll'));

    // First request triggers
    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.status).toBe('PREPARING');
    expect(learningApi.getPlayback).toHaveBeenCalledTimes(1);

    // Fast-forward 2 seconds
    await act(async () => {
      vi.advanceTimersByTime(2000);
      await Promise.resolve();
    });

    expect(learningApi.getPlayback).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('READY');
    expect(result.current.url).toBe('https://r2.example.com/polled.mp4');
  });

  it('performs periodic 60s heartbeat while READY with per-tab clientTabId', async () => {
    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/stream-1.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-hb',
    });

    vi.mocked(learningApi.heartbeatPlayback).mockResolvedValueOnce({
      url: 'https://r2.example.com/stream-refreshed.mp4',
      expiresAt: new Date(Date.now() + 360_000).toISOString(),
    });

    const { result } = renderHook(() => usePlayback('lesson-hb'));

    await act(async () => {
      await Promise.resolve();
    });

    const tabId = sessionStorage.getItem('elite_playback_tab_id');
    expect(tabId).toBeTruthy();
    expect(learningApi.getPlayback).toHaveBeenCalledWith('lesson-hb', tabId, expect.any(AbortSignal));
    expect(result.current.status).toBe('READY');
    expect(result.current.url).toBe('https://r2.example.com/stream-1.mp4');

    // Advance 60 seconds
    await act(async () => {
      vi.advanceTimersByTime(60_000);
      await Promise.resolve();
    });

    expect(learningApi.heartbeatPlayback).toHaveBeenCalledWith('lesson-hb', tabId, expect.any(AbortSignal));
    expect(result.current.url).toBe('https://r2.example.com/stream-refreshed.mp4');
  });

  it('triggers fetch keepalive with clientTabId and Bearer header (no ?token=) on pagehide and deduplicates unmount release', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    localStorage.setItem('student_token', 'tok-rel-123');

    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/release-test.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-rel',
    });

    const { unmount } = renderHook(() => usePlayback('lesson-rel'));

    await act(async () => {
      await Promise.resolve();
    });

    const tabId = sessionStorage.getItem('elite_playback_tab_id')!;
    expect(tabId).toBeTruthy();

    // Fire pagehide
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toMatch(/\/student\/learning\/lessons\/lesson-rel\/playback\/release$/);
    expect(calledUrl).not.toContain('?token=');
    expect(calledInit).toMatchObject({
      method: 'POST',
      keepalive: true,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-rel-123',
      },
    });
    expect(JSON.parse(String(calledInit.body))).toEqual({ clientTabId: tabId });

    // Unmount after pagehide should be deduplicated (no duplicate DELETE)
    unmount();

    expect(learningApi.releasePlayback).not.toHaveBeenCalled();
  });

  it('releases playback lease with clientTabId on normal unmount without pagehide', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/unmount-test.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-unmount',
    });

    const { unmount } = renderHook(() => usePlayback('lesson-rel-unmount'));

    await act(async () => {
      await Promise.resolve();
    });

    const tabId = sessionStorage.getItem('elite_playback_tab_id')!;
    expect(tabId).toBeTruthy();

    unmount();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(learningApi.releasePlayback).toHaveBeenCalledWith('lesson-rel-unmount', tabId);
  });
});
