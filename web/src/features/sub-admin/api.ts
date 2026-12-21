import type {
  SubAdminAnalytics,
  SubAdminAnnouncement,
  SubAdminHomeData,
  SubAdminModerationItem,
  SubAdminSession,
  SubAdminVotingCampaign,
} from './types';
import { isAllowedSubAdminRole } from './types';

interface RawAdminMe {
  userId?: string;
  id?: string;
  username?: string | null;
  email?: string | null;
  role?: string | null;
  user?: RawAdminMe;
}

const ADMIN_TOKEN_STORAGE_KEY = 'elite_admin_sso_token';

export function getStoredAdminToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function getAdminAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json', ...extra };
  const token = getStoredAdminToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function clearStoredAdminToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

function parseMe(data: RawAdminMe): SubAdminSession | null {
  const candidate = data?.user ?? data;
  if (!isAllowedSubAdminRole(candidate?.role)) return null;
  const userId = candidate.userId || candidate.id;
  if (!userId) return null;
  return {
    userId,
    username: candidate.username ?? null,
    email: candidate.email ?? null,
    role: candidate.role,
  };
}

function consumeSubAdminSsoToken(): boolean {
  if (typeof window === 'undefined' || !window.location.hash) return false;
  const hash = window.location.hash.slice(1);
  if (!hash) return false;
  const params = new URLSearchParams(hash);
  const token = params.get('token');
  if (!token) return false;
  try {
    window.localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
  } catch {
    return false;
  }
  params.delete('token');
  const nextHash = params.toString();
  const nextUrl = `${window.location.pathname}${window.location.search}${nextHash ? `#${nextHash}` : ''}`;
  window.history.replaceState({}, '', nextUrl);
  return true;
}

export const subAdminApi = {
  async getSession(): Promise<{ session: SubAdminSession | null; forbidden: boolean }> {
    consumeSubAdminSsoToken();
    const res = await fetch('/admin/me', {
      method: 'GET',
      credentials: 'include',
      headers: getAdminAuthHeaders(),
    });
    if (res.status === 401 || res.status === 403) {
      clearStoredAdminToken();
      return { session: null, forbidden: false };
    }
    if (!res.ok) {
      return { session: null, forbidden: false };
    }
    const raw = (await res.json()) as RawAdminMe;
    const session = parseMe(raw);
    if (!session) {
      // Signed in as a non-sub-admin role (e.g. SUPER_ADMIN / ADMIN) — block here.
      return { session: null, forbidden: true };
    }
    return { session, forbidden: false };
  },

  async loginWithEmail(email: string, password: string): Promise<SubAdminSession> {
    const res = await fetch('/admin/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase(), username: email.trim().toLowerCase(), password }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || data?.error || 'Invalid email or password.');
    }

    const session = parseMe(data?.user ?? data);
    if (!session) {
      // Immediately clear the session cookie if this account is not a sub-admin role.
      await fetch('/admin/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
      clearStoredAdminToken();
      throw new Error('Only authorized sub-admin email accounts can sign in here.');
    }

    return session;
  },

  async logout(): Promise<void> {
    clearStoredAdminToken();
    await fetch('/admin/logout', { method: 'POST', credentials: 'include' });
  },

  async getHome(): Promise<SubAdminHomeData> {
    const res = await fetch('/admin/api/me/home', {
      method: 'GET',
      credentials: 'include',
      headers: getAdminAuthHeaders(),
    });
    if (!res.ok) {
      throw new Error('Unable to load your workspace data.');
    }
    return (await res.json()) as SubAdminHomeData;
  },

  async getModerationItems(type: string = 'all', status: string = 'ALL'): Promise<SubAdminModerationItem[]> {
    const params = new URLSearchParams({ type, status });
    const res = await fetch(`/admin/api/moderation?${params.toString()}`, {
      method: 'GET',
      credentials: 'include',
      headers: getAdminAuthHeaders(),
    });
    if (!res.ok) throw new Error('Unable to load review queue.');
    const data = await res.json();
    return Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
  },

  async decideModeration(
    type: string,
    id: string,
    action: 'approve' | 'reject' | 'hide' | 'request-changes',
    reviewNote?: string,
  ): Promise<void> {
    const url =
      action === 'request-changes'
        ? `/admin/api/moderation/${encodeURIComponent(type)}/${encodeURIComponent(id)}/request-changes`
        : `/admin/api/portal/moderation/${encodeURIComponent(type)}/${encodeURIComponent(id)}/${action}`;
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(reviewNote ? { reason: reviewNote, reviewNote, note: reviewNote } : {}),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || 'Unable to update review status.');
    }
  },

  async rateSubmission(id: string, rating: 'GOOD' | 'AVERAGE' | 'POOR'): Promise<void> {
    const res = await fetch(`/admin/api/submissions/${encodeURIComponent(id)}/rating`, {
      method: 'PATCH',
      credentials: 'include',
      headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ rating }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || 'Unable to save rating.');
    }
  },

  async getAnalytics(): Promise<SubAdminAnalytics> {
    const res = await fetch('/admin/api/portal/analytics', {
      method: 'GET',
      credentials: 'include',
      headers: getAdminAuthHeaders(),
    });
    if (!res.ok) throw new Error('Unable to load analytics.');
    return (await res.json()) as SubAdminAnalytics;
  },

  async getVotingCampaigns(): Promise<SubAdminVotingCampaign[]> {
    const res = await fetch('/admin/api/voting', {
      method: 'GET',
      credentials: 'include',
      headers: getAdminAuthHeaders(),
    });
    if (!res.ok) throw new Error('Unable to load voting campaigns.');
    const data = await res.json();
    return Array.isArray(data) ? data : Array.isArray(data?.campaigns) ? data.campaigns : [];
  },

  async createVotingCampaign(payload: {
    title: string;
    description?: string;
    eligibleYear?: number | null;
    eligibleSection?: string | null;
    rule?: 'ONE_TOTAL' | 'ONE_PER_CANDIDATE';
  }): Promise<SubAdminVotingCampaign> {
    const res = await fetch('/admin/api/voting', {
      method: 'POST',
      credentials: 'include',
      headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || 'Unable to create voting campaign.');
    }
    return (await res.json()) as SubAdminVotingCampaign;
  },

  async updateVotingStatus(id: string, status: 'ACTIVE' | 'CLOSED' | 'FINALIZED'): Promise<void> {
    const res = await fetch(`/admin/api/voting/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || 'Unable to update campaign status.');
    }
  },

  async getAnnouncements(): Promise<SubAdminAnnouncement[]> {
    const res = await fetch('/admin/api/announcements', {
      method: 'GET',
      credentials: 'include',
      headers: getAdminAuthHeaders(),
    });
    if (!res.ok) throw new Error('Unable to load announcements.');
    const data = await res.json();
    return Array.isArray(data) ? data : Array.isArray(data?.announcements) ? data.announcements : [];
  },

  async createAnnouncement(payload: {
    title: string;
    message: string;
    priority: 'low' | 'normal' | 'high';
    targetAll: boolean;
    targetYear?: number | null;
    targetSection?: string | null;
  }): Promise<SubAdminAnnouncement> {
    const res = await fetch('/admin/api/announcements', {
      method: 'POST',
      credentials: 'include',
      headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || 'Unable to create announcement.');
    }
    return (await res.json()) as SubAdminAnnouncement;
  },

  async publishAnnouncement(id: string): Promise<void> {
    const res = await fetch(`/admin/api/announcements/${encodeURIComponent(id)}/publish`, {
      method: 'POST',
      credentials: 'include',
      headers: getAdminAuthHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || 'Unable to publish announcement.');
    }
  },
};
