import { createElement, type FormEvent, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const profileApiMock = vi.hoisted(() => ({
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
  uploadProfilePhoto: vi.fn(),
  deleteProfilePhoto: vi.fn(),
}));

vi.mock('../api', () => ({ profileApi: profileApiMock }));
vi.mock('@/shared/ui/Toast', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('@/shared/ui/ConfirmDialog', () => ({ useConfirm: () => vi.fn().mockResolvedValue(true) }));

import { createQueryClient, ONBOARDING_QUERY_KEY, SESSION_QUERY_KEY } from '@/shared/lib/queryClient';
import { profileKeys } from './useProfile';
import { useEditProfile } from './useEditProfile';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useEditProfile cross-feature cache invalidation', () => {
  it('invalidates codechef, onboarding, session, overview, and dashboard when saving profile links', async () => {
    const baseProfile = {
      id: 'stu-1',
      name: 'Alice',
      rollNo: '24XX1A1201',
      email: 'alice@college.edu',
      biography: 'Builder',
      githubUrl: 'https://github.com/alice',
      codechefUrl: '',
    };

    profileApiMock.getProfile.mockResolvedValue(baseProfile);
    profileApiMock.updateProfile.mockResolvedValue({
      ...baseProfile,
      codechefUrl: 'https://www.codechef.com/users/alice_cc',
    });

    const client = createQueryClient();
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    const { result } = renderHook(() => useEditProfile(), { wrapper });
    await waitFor(() => expect(result.current.profile?.id).toBe('stu-1'));

    act(() => {
      result.current.setCodechefUrl('https://www.codechef.com/users/alice_cc');
    });

    await act(async () => {
      await result.current.handleSave({ preventDefault: vi.fn() } as unknown as FormEvent);
    });

    expect(profileApiMock.updateProfile).toHaveBeenCalled();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: profileKeys.overview() });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: SESSION_QUERY_KEY });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ONBOARDING_QUERY_KEY });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['codechef'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['github'] });
  });

  it('persists cleared social links as empty strings and tracks isDirty', async () => {
    const baseProfile = {
      id: 'stu-2',
      name: 'Bob',
      rollNo: '24XX1A1202',
      email: 'bob@college.edu',
      bio: 'Hello',
      specialQualities: '',
      githubUrl: 'https://github.com/bob',
      linkedinUrl: 'https://www.linkedin.com/in/bob',
      leetcodeUrl: '',
      codechefUrl: '',
      hackerrankUrl: '',
      codeforcesUrl: '',
      portfolioUrl: '',
    };

    profileApiMock.getProfile.mockResolvedValue(baseProfile);
    profileApiMock.updateProfile.mockResolvedValue({
      ...baseProfile,
      githubUrl: '',
    });

    const client = createQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    const { result } = renderHook(() => useEditProfile(), { wrapper });
    await waitFor(() => expect(result.current.profile?.id).toBe('stu-2'));

    expect(result.current.isDirty).toBe(false);

    act(() => {
      result.current.setGithubUrl('');
    });

    expect(result.current.isDirty).toBe(true);

    await act(async () => {
      await result.current.handleSave({ preventDefault: vi.fn() } as unknown as FormEvent);
    });

    expect(profileApiMock.updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        githubUrl: '',
        linkedinUrl: 'https://www.linkedin.com/in/bob',
      }),
    );
    expect(result.current.isDirty).toBe(false);
  });
});
