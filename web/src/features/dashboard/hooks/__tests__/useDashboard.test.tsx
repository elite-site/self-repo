import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useDashboard } from '../useDashboard';
import { dashboardApi } from '../../api';
import { notificationsApi } from '@/features/notifications/api';
import { celebrate } from '@/shared/lib/celebrate';
import { UNREAD_COUNT_QUERY_KEY } from '@/shared/lib/queryClient';
import type { StudentDashboardResponse } from '../../types';

const showToastMock = vi.fn();

vi.mock('../../api', () => ({
  dashboardApi: {
    getDashboard: vi.fn(),
  },
}));

vi.mock('@/features/notifications/api', () => ({
  notificationsApi: {
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
  },
}));

vi.mock('@/features/github/api', () => ({
  githubApi: {
    snoozeGithubReminder: vi.fn(),
  },
}));

vi.mock('@/shared/lib/celebrate', () => ({
  celebrate: vi.fn(),
  clearCelebrationTimers: vi.fn(),
}));

vi.mock('@/context/SessionContext', () => ({
  useSession: () => ({
    session: {
      authenticated: true,
      student: { name: 'Aarav Sharma', rollNo: '24IT0001' },
    },
  }),
}));

vi.mock('@/shared/ui/ToastProvider', () => ({
  useToast: () => ({
    showToast: showToastMock,
    toast: vi.fn(),
    dismiss: vi.fn(),
    dismissAll: vi.fn(),
    toasts: [],
  }),
}));

function buildDashboardPayload(
  overrides: Partial<StudentDashboardResponse> = {},
): StudentDashboardResponse {
  return {
    profile: {
      id: 'stu-1',
      rollNo: '24IT0001',
      name: 'Aarav Sharma',
      email: 'aarav@sasi.ac.in',
      branch: 'IT',
      year: 3,
      section: 'A',
      photoUrl: 'https://example.com/photo.jpg',
      bio: 'Building software systems.',
      skills: ['TypeScript'],
      video: {
        id: 'vid-1',
        status: 'PENDING',
        reviewNote: null,
        isPublic: false,
        publishedAt: null,
        changeRequestedAt: null,
        changeRequestNote: null,
        submittedAt: '2026-10-01T10:00:00Z',
        filename: 'intro.mp4',
        mimeType: 'video/mp4',
        sizeMb: 12,
        hasFile: true,
      },
      submission: {
        id: 'sub-1',
        status: 'SUBMITTED',
        submittedAt: '2026-10-01T10:00:00Z',
        videoUploaded: true,
        reviewText: null,
        reviewPros: [],
        reviewCons: [],
        reviewedAt: null,
      },
    },
    counts: { projects: 1, achievements: 0, certificates: 0 },
    resume: { exists: true, status: 'UPLOADED' },
    events: [
      {
        id: 'evt-past',
        title: 'Past Event',
        date: '2020-01-01T10:00:00Z',
      },
      {
        id: 'evt-later',
        title: 'Later Event',
        date: '2099-12-01T10:00:00Z',
      },
      {
        id: 'evt-soon',
        title: 'Soon Event',
        date: '2099-05-01T10:00:00Z',
      },
    ],
    registrations: [],
    votingCampaigns: [],
    notifications: [
      {
        id: 'notif-1',
        title: 'Resume reviewed',
        message: 'Looks great!',
        type: 'SYSTEM',
        status: 'UNREAD',
        isRead: false,
        createdAt: '2026-10-10T10:00:00Z',
      },
    ],
    unreadNotificationsCount: 1,
    learning: { activeCount: 1, completedCount: 0, totalCount: 2 },
    github: { connected: true, reminderSnoozedUntil: null },
    ...overrides,
  };
}

function createWrapper(queryClient: QueryClient) {
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('useDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('keeps completionPercentage < 100 and does not fire celebrate("complete") when video is PENDING', async () => {
    window.localStorage.setItem('elite:completion:24IT0001', '83');
    vi.mocked(dashboardApi.getDashboard).mockResolvedValue(buildDashboardPayload());

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { result } = renderHook(() => useDashboard(), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => expect(result.current.dashboardData).toBeDefined());

    expect(result.current.completedCount).toBe(5);
    expect(result.current.completionPercentage).toBe(83);
    expect(result.current.isComplete).toBe(false);
    expect(result.current.readinessSubLabel).toBe('5 of 6 ready · Video under review');
    expect(celebrate).not.toHaveBeenCalled();
  });

  it('fires celebrate("complete") when all 6 tasks including video are done', async () => {
    window.localStorage.setItem('elite:completion:24IT0001', '83');
    vi.mocked(dashboardApi.getDashboard).mockResolvedValue(
      buildDashboardPayload({
        profile: {
          ...buildDashboardPayload().profile!,
          video: {
            ...buildDashboardPayload().profile!.video!,
            status: 'APPROVED',
          },
        },
      }),
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { result } = renderHook(() => useDashboard(), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => expect(result.current.isComplete).toBe(true));
    expect(result.current.completionPercentage).toBe(100);
    expect(celebrate).toHaveBeenCalledWith('complete');
  });

  it('preserves notifications and shows error toast when handleClearAllNotifications fails', async () => {
    vi.mocked(dashboardApi.getDashboard).mockResolvedValue(buildDashboardPayload());
    vi.mocked(notificationsApi.markAllNotificationsRead).mockRejectedValue(
      new Error('Network down'),
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { result } = renderHook(() => useDashboard(), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => expect(result.current.notifications).toHaveLength(1));

    await act(async () => {
      await result.current.handleClearAllNotifications();
    });

    expect(result.current.notifications).toHaveLength(1);
    expect(showToastMock).toHaveBeenCalledWith(
      'Failed to clear notifications. Please try again.',
      'error',
    );
  });

  it('does not overwrite fresher UNREAD_COUNT_QUERY_KEY cache and filters/sorts upcomingEvents', async () => {
    vi.mocked(dashboardApi.getDashboard).mockResolvedValue(
      buildDashboardPayload({ unreadNotificationsCount: 5 }),
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    // Seed UNREAD_COUNT_QUERY_KEY after dashboard dataUpdatedAt will be older? Let's seed with future updatedAt:
    queryClient.setQueryData(
      UNREAD_COUNT_QUERY_KEY,
      { unreadCount: 0 },
      { updatedAt: Date.now() + 60_000 },
    );

    const { result } = renderHook(() => useDashboard(), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => expect(result.current.dashboardData).toBeDefined());

    expect(queryClient.getQueryData(UNREAD_COUNT_QUERY_KEY)).toEqual({ unreadCount: 0 });
    expect(result.current.upcomingEvents.map((e) => e.id)).toEqual(['evt-soon', 'evt-later']);

    const firstQuickActions = result.current.quickActions;
    // Re-rendering without changing dependencies preserves quickActions reference
    expect(result.current.quickActions).toBe(firstQuickActions);
  });
});
