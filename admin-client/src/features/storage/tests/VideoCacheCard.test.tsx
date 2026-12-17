import { type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  getVideoCache: vi.fn(),
  retryVideoCache: vi.fn(),
  purgeIdleVideoCache: vi.fn(),
  evictVideoCacheEntry: vi.fn(),
  prewarmLesson: vi.fn(),
}));

const confirmMock = vi.hoisted(() => vi.fn());

vi.mock('../api/index', () => ({ storageApi: apiMock }));
vi.mock('@/shared/ui/ConfirmDialog', () => ({
  useConfirm: () => confirmMock,
}));

import { ApiError } from '@/shared/api';
import { createQueryClient } from '@/shared/lib/queryClient';
import { VideoCacheCard } from '../components/VideoCacheCard';
import { DriveConnectorCard } from '../components/DriveConnectorCard';
import type { VideoCacheResponse } from '../types';

function renderWithProviders(ui: ReactNode) {
  const client = createQueryClient();
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </MemoryRouter>,
  );
}

const sampleResponse: VideoCacheResponse = {
  entries: [
    {
      id: 'vc-ready-leased',
      status: 'READY',
      sizeMb: 120.5,
      lastAccessedAt: '2026-12-17T10:00:00.000Z',
      activeLeaseCount: 2,
      failReason: null,
      createdAt: '2026-12-17T09:00:00.000Z',
      lessons: [
        {
          id: 'lesson-1',
          title: 'Binary Trees Intro',
          courseId: 'course-dsa',
          course: { id: 'course-dsa', title: 'DSA Foundations', slug: 'dsa-foundations' },
        },
      ],
    },
    {
      id: 'vc-ready-idle',
      status: 'READY',
      sizeMb: 85,
      lastAccessedAt: '2026-12-17T08:00:00.000Z',
      activeLeaseCount: 0,
      failReason: null,
      createdAt: '2026-12-17T07:00:00.000Z',
      lessons: [
        {
          id: 'lesson-2',
          title: 'Dynamic Programming',
          courseId: 'course-algo',
          course: { id: 'course-algo', title: 'Algorithms 201', slug: 'algorithms-201' },
        },
      ],
    },
    {
      id: 'vc-failed-1',
      status: 'FAILED',
      sizeMb: null,
      lastAccessedAt: '2026-12-17T06:00:00.000Z',
      activeLeaseCount: 0,
      failReason: 'Google Drive 403: Service account lacks viewer access',
      createdAt: '2026-12-17T05:00:00.000Z',
      lessons: [],
    },
  ],
  totals: {
    usedBytes: String(90 * 1024 * 1024),
    maxBytes: String(100 * 1024 * 1024),
    counts: { ready: 2, copying: 0, failed: 1, total: 3 },
  },
  pagination: { page: 1, limit: 10, total: 3, totalPages: 1 },
};

beforeEach(() => {
  apiMock.getVideoCache.mockReset().mockResolvedValue(sampleResponse);
  apiMock.retryVideoCache.mockReset();
  apiMock.purgeIdleVideoCache.mockReset();
  apiMock.evictVideoCacheEntry.mockReset();
  apiMock.prewarmLesson.mockReset();
  confirmMock.mockReset().mockResolvedValue(true);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('VideoCacheCard', () => {
  it('displays course + lesson deep links, inline failReason, GPU scaleX bar, and >85% warning banner', async () => {
    renderWithProviders(<VideoCacheCard />);

    await waitFor(() => {
      expect(screen.getByText(/DSA Foundations — Binary Trees Intro/)).toBeInTheDocument();
    });

    const courseLink = screen.getByRole('link', { name: /DSA Foundations — Binary Trees Intro/i });
    expect(courseLink).toHaveAttribute('href', '/admin/learning/courses/course-dsa/edit');

    // Inline failReason is rendered visibly in the DOM under FAILED rows
    expect(
      screen.getByText('Google Drive 403: Service account lacks viewer access'),
    ).toBeInTheDocument();

    // >85% capacity warning banner (sampleResponse is 90%)
    expect(
      screen.getByText(/R2 cache capacity at 90% — approaching storage ceiling/i),
    ).toBeInTheDocument();

    // Capacity progressbar uses GPU transform scaleX instead of inline width
    const progressBar = screen.getByRole('progressbar', {
      name: /Cloudflare R2 video cache storage usage/i,
    });
    const fill = progressBar.firstElementChild as HTMLElement;
    expect(fill.style.transform).toContain('scaleX(');
    expect(fill.style.width).toBe('');
  });

  it('disables Evict when activeLeaseCount > 0 and evicts idle READY entries on confirmation', async () => {
    apiMock.evictVideoCacheEntry.mockResolvedValue({
      success: true,
      id: 'vc-ready-idle',
      freedBytes: String(85 * 1024 * 1024),
    });

    renderWithProviders(<VideoCacheCard />);

    await waitFor(() => {
      expect(screen.getByText(/Algorithms 201 — Dynamic Programming/)).toBeInTheDocument();
    });

    const leasedEvictBtn = screen.getByRole('button', {
      name: /Evict disabled: 2 active student playback leases/i,
    });
    expect(leasedEvictBtn).toBeDisabled();
    expect(leasedEvictBtn).toHaveAttribute(
      'title',
      'Cannot evict while active student playback leases exist',
    );

    const idleEvictBtn = screen.getByRole('button', {
      name: /Evict cached video Dynamic Programming/i,
    });
    expect(idleEvictBtn).toBeEnabled();

    fireEvent.click(idleEvictBtn);

    await waitFor(() => {
      expect(confirmMock).toHaveBeenCalledTimes(1);
      expect(apiMock.evictVideoCacheEntry).toHaveBeenCalledWith('vc-ready-idle');
    });

    expect(await screen.findByText(/Evicted cached video \(85\.0 MB freed from R2\)/i)).toBeInTheDocument();
  });

  it('surfaces real ApiError.message when evict returns 409 Conflict', async () => {
    apiMock.evictVideoCacheEntry.mockRejectedValue(
      new ApiError({
        message: 'Cannot evict video cache entry while active playback leases exist',
        status: 409,
        code: 'CONFLICT',
      }),
    );

    renderWithProviders(<VideoCacheCard />);

    const idleEvictBtn = await screen.findByRole('button', {
      name: /Evict cached video Dynamic Programming/i,
    });
    fireEvent.click(idleEvictBtn);

    expect(
      await screen.findByText('Cannot evict video cache entry while active playback leases exist'),
    ).toBeInTheDocument();
  });

  it('debounces search input by 300ms and sends search parameter', async () => {
    vi.useFakeTimers();
    renderWithProviders(<VideoCacheCard />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20);
    });
    expect(apiMock.getVideoCache).toHaveBeenCalledTimes(1);

    const searchBox = screen.getByLabelText(/Search cached videos by course, lesson, or cache ID/i);
    fireEvent.change(searchBox, { target: { value: 'Dynamic' } });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(apiMock.getVideoCache).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(apiMock.getVideoCache).toHaveBeenLastCalledWith({
      page: 1,
      limit: 10,
      status: undefined,
      search: 'Dynamic',
    });
  });

  it('auto-polls every 4000ms when copying count > 0', async () => {
    vi.useFakeTimers();
    apiMock.getVideoCache.mockResolvedValue({
      ...sampleResponse,
      totals: {
        ...sampleResponse.totals,
        counts: { ready: 1, copying: 1, failed: 0, total: 2 },
      },
    });

    renderWithProviders(<VideoCacheCard />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20);
    });
    expect(apiMock.getVideoCache).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Live syncing')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4050);
    });
    expect(apiMock.getVideoCache).toHaveBeenCalledTimes(2);
  });
});

describe('DriveConnectorCard', () => {
  it('renders Google Drive usageBytes / limitBytes quota when drive.quota is present', () => {
    render(
      <DriveConnectorCard
        drive={{
          status: 'CONNECTED',
          mode: 'OAuth 2.0 Workspace Token',
          account: 'organizer@sasi.ac.in',
          rootFolder: 'ELITE_PORTAL_ROOT',
          cacheEntriesCount: 12,
          recentCache: [],
          quota: {
            limitBytes: 15 * 1024 * 1024 * 1024,
            usageBytes: 3 * 1024 * 1024 * 1024,
            usageInDriveBytes: 2.5 * 1024 * 1024 * 1024,
            availableBytes: 12 * 1024 * 1024 * 1024,
          },
        }}
        system={{ uptimeSec: 7200, memoryUsedMb: 128 }}
        syncingPermissions={false}
        clearingCache={false}
        onSyncPermissions={vi.fn()}
        onClearCache={vi.fn()}
      />,
    );

    expect(screen.getByText('Google Drive Account Quota')).toBeInTheDocument();
    expect(screen.getByText('3.00 GB')).toBeInTheDocument();
    expect(screen.getByText(/15\.00 GB \(20%\)/)).toBeInTheDocument();
    expect(screen.getByText('Available: 12.00 GB')).toBeInTheDocument();
  });
});
