import { useEffect, useState } from 'react';

/**
 * Tracks a CSS media query in React state.
 *
 * Used where a layout difference is not purely visual: the onboarding studio
 * must render its mascot and speech bubble exactly once, because a second
 * mounted copy would announce every line twice through `aria-live` and run a
 * second animation loop.
 *
 * The fallback applies when `matchMedia` is unavailable (jsdom, older embedded
 * webviews) so callers get a deterministic layout instead of flickering.
 */
export function useMediaQuery(query: string, fallback = false): boolean {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return fallback;
    }
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQueryList = window.matchMedia(query);
    setMatches(mediaQueryList.matches);

    const handleChange = (event: MediaQueryListEvent) => setMatches(event.matches);
    mediaQueryList.addEventListener('change', handleChange);
    return () => mediaQueryList.removeEventListener('change', handleChange);
  }, [query]);

  return matches;
}
