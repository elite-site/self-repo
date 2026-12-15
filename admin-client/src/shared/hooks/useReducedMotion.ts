import { useReducedMotion as useFramerReducedMotion } from 'framer-motion';

/**
 * Resolves the user's `prefers-reduced-motion: reduce` setting to a definite
 * boolean (`null` during SSR / pre-hydration becomes `false`).
 */
export function useReducedMotion(): boolean {
  return useFramerReducedMotion() ?? false;
}
