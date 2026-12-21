import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { StudentSession } from '@/shared/types';
import { profileApi } from '@/features/profile/api';
import { authApi } from '@/features/auth/api';
import { SESSION_QUERY_KEY, clearPersistedQueryCache } from '@/shared/lib/queryClient';
import {
  TOKEN_STORAGE_KEY,
  bootstrapToken,
  classifySessionFailure,
} from '@/shared/utils/sessionBootstrap';

interface SessionContextValue {
  session: StudentSession | null;
  authChecking: boolean;
  sessionError: string | null;
  retrySessionCheck: () => void;
  logout: () => Promise<void>;
  /**
   * Patches the cached session so a change made inside a portal page (an
   * uploaded profile photo, for example) is reflected immediately in the header
   * avatar instead of only after the next login.
   */
  setPhoto: (photoUrl: string | null) => void;
}

const SessionContext = createContext<SessionContextValue>({
  session: null,
  authChecking: false,
  sessionError: null,
  retrySessionCheck: () => {},
  logout: async () => {},
  setPhoto: () => {},
});

const COMPLETION_STORAGE_PREFIX = 'elite:completion:';

function clearCompletionStorageKeys(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(COMPLETION_STORAGE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // Non-fatal
  }
}

/**
 * Owns the single `/me` verification for the whole app.
 *
 * This was previously local state inside `AuthWrapper`, which meant only the
 * routes could read it. `VideoPage` and `EventDetailPage` each issued their own
 * identical `getMe()` on mount, so a single visit to the portal fetched the
 * student three times. Hoisting it here makes the response the one cached copy
 * of the student that any page can read.
 *
 * The student now lives in the React Query cache under `SESSION_QUERY_KEY`
 * rather than in local state, so `session` and the header avatar read from one
 * place, and a sign-out can destroy the data along with the token. What the
 * cache does not change is the order of operations: the token is still
 * bootstrapped synchronously during this provider's initialisation, and the
 * decision to ask the server anything is still made before the first render.
 */
export const SessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();

  const purgePrivateCache = useCallback(() => {
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'public' });
    clearCompletionStorageKeys();
    clearPersistedQueryCache();
  }, [queryClient]);

  // Synchronously bootstrap token from URL if returning from Google OAuth redirect,
  // persisting it immediately into storage before any child routes mount or navigate.
  // `bootstrapToken()` is called for that side effect alone; `hasStoredToken()` then
  // reads the storage it has just written, so a token arriving straight from Google
  // counts as present. With no stored token there is definitively nothing to verify,
  // so nothing is requested and nothing is waited for — the branch that lets a
  // signed-out visitor paint a public page without a network round trip.
  //
  // Both reads happen in a state initialiser, never in an effect, so `enabled` is
  // already final on the first render. An effect would leave one render in which
  // `authChecking` is wrong and a public page flashes a loader it is not waiting for.
  const [verifyEnabled, setVerifyEnabled] = useState(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/sub-admin')) {
      // /sub-admin owns its own admin SSO #token= fragment; do not store it as a student token.
      return false;
    }
    const hadUrlToken =
      typeof window !== 'undefined' &&
      Boolean(
        new URLSearchParams(window.location.hash.replace(/^#/, '')).get('token') ||
          new URLSearchParams(window.location.search).get('token'),
      );
    const result = bootstrapToken();
    if (hadUrlToken) {
      // Fresh OAuth callback token: discard any previous cached session/queries
      // so the newly authenticated student is verified cleanly.
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'public' });
      clearCompletionStorageKeys();
      clearPersistedQueryCache();
    }
    return result.needsVerification;
  });

  const { data, error, isPending, refetch } = useQuery<StudentSession | null>({
    queryKey: SESSION_QUERY_KEY,
    queryFn: async () => ({ student: (await profileApi.getMe()).student }),
    enabled: verifyEnabled,
    // A 401 is a sign-out, not a hiccup. React Query retries three times by default,
    // which would triple the `/me` call on every signed-out visit and hold the student
    // on the loader for seconds before they are signed out. `classifySessionFailure`
    // below is the only thing allowed to decide what a rejection means.
    retry: false,
    // Re-verify `/me` at most once per minute in the background when mounted,
    // and never refetch on window/DevTools focus to avoid tab-switch reloads.
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const session = data ?? null;
  const failure = error ? classifySessionFailure(error) : null;
  const unauthorized = failure?.kind === 'unauthorized';
  // Derived rather than stored, so the retry screen appears in the same render as
  // the rejection instead of one commit later. Only a non-auth failure has a
  // message: a 401 has nothing to report, it is a signed-out visitor.
  const sessionError = failure?.kind === 'unavailable' ? failure.message : null;
  // Block the shell only when we have no hydrated session yet (first login / cold cache).
  const authChecking = verifyEnabled && !session && isPending;

  useEffect(() => {
    if (!error) return;
    if (unauthorized) {
      // A 401/403 means the token is dead, not that the check failed. Drop it,
      // purge all non-public queries, and write the signed-out state into the
      // cache so nothing re-asks `/me` or leaks private student state.
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      purgePrivateCache();
      queryClient.setQueryData<StudentSession | null>(SESSION_QUERY_KEY, null);
      setVerifyEnabled(false);
    }
  }, [error, unauthorized, queryClient, purgePrivateCache]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleSessionExpired = () => {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      purgePrivateCache();
      queryClient.setQueryData<StudentSession | null>(SESSION_QUERY_KEY, null);
      setVerifyEnabled(false);
    };
    window.addEventListener('elite-session-expired', handleSessionExpired);
    return () => window.removeEventListener('elite-session-expired', handleSessionExpired);
  }, [queryClient, purgePrivateCache]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorage = (e: StorageEvent) => {
      if (e.storageArea && e.storageArea !== window.localStorage) return;
      if (e.key !== null && e.key !== TOKEN_STORAGE_KEY) return;

      if (e.newValue === null || e.newValue === '') {
        purgePrivateCache();
        queryClient.setQueryData<StudentSession | null>(SESSION_QUERY_KEY, null);
        setVerifyEnabled(false);
        return;
      }

      if (e.newValue !== e.oldValue) {
        purgePrivateCache();
        setVerifyEnabled(true);
        void refetch();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [queryClient, purgePrivateCache, refetch]);

  const handlePhotoChange = useCallback(
    (photoUrl: string | null) => {
      // Written through the cache, so the header avatar reflects an upload made on a
      // portal page in the same render instead of only after the next login.
      queryClient.setQueryData<StudentSession | null>(SESSION_QUERY_KEY, (prev) =>
        prev ? { ...prev, student: { ...prev.student, photoUrl: photoUrl ?? undefined } } : prev,
      );
    },
    [queryClient],
  );

  const retrySessionCheck = useCallback(() => {
    // Nothing to reset by hand: `sessionError` is derived from the query, and
    // starting a fetch clears the error it was derived from.
    void refetch();
  }, [refetch]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Non-fatal: local session cleanup must proceed even if network fails
    }
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setVerifyEnabled(false);
    // A sign-out destroys every cached entry, not just the token. Anything a signed-in
    // student's browser holds about that student — the session above, and whatever the
    // pages cache from here on — must not outlive the credential. Public data is simply
    // re-fetched by the page that shows it, which is cheaper than leaking.
    //
    // Dropping the cache also clears `sessionError`, so a logout after a failed
    // verification cannot leave the "Unable to verify your session" screen showing for
    // a visitor who is now signed out.
    queryClient.removeQueries();
    clearCompletionStorageKeys();
    clearPersistedQueryCache();
  }, [queryClient]);

  const value = useMemo(
    () => ({
      session,
      authChecking,
      sessionError,
      retrySessionCheck,
      logout,
      setPhoto: handlePhotoChange,
    }),
    [session, authChecking, sessionError, retrySessionCheck, logout, handlePhotoChange],
  );

  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  );
};

export const useSession = () => useContext(SessionContext);
