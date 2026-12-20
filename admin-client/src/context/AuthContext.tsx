import React, { useCallback, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminUser } from '@/shared/types';
import { authApi, ApiError, clearAdminSsoToken, consumeFreshAdminSsoToken } from '@/shared/api';
import { ADMIN_SESSION_QUERY_KEY, clearPersistedQueryCache } from '@/shared/lib/queryClient';
import { useTheme } from './ThemeContext';

export interface AuthContextValue {
  user: AdminUser | null;
  authChecking: boolean;
  authError: string | null;
  completeLogin: (user: AdminUser) => void;
  logout: () => Promise<void>;
  retryAuthCheck: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export const useAuth = (): AuthContextValue => {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export const useOptionalAuth = (): AuthContextValue | null => {
  return React.useContext(AuthContext);
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const { setAdminUser } = useTheme();

  useState(() => {
    if (consumeFreshAdminSsoToken()) {
      // Fresh Google SSO #token= arrived: discard any prior cached session or queries
      // so /admin/me runs fresh and ProtectedLayout waits instead of redirecting to /login.
      queryClient.removeQueries();
      clearPersistedQueryCache();
    }
    return null;
  });

  const { data, error, isPending, refetch } = useQuery<AdminUser | null>({
    queryKey: ADMIN_SESSION_QUERY_KEY,
    queryFn: async () => {
      const res = await authApi.getMe();
      return res.authenticated && res.user ? res.user : null;
    },
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const user = data ?? null;
  const errorStatus = error instanceof ApiError ? error.status : (error as { status?: number } | null)?.status ?? null;
  const unauthorized = errorStatus === 401 || errorStatus === 403;
  const authError =
    !user && error && !unauthorized
      ? errorStatus
        ? `Could not reach the server (HTTP ${errorStatus}). Please retry.`
        : 'Could not reach the server. Please check your connection and retry.'
      : null;
  // Block the shell only on a cold load with no cached session snapshot.
  const authChecking = !user && isPending;

  useEffect(() => {
    setAdminUser(user);
  }, [user, setAdminUser]);

  useEffect(() => {
    if (error && unauthorized) {
      clearAdminSsoToken();
      queryClient.setQueryData<AdminUser | null>(ADMIN_SESSION_QUERY_KEY, null);
      clearPersistedQueryCache();
    }
  }, [error, unauthorized, queryClient]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleExpired = () => {
      clearAdminSsoToken();
      queryClient.setQueryData<AdminUser | null>(ADMIN_SESSION_QUERY_KEY, null);
      clearPersistedQueryCache();
    };
    window.addEventListener('admin-session-expired', handleExpired);
    return () => window.removeEventListener('admin-session-expired', handleExpired);
  }, [queryClient]);

  const retryAuthCheck = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const completeLogin = useCallback(
    (newUser: AdminUser) => {
      queryClient.setQueryData<AdminUser | null>(ADMIN_SESSION_QUERY_KEY, newUser);
      setAdminUser(newUser);
    },
    [queryClient, setAdminUser],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch (err) {
      console.error('Logout failed', err);
    } finally {
      queryClient.removeQueries();
      clearPersistedQueryCache();
      setAdminUser(null);
    }
  }, [queryClient, setAdminUser]);

  return (
    <AuthContext.Provider value={{ user, authChecking, authError, completeLogin, logout, retryAuthCheck }}>
      {children}
    </AuthContext.Provider>
  );
};
