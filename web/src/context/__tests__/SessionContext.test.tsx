import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SessionProvider, useSession } from '../SessionContext';
import {
  CACHE_STORAGE_KEY,
  PUBLIC_VIDEOS_QUERY_KEY,
  SESSION_QUERY_KEY,
} from '@/shared/lib/queryClient';
import { TOKEN_STORAGE_KEY } from '@/shared/utils/sessionBootstrap';
import { profileApi } from '@/features/profile/api';
import { authApi } from '@/features/auth/api';
import type { StudentProfile } from '@/shared/types';

function makeStudent(overrides: Partial<StudentProfile> = {}): StudentProfile {
  return {
    id: 'student-1',
    rollNo: '24IT0001',
    name: 'Test Student',
    email: '24it0001@sasi.ac.in',
    year: 2,
    section: 'A',
    branch: 'IT',
    skills: [],
    status: 'ACTIVE',
    onboardingStatus: 'COMPLETED',
    ...overrides,
  };
}

const SessionProbe: React.FC = () => {
  const { session, authChecking, sessionError, logout } = useSession();
  return (
    <div>
      <div data-testid="student-name">{session?.student.name ?? 'none'}</div>
      <div data-testid="auth-checking">{String(authChecking)}</div>
      <div data-testid="session-error">{sessionError ?? 'none'}</div>
      <button type="button" onClick={() => void logout()}>
        logout
      </button>
    </div>
  );
};

function createTestClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
}

describe('SessionContext cache isolation and cross-tab sync', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('purges non-public queries, completion keys, and persisted cache on 401 while keeping public queries', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'expired-jwt');
    localStorage.setItem('elite:completion:24IT0001', '85');
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify({ timestamp: Date.now(), clientState: { queries: [] } }));

    vi.spyOn(profileApi, 'getMe').mockRejectedValue({ response: { status: 401 } });

    const client = createTestClient();
    client.setQueryData(['student', 'dashboard'], { secret: 'student-data' });
    client.setQueryData(PUBLIC_VIDEOS_QUERY_KEY, [{ id: 'pub-1' }]);

    render(
      <QueryClientProvider client={client}>
        <SessionProvider>
          <SessionProbe />
        </SessionProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    });

    expect(screen.getByTestId('student-name')).toHaveTextContent('none');
    expect(client.getQueryData(['student', 'dashboard'])).toBeUndefined();
    expect(client.getQueryData(SESSION_QUERY_KEY)).toBeNull();
    expect(client.getQueryData(PUBLIC_VIDEOS_QUERY_KEY)).toEqual([{ id: 'pub-1' }]);
    expect(localStorage.getItem('elite:completion:24IT0001')).toBeNull();
    expect(localStorage.getItem(CACHE_STORAGE_KEY)).toBeNull();
  });

  it('purges non-public queries, completion keys, and persisted cache on elite-session-expired', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-jwt');
    localStorage.setItem('elite:completion:24IT0001', '90');
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify({ timestamp: Date.now(), clientState: { queries: [] } }));

    vi.spyOn(profileApi, 'getMe').mockResolvedValue({ student: makeStudent({ name: 'Alice' }) });

    const client = createTestClient();
    client.setQueryData(['student', 'portfolio'], { projects: ['p1'] });
    client.setQueryData(PUBLIC_VIDEOS_QUERY_KEY, [{ id: 'pub-1' }]);

    render(
      <QueryClientProvider client={client}>
        <SessionProvider>
          <SessionProbe />
        </SessionProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('student-name')).toHaveTextContent('Alice');
    });

    act(() => {
      window.dispatchEvent(new CustomEvent('elite-session-expired'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('student-name')).toHaveTextContent('none');
    });

    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem('elite:completion:24IT0001')).toBeNull();
    expect(localStorage.getItem(CACHE_STORAGE_KEY)).toBeNull();
    expect(client.getQueryData(['student', 'portfolio'])).toBeUndefined();
    expect(client.getQueryData(SESSION_QUERY_KEY)).toBeNull();
    expect(client.getQueryData(PUBLIC_VIDEOS_QUERY_KEY)).toEqual([{ id: 'pub-1' }]);
  });

  it('clears elite:completion:* keys and persisted cache on logout', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-jwt');
    localStorage.setItem('elite:completion:24IT0001', '100');
    localStorage.setItem('elite:completion:other', '50');
    localStorage.setItem('unrelated-pref', 'keep');
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify({ timestamp: Date.now(), clientState: { queries: [] } }));

    vi.spyOn(profileApi, 'getMe').mockResolvedValue({ student: makeStudent({ name: 'Alice' }) });
    vi.spyOn(authApi, 'logout').mockResolvedValue({ success: true });

    const client = createTestClient();

    render(
      <QueryClientProvider client={client}>
        <SessionProvider>
          <SessionProbe />
        </SessionProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('student-name')).toHaveTextContent('Alice');
    });

    await act(async () => {
      screen.getByRole('button', { name: 'logout' }).click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('student-name')).toHaveTextContent('none');
    });

    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem('elite:completion:24IT0001')).toBeNull();
    expect(localStorage.getItem('elite:completion:other')).toBeNull();
    expect(localStorage.getItem('unrelated-pref')).toBe('keep');
    expect(localStorage.getItem(CACHE_STORAGE_KEY)).toBeNull();
  });

  it('clears non-public queries and signs out when another tab removes student_token via storage event', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'tab-a-jwt');
    localStorage.setItem('elite:completion:24IT0001', '75');
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify({ timestamp: Date.now(), clientState: { queries: [] } }));

    vi.spyOn(profileApi, 'getMe').mockResolvedValue({ student: makeStudent({ name: 'Alice' }) });

    const client = createTestClient();
    client.setQueryData(['student', 'notifications'], { unread: 3 });
    client.setQueryData(PUBLIC_VIDEOS_QUERY_KEY, [{ id: 'pub-1' }]);

    render(
      <QueryClientProvider client={client}>
        <SessionProvider>
          <SessionProbe />
        </SessionProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('student-name')).toHaveTextContent('Alice');
    });

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: TOKEN_STORAGE_KEY,
          oldValue: 'tab-a-jwt',
          newValue: null,
        }),
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId('student-name')).toHaveTextContent('none');
    });

    expect(client.getQueryData(['student', 'notifications'])).toBeUndefined();
    expect(client.getQueryData(SESSION_QUERY_KEY)).toBeNull();
    expect(client.getQueryData(PUBLIC_VIDEOS_QUERY_KEY)).toEqual([{ id: 'pub-1' }]);
    expect(localStorage.getItem('elite:completion:24IT0001')).toBeNull();
    expect(localStorage.getItem(CACHE_STORAGE_KEY)).toBeNull();
  });

  it('purges stale non-public queries and refetches session when another tab swaps student_token', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'student-a-jwt');
    localStorage.setItem('elite:completion:24IT0001', '75');
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify({ timestamp: Date.now(), clientState: { queries: [] } }));

    const getMeSpy = vi
      .spyOn(profileApi, 'getMe')
      .mockResolvedValueOnce({ student: makeStudent({ id: 's1', rollNo: '24IT0001', name: 'Alice' }) })
      .mockResolvedValueOnce({ student: makeStudent({ id: 's2', rollNo: '24IT0002', name: 'Bob' }) });

    const client = createTestClient();
    client.setQueryData(['student', 'dashboard'], { owner: 'Alice' });
    client.setQueryData(PUBLIC_VIDEOS_QUERY_KEY, [{ id: 'pub-1' }]);

    render(
      <QueryClientProvider client={client}>
        <SessionProvider>
          <SessionProbe />
        </SessionProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('student-name')).toHaveTextContent('Alice');
    });

    act(() => {
      localStorage.setItem(TOKEN_STORAGE_KEY, 'student-b-jwt');
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: TOKEN_STORAGE_KEY,
          oldValue: 'student-a-jwt',
          newValue: 'student-b-jwt',
        }),
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId('student-name')).toHaveTextContent('Bob');
    });

    expect(getMeSpy).toHaveBeenCalledTimes(2);
    expect(client.getQueryData(['student', 'dashboard'])).toBeUndefined();
    expect(client.getQueryData(PUBLIC_VIDEOS_QUERY_KEY)).toEqual([{ id: 'pub-1' }]);
    expect(localStorage.getItem('elite:completion:24IT0001')).toBeNull();
  });
});
