import { createElement, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const notificationsApiMock = vi.hoisted(() => ({
  getNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  deleteNotification: vi.fn(),
  deleteNotificationsByQuery: vi.fn(),
  getAnnouncement: vi.fn(),
}));

vi.mock('../api', () => ({ notificationsApi: notificationsApiMock }));
vi.mock('@/shared/ui/Toast', () => ({ useToast: () => ({ showToast: vi.fn() }) }));

import { createQueryClient, UNREAD_COUNT_QUERY_KEY } from '@/shared/lib/queryClient';
import { pauseNotificationPolling, resumeNotificationPolling } from '@/shared/api';
import { useUnreadCount } from '../hooks/useUnreadCount';
import { useNotifications } from '../hooks/useNotifications';

beforeEach(() => {
  vi.clearAllMocks();
  resumeNotificationPolling();
});

describe('Plan 3 notifications reliability & feature flag gating', () => {
  it('retains cached unreadCount while notification polling is paused', async () => {
    const client = createQueryClient();
    client.setQueryData(UNREAD_COUNT_QUERY_KEY, { unreadCount: 5 }, { updatedAt: 0 });

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    pauseNotificationPolling();

    const { result } = renderHook(() => useUnreadCount('/notifications'), { wrapper });
    expect(result.current).toBe(5);
    expect(notificationsApiMock.getNotifications).not.toHaveBeenCalled();

    notificationsApiMock.getNotifications.mockResolvedValue({ unreadCount: 7 });
    act(() => {
      resumeNotificationPolling();
    });

    await waitFor(() => expect(result.current).toBe(7));
  });

  it('uses raw server item count for pagination offset when EVENT items are filtered', async () => {
    notificationsApiMock.getNotifications
      .mockResolvedValueOnce({
        items: [
          { id: 'n1', type: 'ACADEMIC', title: 'Update 1', message: 'm1', isRead: false },
          { id: 'e1', type: 'EVENT', title: 'Event 1', message: 'm2', isRead: false },
        ],
        unreadCount: 2,
        hasMore: true,
      })
      .mockResolvedValueOnce({
        items: [
          { id: 'n2', type: 'ACADEMIC', title: 'Update 2', message: 'm3', isRead: true },
        ],
        unreadCount: 2,
        hasMore: false,
      });

    const client = createQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        QueryClientProvider,
        { client },
        createElement(MemoryRouter, null, children),
      );

    const { result } = renderHook(() => useNotifications(), { wrapper });
    await waitFor(() => expect(result.current.notifs).toHaveLength(1));

    await act(async () => {
      await result.current.handleLoadMore();
    });

    expect(notificationsApiMock.getNotifications).toHaveBeenNthCalledWith(2, {
      limit: 20,
      offset: 2,
    });
    expect(result.current.notifs.map((n) => n.id)).toEqual(['n1', 'n2']);
  });

  it('hides LearningHub links in CategorySubNav when VITE_FEATURE_LEARNINGHUB is false', async () => {
    vi.stubEnv('VITE_FEATURE_LEARNINGHUB', 'false');
    vi.resetModules();

    const { CategorySubNav } = await import('@/shared/layout/CategorySubNav');

    render(
      <MemoryRouter initialEntries={['/resources']}>
        <CategorySubNav />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('link', { name: /LearningHub/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /My Learning/i })).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });
});
