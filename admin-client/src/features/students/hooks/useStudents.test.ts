import { createElement, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  getStudentIndex: vi.fn(),
  getStudentsExportUrl: vi.fn(() => '/admin/api/students/export?eventId=synthetic-event'),
}));
vi.mock('../api/index', () => ({ studentsApi: apiMock }));

import { createQueryClient } from '@/shared/lib/queryClient';
import {
  getStudentsIndexQueryKey,
  patchCachedStudentIndex,
  useStudents,
} from './useStudents';
import type { AdminStudentIndexResponse } from '../types';

const indexPayload: AdminStudentIndexResponse = {
  eventId: 'synthetic-event',
  data: [
    {
      id: 'student-1',
      rollNo: 'S001',
      name: 'Synthetic Student',
      year: 3,
      section: 'A',
      branch: 'CSE',
      hasUploaded: true,
      video: { status: 'PENDING', isPublic: false },
      submission: null,
    },
    {
      id: 'student-2',
      rollNo: 'S002',
      name: 'Other Learner',
      year: 2,
      section: 'B',
      branch: 'IT',
      hasUploaded: false,
      video: null,
      submission: null,
    },
  ],
};

const withFreshClient = (client = createQueryClient()) => {
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
};

const params = {
  eventId: 'synthetic-event',
  page: 1,
  search: '  synthetic  ',
  year: '3',
  section: 'A',
  uploaded: 'yes',
};

beforeEach(() => {
  apiMock.getStudentIndex.mockReset();
  apiMock.getStudentsExportUrl.mockClear();
});

describe('useStudents', () => {
  it('loads the cached student index once and filters/paginates in memory', async () => {
    apiMock.getStudentIndex.mockResolvedValue(indexPayload);

    const client = createQueryClient();
    const wrapper = withFreshClient(client);
    const { result, rerender } = renderHook(
      ({ p }) => useStudents(p),
      { initialProps: { p: params }, wrapper },
    );

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(apiMock.getStudentIndex).toHaveBeenCalledTimes(1);
    expect(apiMock.getStudentIndex).toHaveBeenCalledWith('synthetic-event', expect.any(AbortSignal));
    expect(result.current.data?.data).toHaveLength(1);
    expect(result.current.data?.data[0].id).toBe('student-1');
    expect(result.current.data?.pagination).toEqual({
      page: 1,
      limit: 25,
      total: 1,
      totalPages: 1,
      rosterTotal: 2,
    });
    expect(result.current.exportUrl).toContain('synthetic-event');

    // Switching filters locally should NOT fire another API request
    rerender({
      p: { eventId: 'synthetic-event', page: 1, search: '', year: '2', section: 'B', uploaded: 'no' },
    });
    expect(result.current.data?.data).toHaveLength(1);
    expect(result.current.data?.data[0].id).toBe('student-2');
    expect(apiMock.getStudentIndex).toHaveBeenCalledTimes(1);
  });

  it('patches cached student rows in-place via patchCachedStudentIndex', async () => {
    const client = createQueryClient();
    client.setQueryData(getStudentsIndexQueryKey('synthetic-event'), indexPayload);

    patchCachedStudentIndex(
      client,
      (s) => s.id === 'student-1',
      (s) => ({ ...s, video: { status: 'APPROVED', isPublic: true } }),
    );

    const updated = client.getQueryData<AdminStudentIndexResponse>(
      getStudentsIndexQueryKey('synthetic-event'),
    );
    expect(updated?.data[0].video).toEqual({ status: 'APPROVED', isPublic: true });
    expect(updated?.data[1].video).toBeNull();
  });

  it('surfaces a friendly error and no roster when the request fails', async () => {
    apiMock.getStudentIndex.mockRejectedValue(new Error('offline'));

    const { result } = renderHook(
      () => useStudents({ ...params, search: 'failure-case', uploaded: 'no' }),
      { wrapper: withFreshClient() },
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toBeNull();
    expect(result.current.error).toBe('Couldn’t reach the server. Please try again.');
  });
});
