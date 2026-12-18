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

describe('usePlayback hook (Plan 2 lifecycle)', () => {
  const originalFetch = globalThis.fetch;
  const originalRandom = Math.random;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    sessionStorage.clear();
    localStorage.clear();
    Object.defineProperty(document, 'visibilityState', {
      value: 'visible',
      configurable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    Math.random = originalRandom;
    globalThis.fetch = originalFetch;
  });

  it('initializes in IDLE when no lessonId is provided', () => {
    const { result } = renderHook(() => usePlayback(''));
    expect(result.current.status).toBe('IDLE');
    expect(result.current.url).toBeNull();
    expect(learningApi.getPlayback).not.toHaveBeenCalled();
  });

  it('generates and persists per-tab clientTabId in sessionStorage across playback, heartbeat, and release', async () => {
    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/video.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-1',
    });
    vi.mocked(learningApi.heartbeatPlayback).mockResolvedValueOnce({
      url: 'https://r2.example.com/video-2.mp4',
      expiresAt: new Date(Date.now() + 360_000).toISOString(),
    });

    const { unmount } = renderHook(() => usePlayback('lesson-tab'));

    await act(async () => {
      await Promise.resolve();
    });

    const tabId = sessionStorage.getItem('elite_playback_tab_id');
    expect(tabId).toBeTruthy();
    expect(learningApi.getPlayback).toHaveBeenCalledWith('lesson-tab', tabId, expect.any(AbortSignal));

    await act(async () => {
      vi.advanceTimersByTime(60_000);
      await Promise.resolve();
    });
    expect(learningApi.heartbeatPlayback).toHaveBeenCalledWith('lesson-tab', tabId, expect.any(AbortSignal));

    unmount();
    expect(learningApi.releasePlayback).toHaveBeenCalledWith('lesson-tab', tabId);
  });

  it('polls PREPARING and bounds total wait at 3 minutes before transitioning to ERROR', async () => {
    vi.mocked(learningApi.getPlayback).mockResolvedValue({
      status: 'PREPARING',
      retryAfterSec: 30,
    });

    const { result } = renderHook(() => usePlayback('lesson-timeout'));

    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.status).toBe('PREPARING');

    // Advance in 30s steps up to 180s (6 * 30s = 180s)
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        vi.advanceTimersByTime(30_000);
        await Promise.resolve();
      });
    }

    expect(result.current.status).toBe('ERROR');
    expect(result.current.errorMessage).toMatch(/timed out/i);
  });

  it('handles 429 with Retry-After header and recovers when READY', async () => {
    vi.mocked(learningApi.getPlayback)
      .mockRejectedValueOnce({
        status: 429,
        code: 'RATE_LIMITED',
        response: { status: 429, headers: { 'retry-after': '7' } },
      })
      .mockResolvedValueOnce({
        status: 'READY',
        url: 'https://r2.example.com/recovered.mp4',
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        leaseId: 'lease-429',
      });

    const { result } = renderHook(() => usePlayback('lesson-429-header'));

    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.status).toBe('PREPARING');
    expect(learningApi.getPlayback).toHaveBeenCalledTimes(1);

    // Before 7s Retry-After, should not have retried yet
    await act(async () => {
      vi.advanceTimersByTime(6_900);
      await Promise.resolve();
    });
    expect(learningApi.getPlayback).toHaveBeenCalledTimes(1);

    // At 7s, retries and succeeds
    await act(async () => {
      vi.advanceTimersByTime(100);
      await Promise.resolve();
    });
    expect(learningApi.getPlayback).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('READY');
    expect(result.current.url).toBe('https://r2.example.com/recovered.mp4');
  });

  it('uses exponential backoff (3s -> 6s -> 12s) on 429 without Retry-After and errors at 3m cap', async () => {
    Math.random = () => 0; // deterministic 0 jitter
    vi.mocked(learningApi.getPlayback).mockRejectedValue({
      status: 429,
      code: 'TOO_MANY_REQUESTS',
    });

    const { result } = renderHook(() => usePlayback('lesson-429-backoff'));

    // t=0 -> attempt 0 -> 3000ms
    await act(async () => {
      await Promise.resolve();
    });
    expect(learningApi.getPlayback).toHaveBeenCalledTimes(1);

    // t=3000 -> attempt 1 -> 6000ms
    await act(async () => {
      vi.advanceTimersByTime(3_000);
      await Promise.resolve();
    });
    expect(learningApi.getPlayback).toHaveBeenCalledTimes(2);

    // t=9000 -> attempt 2 -> 12000ms
    await act(async () => {
      vi.advanceTimersByTime(6_000);
      await Promise.resolve();
    });
    expect(learningApi.getPlayback).toHaveBeenCalledTimes(3);

    // t=21000 -> attempt 3 -> capped at 12000ms
    await act(async () => {
      vi.advanceTimersByTime(12_000);
      await Promise.resolve();
    });
    expect(learningApi.getPlayback).toHaveBeenCalledTimes(4);

    // Advance remaining time up to 180s to hit maxPreparingWaitMs
    for (let i = 0; i < 15; i++) {
      await act(async () => {
        vi.advanceTimersByTime(12_000);
        await Promise.resolve();
      });
    }
    expect(result.current.status).toBe('ERROR');
    expect(result.current.errorMessage).toMatch(/too many playback requests/i);
  });

  it('triggers immediate heartbeat on visibilitychange when expiresAt is within 35s', async () => {
    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/initial.mp4',
      expiresAt: new Date(Date.now() + 100_000).toISOString(),
      leaseId: 'lease-vis',
    });
    vi.mocked(learningApi.heartbeatPlayback).mockResolvedValueOnce({
      url: 'https://r2.example.com/vis-refreshed.mp4',
      expiresAt: new Date(Date.now() + 400_000).toISOString(),
    });

    const { result } = renderHook(() => usePlayback('lesson-vis'));

    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.status).toBe('READY');

    // Advance 40s (remaining 60s > 35s) -> visibilitychange should NOT heartbeat
    vi.setSystemTime(Date.now() + 40_000);
    act(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(learningApi.heartbeatPlayback).not.toHaveBeenCalled();

    // Advance another 30s (remaining 30s <= 35s) -> visibilitychange SHOULD heartbeat
    vi.setSystemTime(Date.now() + 30_000);
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await Promise.resolve();
    });

    expect(learningApi.heartbeatPlayback).toHaveBeenCalledTimes(1);
    expect(result.current.url).toBe('https://r2.example.com/vis-refreshed.mp4');
  });

  it('re-acquires lease via getPlayback when heartbeat returns 404 after tab sleep', async () => {
    vi.mocked(learningApi.getPlayback)
      .mockResolvedValueOnce({
        status: 'READY',
        url: 'https://r2.example.com/old.mp4',
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        leaseId: 'lease-old',
      })
      .mockResolvedValueOnce({
        status: 'READY',
        url: 'https://r2.example.com/reacquired.mp4',
        expiresAt: new Date(Date.now() + 600_000).toISOString(),
        leaseId: 'lease-new',
      });

    vi.mocked(learningApi.heartbeatPlayback).mockRejectedValueOnce({ status: 404 });

    const { result } = renderHook(() => usePlayback('lesson-404'));

    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.leaseId).toBe('lease-old');

    await act(async () => {
      vi.advanceTimersByTime(60_000);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(learningApi.heartbeatPlayback).toHaveBeenCalledTimes(1);
    expect(learningApi.getPlayback).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('READY');
    expect(result.current.url).toBe('https://r2.example.com/reacquired.mp4');
    expect(result.current.leaseId).toBe('lease-new');
  });

  it('uses fetch keepalive with Bearer header and JSON clientTabId (no ?token=) on pagehide and deduplicates unmount DELETE', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    localStorage.setItem('student_token', 'jwt.token+value==');

    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/beacon.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-beacon',
    });

    const { unmount } = renderHook(() => usePlayback('lesson-beacon'));

    await act(async () => {
      await Promise.resolve();
    });

    const tabId = sessionStorage.getItem('elite_playback_tab_id')!;

    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toMatch(/\/student\/learning\/lessons\/lesson-beacon\/playback\/release$/);
    expect(calledUrl).not.toContain('?token=');
    expect(calledInit).toMatchObject({
      method: 'POST',
      keepalive: true,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt.token+value==',
      },
    });
    expect(JSON.parse(String(calledInit.body))).toEqual({ clientTabId: tabId });

    // Unmount after pagehide should NOT fire duplicate DELETE or second keepalive fetch
    unmount();
    expect(learningApi.releasePlayback).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fires DELETE (and not keepalive fetch) on normal React route unmount', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/unmount.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-unmount',
    });

    const { unmount } = renderHook(() => usePlayback('lesson-unmount'));

    await act(async () => {
      await Promise.resolve();
    });

    const tabId = sessionStorage.getItem('elite_playback_tab_id')!;
    unmount();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(learningApi.releasePlayback).toHaveBeenCalledTimes(1);
    expect(learningApi.releasePlayback).toHaveBeenCalledWith('lesson-unmount', tabId);
  });

  it('aborts in-flight getPlayback and stops timers when unmounted', async () => {
    let capturedSignal: AbortSignal | undefined;
    let resolvePlayback!: (v: any) => void;
    vi.mocked(learningApi.getPlayback).mockImplementationOnce((_id, _tab, signal) => {
      capturedSignal = signal;
      return new Promise((resolve) => {
        resolvePlayback = resolve;
      });
    });

    const { unmount } = renderHook(() => usePlayback('lesson-abort'));
    expect(capturedSignal?.aborted).toBe(false);

    unmount();
    expect(capturedSignal?.aborted).toBe(true);

    // Resolving late after unmount must not schedule further getPlayback/heartbeat calls
    await act(async () => {
      resolvePlayback({
        status: 'PREPARING',
        retryAfterSec: 1,
      });
      await Promise.resolve();
    });

    await act(async () => {
      vi.advanceTimersByTime(5_000);
      await Promise.resolve();
    });

    expect(learningApi.getPlayback).toHaveBeenCalledTimes(1);
    expect(learningApi.heartbeatPlayback).not.toHaveBeenCalled();
  });
});
