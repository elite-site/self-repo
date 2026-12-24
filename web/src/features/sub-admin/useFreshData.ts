import { useEffect, useRef } from 'react';

const FOCUS_REFRESH_COOLDOWN_MS = 60_000;

/**
 * Triggers `onRefresh` whenever the browser tab regains focus or visibility
 * becomes active, throttled so back-to-back `focus` + `visibilitychange`
 * events only issue a single request.
 */
export function useRefreshOnFocus(onRefresh: () => void, enabled = true): void {
  const ref = useRef(onRefresh);
  const lastRunRef = useRef(0);
  ref.current = onRefresh;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined;

    const trigger = () => {
      const now = Date.now();
      if (now - lastRunRef.current < FOCUS_REFRESH_COOLDOWN_MS) return;
      lastRunRef.current = now;
      ref.current();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        trigger();
      }
    };

    window.addEventListener('focus', trigger);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', trigger);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled]);
}

export function formatLastUpdated(iso: string | null): string {
  if (!iso) return 'Not loaded yet';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
