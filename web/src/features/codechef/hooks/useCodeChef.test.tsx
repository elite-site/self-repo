import { createElement, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  getStatus: vi.fn(),
  getDetails: vi.fn(),
  connect: vi.fn(),
  sync: vi.fn(),
  setVisibility: vi.fn(),
  disconnect: vi.fn(),
}));
const confirmMock = vi.hoisted(() => vi.fn().mockResolvedValue(true));
vi.mock('../api', () => ({ codechefApi: apiMock }));
vi.mock('@/shared/ui/ConfirmDialog', () => ({ useConfirm: () => confirmMock }));

import { createQueryClient } from '@/shared/lib/queryClient';
import { CODECHEF_DETAILS_KEY, CODECHEF_QUERY_KEY, useCodeChef } from './useCodeChef';
import { CodeChefHeatmap, formatLocalDateKey } from '../components/CodeChefHeatmap';
import { CodeChefRatingChart } from '../components/CodeChefRatingChart';
import { CodeChefContestTable } from '../components/CodeChefContestTable';

beforeEach(() => {
  vi.clearAllMocks();
  confirmMock.mockResolvedValue(true);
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
    expect(confirmMock).toHaveBeenCalledTimes(1);
    expect(client.getQueryData(CODECHEF_DETAILS_KEY)).toBeUndefined();
  });

  it('does not disconnect when user cancels confirmation dialog', async () => {
    confirmMock.mockResolvedValueOnce(false);
    const client = createQueryClient();
    apiMock.getStatus.mockResolvedValue({
      connected: true,
      status: 'CONNECTED',
      handle: 'coder_1',
      lastSyncedAt: '2026-12-15T10:00:05.000Z',
    });

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    const { result } = renderHook(() => useCodeChef(), { wrapper });
    await waitFor(() => expect(result.current.status?.connected).toBe(true));

    await act(async () => {
      result.current.disconnect();
    });

    expect(confirmMock).toHaveBeenCalledTimes(1);
    expect(apiMock.disconnect).not.toHaveBeenCalled();
  });

  it('CodeChefHeatmap aligns columns to Sunday-Saturday using local dates', () => {
    const todayKey = formatLocalDateKey(new Date());
    const { container } = render(
      createElement(CodeChefHeatmap, {
        heatmap: {
          totalSubmissions: 5,
          currentStreak: 2,
          longestStreak: 2,
          dailyContributions: [{ date: todayKey, count: 5 }],
        },
      }),
    );

    const readableToday = new Date(`${todayKey}T00:00:00`).toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const todayCell = container.querySelector(`[aria-label="${readableToday}: 5 submissions"]`);
    expect(todayCell).toBeInTheDocument();

    const weekColumns = container.querySelectorAll('.grid-rows-7');
    expect(weekColumns.length).toBeGreaterThanOrEqual(52);
    // First column must have 7 cells starting on Sunday
    expect(weekColumns[0].children).toHaveLength(7);
  });

  it('CodeChefRatingChart exposes focusable contest points and CodeChefContestTable resets page on sortOrder change', () => {
    const contests = Array.from({ length: 12 }, (_, idx) => ({
      name: `Contest ${idx + 1}`,
      date: `2026-01-${String(idx + 1).padStart(2, '0')}`,
      timestamp: 1700000000000 + idx * 86400000,
      rating: 1500 + idx * 20,
      ranking: 100 + idx,
      problemsSolved: 3,
      totalProblems: 5,
    }));

    render(
      createElement('div', null, [
        createElement(CodeChefRatingChart, { key: 'chart', contests }),
        createElement(CodeChefContestTable, { key: 'table', contests }),
      ]),
    );

    const pointBtn = screen.getByRole('button', { name: /Contest 1: rating 1500/i });
    expect(pointBtn).toHaveAttribute('tabindex', '0');
    fireEvent.focus(pointBtn);
    expect(screen.getByText('(Contest 1)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /next contest page/i }));
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /newest first/i }));
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
  });
});
