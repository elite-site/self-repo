import { createElement, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const moderationApiMock = vi.hoisted(() => ({
  moderationDecision: vi.fn(),
  setModerationVisibility: vi.fn(),
  deleteModerationItem: vi.fn(),
}));
vi.mock('../api/index', () => ({ moderationApi: moderationApiMock }));

import { createQueryClient } from '@/shared/lib/queryClient';
import { getStudentsIndexQueryKey, type AdminStudentIndexResponse } from '@/features/students';
import {
  useDeleteModerationItemMutation,
  useModerationDecisionMutation,
  useModerationVisibilityMutation,
} from './useModerationActions';
import type { UnifiedModerationItem } from '../types';

const MODERATION_ITEMS_KEY = ['admin', 'moderation', 'items'] as const;

const seedQueue: UnifiedModerationItem[] = [
  {
    id: 'vid-1',
    type: 'videos',
    itemType: 'video',
    studentId: 'stu-1',
    studentName: 'Aarav',
    studentRoll: 'S001',
    title: 'Intro Video',
    status: 'PENDING',
    submittedAt: '2026-09-01T10:00:00.000Z',
    isPublic: false,
  },
];

const seedIndex: AdminStudentIndexResponse = {
  eventId: 'self-introduction-2026',
  data: [
    {
      id: 'stu-1',
      rollNo: 'S001',
      name: 'Aarav',
      year: 3,
      section: 'A',
      branch: 'IT',
      hasUploaded: true,
      video: { status: 'PENDING', isPublic: false },
      submission: null,
    },
  ],
};

beforeEach(() => {
  moderationApiMock.moderationDecision.mockReset().mockResolvedValue({ success: true });
  moderationApiMock.setModerationVisibility.mockReset().mockResolvedValue({ success: true });
  moderationApiMock.deleteModerationItem.mockReset().mockResolvedValue({ success: true });
});

describe('useModerationActions in-place cache updates', () => {
  it('patches moderation queue and student index on approve without invalidating queries', async () => {
    const client = createQueryClient();
    client.setQueryData(MODERATION_ITEMS_KEY, seedQueue);
    client.setQueryData(getStudentsIndexQueryKey('self-introduction-2026'), seedIndex);
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    const { result } = renderHook(() => useModerationDecisionMutation(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        type: 'videos',
        id: 'vid-1',
        data: { action: 'approve', publish: true, approvalNote: 'Great!' },
      });
    });

    expect(invalidateSpy).not.toHaveBeenCalled();

    const updatedQueue = client.getQueryData<UnifiedModerationItem[]>(MODERATION_ITEMS_KEY);
    expect(updatedQueue?.[0]).toMatchObject({ status: 'APPROVED', isPublic: true, reviewNote: 'Great!' });

    const updatedIndex = client.getQueryData<AdminStudentIndexResponse>(
      getStudentsIndexQueryKey('self-introduction-2026'),
    );
    expect(updatedIndex?.data[0].video).toEqual({ status: 'APPROVED', isPublic: true });
  });

  it('patches visibility in-place on both caches', async () => {
    const client = createQueryClient();
    client.setQueryData(MODERATION_ITEMS_KEY, seedQueue);
    client.setQueryData(getStudentsIndexQueryKey('self-introduction-2026'), seedIndex);

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    const { result } = renderHook(() => useModerationVisibilityMutation(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ type: 'videos', id: 'vid-1', isPublic: true });
    });

    expect(client.getQueryData<UnifiedModerationItem[]>(MODERATION_ITEMS_KEY)?.[0].isPublic).toBe(true);
    expect(
      client.getQueryData<AdminStudentIndexResponse>(getStudentsIndexQueryKey('self-introduction-2026'))?.data[0].video,
    ).toEqual({ status: 'PENDING', isPublic: true });
  });

  it('removes deleted video from queue and clears student index video state', async () => {
    const client = createQueryClient();
    client.setQueryData(MODERATION_ITEMS_KEY, seedQueue);
    client.setQueryData(getStudentsIndexQueryKey('self-introduction-2026'), seedIndex);

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    const { result } = renderHook(() => useDeleteModerationItemMutation(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ type: 'videos', id: 'vid-1' });
    });

    expect(client.getQueryData<UnifiedModerationItem[]>(MODERATION_ITEMS_KEY)).toEqual([]);
    const student = client.getQueryData<AdminStudentIndexResponse>(
      getStudentsIndexQueryKey('self-introduction-2026'),
    )?.data[0];
    expect(student?.video).toBeNull();
    expect(student?.hasUploaded).toBe(false);
  });
});
