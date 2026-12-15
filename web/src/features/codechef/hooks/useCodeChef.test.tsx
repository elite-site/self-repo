import { createElement, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  getStatus: vi.fn(),
  getDetails: vi.fn(),
  connect: vi.fn(),
  sync: vi.fn(),
  setVisibility: vi.fn(),
  disconnect: vi.fn(),
}));
vi.mock('../api', () => ({ codechefApi: apiMock }));

import { createQueryClient } from '@/shared/lib/queryClient';
import { CODECHEF_DETAILS_KEY, CODECHEF_QUERY_KEY, useCodeChef } from './useCodeChef';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useCodeChef reconnect & polling', () => {
  it('flags initialSyncPending while connected without lastSyncedAt and refreshes details once synced', async () => {
    const client = createQueryClient();
    apiMock.getStatus.mockResolvedValue({
      connected: true,
      status: 'CONNECTED',
      handle: 'coder_1',
      displayName: null,
      avatarUrl: null,
      verified: true,
      verifiedAt: '2026-12-15T10:00:00.000Z',
      verifyCode: null,
      verifyCodeExpiresAt: null,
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
        canSync: true,
        nextSyncAllowedAt: null,
        cooldownMinutes: 15,
        manualSyncCountToday: 0,
        dailyCap: 10,
      },
    });
    apiMock.getDetails.mockResolvedValue({
      handle: 'coder_1',
      verified: true,
      status: 'CONNECTED',
      lastSyncedAt: null,
      profile: { displayName: null, username: 'coder_1', avatar: null },
      summary: { totalSolved: 0 },
      contests: [],
      heatmap: { totalSubmissions: 0, currentStreak: 0, longestStreak: 0, dailyContributions: [] },
      topics: [],
      difficulty: {},
      badges: [],
    });

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    const { result } = renderHook(() => useCodeChef(), { wrapper });

    await waitFor(() => expect(result.current.status?.connected).toBe(true));
    expect(result.current.initialSyncPending).toBe(true);

    // Simulate background sync completing with populated data
    apiMock.getDetails.mockResolvedValue({
      handle: 'coder_1',
      verified: true,
      status: 'CONNECTED',
      lastSyncedAt: '2026-12-15T10:00:05.000Z',
      profile: { displayName: 'Coder One', username: 'coder_1', avatar: null },
      summary: { totalSolved: 42 },
      contests: [],
      heatmap: { totalSubmissions: 0, currentStreak: 0, longestStreak: 0, dailyContributions: [] },
      topics: [],
      difficulty: {},
      badges: [],
    });

    act(() => {
      client.setQueryData(CODECHEF_QUERY_KEY, {
        ...result.current.status,
        displayName: 'Coder One',
        currentRating: 1620,
        totalSolved: 42,
        lastSyncedAt: '2026-12-15T10:00:05.000Z',
      });
    });

    await waitFor(() => expect(result.current.details?.summary.totalSolved).toBe(42));
    expect(result.current.initialSyncPending).toBe(false);
  });

  it('clears cached status and details immediately on disconnect', async () => {
    const client = createQueryClient();
    client.setQueryData(CODECHEF_QUERY_KEY, {
      connected: true,
      status: 'CONNECTED',
      handle: 'coder_1',
      lastSyncedAt: '2026-12-15T10:00:05.000Z',
    });
    client.setQueryData(CODECHEF_DETAILS_KEY, { handle: 'coder_1' });
    apiMock.getStatus.mockResolvedValue({
      connected: true,
      status: 'CONNECTED',
      handle: 'coder_1',
      lastSyncedAt: '2026-12-15T10:00:05.000Z',
    });
    apiMock.disconnect.mockResolvedValue({ success: true });

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    const { result } = renderHook(() => useCodeChef(), { wrapper });
    await act(async () => {
      result.current.disconnect();
    });

    await waitFor(() => expect(result.current.status?.connected).toBe(false));
    expect(client.getQueryData(CODECHEF_DETAILS_KEY)).toBeUndefined();
  });
});
