import { createElement, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  getGithubStatus: vi.fn(),
  connectGithub: vi.fn(),
  syncGithub: vi.fn(),
  disconnectGithub: vi.fn(),
  updateShowcase: vi.fn(),
  updateSkillShowcase: vi.fn(),
}));
vi.mock('../api', () => ({ githubApi: apiMock }));
vi.mock('@/shared/ui/Toast', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('@/shared/ui/ConfirmDialog', () => ({ useConfirm: () => vi.fn().mockResolvedValue(true) }));

import { createQueryClient, ONBOARDING_QUERY_KEY } from '@/shared/lib/queryClient';
import { githubKeys, useGithub } from './useGithub';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useGithub reconnect & OAuth callback handling', () => {
  it('forces a fresh fetch when returning with ?connected=1 even if disconnected state is cached', async () => {
    const client = createQueryClient();
    client.setQueryData(githubKeys.status(), {
      connected: false,
      account: null,
      repos: [],
      showcase: [],
      skills: [],
    });

    apiMock.getGithubStatus.mockResolvedValue({
      connected: true,
      account: {
        id: 'acc-1',
        login: 'student-dev',
        syncStatus: 'QUEUED',
        lastSyncedAt: null,
        publicReposCount: 0,
        totalStarsCount: 0,
      },
      repos: [],
      showcase: [],
      skills: [],
    });

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        QueryClientProvider,
        { client },
        createElement(MemoryRouter, { initialEntries: ['/github?connected=1'] }, children),
      );

    const { result } = renderHook(() => useGithub(), { wrapper });

    await waitFor(() => expect(result.current.statusData?.connected).toBe(true));
    expect(apiMock.getGithubStatus).toHaveBeenCalled();
    expect(result.current.statusData?.account?.login).toBe('student-dev');
    expect(result.current.isSyncActive).toBe(true);
  });

  it('invalidates ONBOARDING_QUERY_KEY (["student", "onboarding"]) on disconnect', async () => {
    const client = createQueryClient();
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    apiMock.getGithubStatus.mockResolvedValue({
      connected: true,
      account: {
        id: 'acc-1',
        login: 'student-dev',
        syncStatus: 'IDLE',
        lastSyncedAt: '2026-12-15T10:00:00.000Z',
        publicReposCount: 2,
        totalStarsCount: 5,
      },
      repos: [],
      showcase: [],
      skills: [],
    });
    apiMock.disconnectGithub.mockResolvedValue({ success: true });

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        QueryClientProvider,
        { client },
        createElement(MemoryRouter, { initialEntries: ['/github'] }, children),
      );

    const { result } = renderHook(() => useGithub(), { wrapper });
    await waitFor(() => expect(result.current.statusData?.connected).toBe(true));

    await result.current.handleDisconnect();

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ONBOARDING_QUERY_KEY });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['profile'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
  });
});
