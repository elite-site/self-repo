import { useEffect, useRef, useState } from 'react';

export interface ScrollCompactState {
  /** True once scrollY exceeds the pill-morph threshold. */
  scrolled: boolean;
  /** True when actively scrolling downward past deep content (used to condense mobile docks). */
  compact: boolean;
}

/**
 * Tracks scroll offset and scroll direction with RAF throttling so floating
 * headers and iPhone bottom docks can morph smoothly without layout thrashing.
 */
export function useScrollCompact(thresholdPx = 28, compactAfterPx = 120): ScrollCompactState {
  const [state, setState] = useState<ScrollCompactState>({ scrolled: false, compact: false });
  const lastYRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const y = window.scrollY || window.pageYOffset || 0;
      const scrolled = y > thresholdPx;
      const delta = y - lastYRef.current;

      setState((prev) => {
        let nextCompact = prev.compact;
        if (y <= thresholdPx) {
          nextCompact = false;
        } else if (delta > 10 && y > compactAfterPx) {
          nextCompact = true;
        } else if (delta < -8) {
          nextCompact = false;
        }
        if (prev.scrolled === scrolled && prev.compact === nextCompact) {
          return prev;
        }
        return { scrolled, compact: nextCompact };
      });

      lastYRef.current = y;
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(update);
    };

    lastYRef.current = window.scrollY || window.pageYOffset || 0;
    update();

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [thresholdPx, compactAfterPx]);

  return state;
}
