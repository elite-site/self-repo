import { useState, useEffect, useRef, useCallback } from 'react';
import { learningApi } from '../api';
import { getApiBaseUrl } from '@/shared/api/client';

export type PlaybackHookStatus = 'IDLE' | 'PREPARING' | 'READY' | 'ERROR';

export interface UsePlaybackState {
  status: PlaybackHookStatus;
  url: string | null;
  expiresAt: string | null;
  leaseId: string | null;
  errorMessage: string | null;
}

export interface UsePlaybackReturn extends UsePlaybackState {
  refreshUrl: () => Promise<void>;
}

const TAB_ID_STORAGE_KEY = 'elite_playback_tab_id';
const MAX_PREPARING_WAIT_MS = 180_000;
const VISIBILITY_REFRESH_BUFFER_MS = 35_000;
const PRE_EXPIRY_REFRESH_BUFFER_MS = 30_000;
const HEARTBEAT_INTERVAL_MS = 60_000;
const RATE_LIMIT_BASE_DELAY_MS = 2_000;
const RATE_LIMIT_MAX_DELAY_MS = 10_000;
const MAX_RETRY_AFTER_MS = 15_000;

function generateTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function getOrCreateClientTabId(): string {
  if (typeof window === 'undefined') {
    return generateTabId();
  }
  try {
    const existing = window.sessionStorage.getItem(TAB_ID_STORAGE_KEY);
    if (existing && existing.trim()) {
      return existing.trim().slice(0, 128);
    }
    const created = generateTabId();
    window.sessionStorage.setItem(TAB_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return generateTabId();
  }
}

function getErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const e = err as { status?: unknown; response?: { status?: unknown } };
  if (typeof e.status === 'number') return e.status;
  if (e.response && typeof e.response.status === 'number') return e.response.status;
  return undefined;
}

function isRateLimitError(err: unknown): boolean {
  if (getErrorStatus(err) === 429) return true;
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  return code === 'RATE_LIMITED' || code === 'TOO_MANY_REQUESTS';
}

function parseRetryAfterMs(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const headers = (err as { response?: { headers?: unknown } }).response?.headers;
  if (!headers || typeof headers !== 'object') return null;

  let raw: unknown;
  if (typeof (headers as { get?: unknown }).get === 'function') {
    raw = (headers as { get: (name: string) => string | null }).get('retry-after');
  } else {
    const record = headers as Record<string, unknown>;
    raw = record['retry-after'] ?? record['Retry-After'];
  }

  if (raw === undefined || raw === null) return null;
  const str = String(raw).trim();
  if (!str) return null;

  const numericSec = Number(str);
  if (Number.isFinite(numericSec) && numericSec > 0) {
    return Math.max(1000, Math.ceil(numericSec * 1000));
  }

  const parsedDate = Date.parse(str);
  if (Number.isFinite(parsedDate)) {
    const deltaMs = parsedDate - Date.now();
    if (deltaMs > 0) {
      return Math.max(1000, Math.ceil(deltaMs));
    }
  }

  return null;
}

function computeRateLimitDelayMs(err: unknown, attempt: number): number {
  const retryAfterMs = parseRetryAfterMs(err);
  if (retryAfterMs !== null) {
    return Math.min(MAX_RETRY_AFTER_MS, retryAfterMs);
  }
  const baseMs = Math.min(
    RATE_LIMIT_MAX_DELAY_MS,
    RATE_LIMIT_BASE_DELAY_MS * Math.pow(2, attempt),
  );
  const jitterMs = Math.floor(Math.random() * Math.min(1000, Math.round(baseMs * 0.2)));
  return baseMs + jitterMs;
}

/**
 * Hook to manage video playback lifecycle:
 * - Requests tab-scoped playback lease and presigned URL from backend
 * - Handles PREPARING status and 429 rate-limits with bounded backoff/Retry-After
 * - Maintains active lease with 60s heartbeat, pre-expiry refresh, and visibility recovery
 * - Transparently re-acquires lease if heartbeat returns 404 after mobile sleep
 * - Deduplicates pagehide keepalive release (POST with Authorization Bearer + clientTabId body) vs React unmount DELETE
 */
export function usePlayback(lessonId: string): UsePlaybackReturn {
  const [status, setStatus] = useState<PlaybackHookStatus>('IDLE');
  const [url, setUrl] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [leaseId, setLeaseId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeLessonIdRef = useRef<string | undefined>(lessonId);
  const isMountedRef = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);
  const statusRef = useRef<PlaybackHookStatus>('IDLE');
  const expiresAtRef = useRef<string | null>(null);
  const clientTabIdRef = useRef<string | null>(null);
  const releasedRef = useRef(false);
  const preparingStartedAtRef = useRef<number | null>(null);
  const rateLimitAttemptRef = useRef(0);

  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartbeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const expiryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const getClientTabId = useCallback((): string => {
    if (!clientTabIdRef.current) {
      clientTabIdRef.current = getOrCreateClientTabId();
    }
    return clientTabIdRef.current;
  }, []);

  const clearAllTimers = useCallback(() => {
    if (pollTimerRef.current !== null) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (heartbeatTimerRef.current !== null) {
      clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = null;
    }
    if (expiryTimerRef.current !== null) {
      clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
  }, []);

  const sendKeepaliveRelease = useCallback(
    (id: string) => {
      if (!id || typeof fetch !== 'function') {
        return;
      }
      try {
        const clientTabId = getClientTabId();
        const url = `${getApiBaseUrl()}/student/learning/lessons/${id}/playback/release`;
        let token: string | null = null;
        try {
          token =
            typeof window !== 'undefined' ? window.localStorage.getItem('student_token') : null;
        } catch {
          // Ignore storage access errors
        }
        void fetch(url, {
          method: 'POST',
          keepalive: true,
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ clientTabId }),
        })?.catch?.(() => {});
      } catch (err) {
        // Non-fatal: keepalive fetch may fail during teardown
        console.warn('usePlayback: keepalive release failed non-fatally:', err);
      }
    },
    [getClientTabId],
  );

  const doHeartbeatRef = useRef<(id: string) => Promise<void>>(async () => {});
  const requestPlaybackRef = useRef<(id: string) => Promise<void>>(async () => {});

  const scheduleExpiryRefresh = useCallback((id: string, expiresAtStr: string) => {
    if (expiryTimerRef.current !== null) {
      clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
    const expiryTime = new Date(expiresAtStr).getTime();
    if (!Number.isFinite(expiryTime)) return;
    const now = Date.now();
    // Refresh 30 seconds before expiry (or in at least 3 seconds if imminent)
    const refreshInMs = Math.max(3000, expiryTime - now - PRE_EXPIRY_REFRESH_BUFFER_MS);

    expiryTimerRef.current = setTimeout(() => {
      if (isMountedRef.current && activeLessonIdRef.current === id) {
        void doHeartbeatRef.current(id);
      }
    }, refreshInMs);
  }, []);

  const doHeartbeat = useCallback(
    async (id: string) => {
      if (!id) return;
      const signal = abortControllerRef.current?.signal;
      if (signal?.aborted) return;
      try {
        const res = await learningApi.heartbeatPlayback(id, getClientTabId(), signal);
        if (signal?.aborted || !isMountedRef.current || activeLessonIdRef.current !== id) return;

        setUrl(res.url);
        setExpiresAt(res.expiresAt);
        expiresAtRef.current = res.expiresAt;
        if (res.leaseId) {
          setLeaseId(res.leaseId);
        }

        // Re-schedule pre-expiry refresh based on new expiresAt
        scheduleExpiryRefresh(id, res.expiresAt);
      } catch (err) {
        if (signal?.aborted || !isMountedRef.current || activeLessonIdRef.current !== id) return;
        if (getErrorStatus(err) === 404) {
          preparingStartedAtRef.current = null;
          rateLimitAttemptRef.current = 0;
          releasedRef.current = false;
          void requestPlaybackRef.current(id);
          return;
        }
        // Non-fatal: heartbeat may fail on momentary glitch; refreshUrl can recover
        console.warn('usePlayback: heartbeat failed non-fatally:', err);
      }
    },
    [getClientTabId, scheduleExpiryRefresh],
  );

  doHeartbeatRef.current = doHeartbeat;

  const requestPlayback = useCallback(
    async (id: string) => {
      if (!id) return;
      clearAllTimers();
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const { signal } = controller;

      if (preparingStartedAtRef.current === null) {
        preparingStartedAtRef.current = Date.now();
      }
      setErrorMessage(null);
      setStatus('PREPARING');
      statusRef.current = 'PREPARING';

      try {
        const res = await learningApi.getPlayback(id, getClientTabId(), signal);
        if (signal.aborted || !isMountedRef.current || activeLessonIdRef.current !== id) return;

        if (res.status === 'PREPARING') {
          rateLimitAttemptRef.current = 0;
          const delayMs = Math.max(1000, (res.retryAfterSec || 3) * 1000);
          const elapsed = Date.now() - (preparingStartedAtRef.current ?? Date.now());
          if (elapsed >= MAX_PREPARING_WAIT_MS || elapsed + delayMs > MAX_PREPARING_WAIT_MS) {
            preparingStartedAtRef.current = null;
            setStatus('ERROR');
            statusRef.current = 'ERROR';
            setErrorMessage('Video preparation timed out. Please try again.');
            return;
          }
          setStatus('PREPARING');
          statusRef.current = 'PREPARING';
          pollTimerRef.current = setTimeout(() => {
            if (isMountedRef.current && activeLessonIdRef.current === id) {
              void requestPlaybackRef.current(id);
            }
          }, delayMs);
        } else if (res.status === 'READY') {
          preparingStartedAtRef.current = null;
          rateLimitAttemptRef.current = 0;
          releasedRef.current = false;
          setStatus('READY');
          statusRef.current = 'READY';
          setUrl(res.url);
          setExpiresAt(res.expiresAt);
          expiresAtRef.current = res.expiresAt;
          setLeaseId(res.leaseId);
          setErrorMessage(null);
          scheduleExpiryRefresh(id, res.expiresAt);
        }
      } catch (err: unknown) {
        if (signal.aborted || !isMountedRef.current || activeLessonIdRef.current !== id) return;

        if (isRateLimitError(err)) {
          const delayMs = computeRateLimitDelayMs(err, rateLimitAttemptRef.current);
          rateLimitAttemptRef.current += 1;
          const elapsed = Date.now() - (preparingStartedAtRef.current ?? Date.now());
          if (elapsed >= MAX_PREPARING_WAIT_MS || elapsed + delayMs > MAX_PREPARING_WAIT_MS) {
            preparingStartedAtRef.current = null;
            rateLimitAttemptRef.current = 0;
            setStatus('ERROR');
            statusRef.current = 'ERROR';
            setErrorMessage('Too many playback requests. Please wait a moment and try again.');
            return;
          }
          setStatus('PREPARING');
          statusRef.current = 'PREPARING';
          pollTimerRef.current = setTimeout(() => {
            if (isMountedRef.current && activeLessonIdRef.current === id) {
              void requestPlaybackRef.current(id);
            }
          }, delayMs);
          return;
        }

        preparingStartedAtRef.current = null;
        rateLimitAttemptRef.current = 0;
        setStatus('ERROR');
        statusRef.current = 'ERROR';
        const message = err instanceof Error ? err.message : undefined;
        setErrorMessage(message || 'Unable to load video playback');
      }
    },
    [clearAllTimers, getClientTabId, scheduleExpiryRefresh],
  );

  requestPlaybackRef.current = requestPlayback;

  const refreshUrl = useCallback(async () => {
    if (!lessonId) return;
    preparingStartedAtRef.current = null;
    rateLimitAttemptRef.current = 0;
    releasedRef.current = false;
    await requestPlayback(lessonId);
  }, [lessonId, requestPlayback]);

  // Main lifecycle effect
  useEffect(() => {
    isMountedRef.current = true;
    activeLessonIdRef.current = lessonId;
    preparingStartedAtRef.current = null;
    rateLimitAttemptRef.current = 0;
    releasedRef.current = false;

    if (lessonId) {
      void requestPlayback(lessonId);
    } else {
      clearAllTimers();
      setStatus('IDLE');
      statusRef.current = 'IDLE';
      setUrl(null);
      setExpiresAt(null);
      expiresAtRef.current = null;
      setLeaseId(null);
      setErrorMessage(null);
    }

    const handlePageHide = () => {
      if (!lessonId || releasedRef.current) return;
      releasedRef.current = true;
      sendKeepaliveRelease(lessonId);
    };

    const handleVisibilityChange = () => {
      if (typeof document === 'undefined' || document.visibilityState !== 'visible') {
        return;
      }
      if (!isMountedRef.current || activeLessonIdRef.current !== lessonId) return;
      if (statusRef.current !== 'READY') return;
      const currentExpiresAt = expiresAtRef.current;
      if (!currentExpiresAt) return;
      const expiryMs = new Date(currentExpiresAt).getTime();
      if (!Number.isFinite(expiryMs)) return;
      if (Date.now() >= expiryMs - VISIBILITY_REFRESH_BUFFER_MS) {
        void doHeartbeatRef.current(lessonId);
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMountedRef.current = false;
      activeLessonIdRef.current = undefined;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearAllTimers();
      if (lessonId && !releasedRef.current) {
        releasedRef.current = true;
        // Best-effort on unmount: the server expires stale leases anyway, so a
        // failed release must never interrupt navigation. Deliberately non-fatal.
        learningApi.releasePlayback(lessonId, getClientTabId()).catch(() => {});
      }
    };
  }, [lessonId, requestPlayback, clearAllTimers, sendKeepaliveRelease, getClientTabId]);

  // 60-second periodic heartbeat while READY
  useEffect(() => {
    if (status !== 'READY' || !lessonId) return;

    const interval = setInterval(() => {
      void doHeartbeatRef.current(lessonId);
    }, HEARTBEAT_INTERVAL_MS);
    heartbeatTimerRef.current = interval;

    return () => {
      clearInterval(interval);
      if (heartbeatTimerRef.current === interval) {
        heartbeatTimerRef.current = null;
      }
    };
  }, [status, lessonId]);

  return {
    status,
    url,
    expiresAt,
    leaseId,
    errorMessage,
    refreshUrl,
  };
}
