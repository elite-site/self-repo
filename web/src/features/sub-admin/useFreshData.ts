import { useEffect, useRef } from 'react';

/**
 * Triggers `onRefresh` whenever the browser tab regains focus or visibility
 * becomes active so TEACHER views always show fresh server state.
 */
export function useRefreshOnFocus(onRefresh: () => void, enabled = true): void {
  const ref = useRef(onRefresh);
  ref.current = onRefresh;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined;

    const handleFocus = () => ref.current();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        ref.current();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleFocus);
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
