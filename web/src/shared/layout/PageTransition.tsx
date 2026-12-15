import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useLocation, useNavigationType } from 'react-router-dom';
import { cn } from '@/shared/lib/cn';
import { usePageTransitionVariants } from '@/shared/lib/motion';

export type NavigationDirection = 'forward' | 'back' | 'tab';

/**
 * §5.5 — which way the page is travelling.
 *
 * Depth of the path, compared against the previous one, works across both the
 * Student Portal and Public Web routes (`/` -> `/students` -> `/students/:rollNo`
 * -> `/students/:rollNo/resume`, and `/students` <-> `/events` as sibling tabs).
 * Browser `POP` navigation is trusted over depth so back/forward history always
 * feels directional.
 */
export function useNavigationDirection(): NavigationDirection {
  const navigationType = useNavigationType();
  const pathname = useLocation().pathname;
  const previousPathname = useRef(pathname);
  const direction = useRef<NavigationDirection>('forward');

  if (previousPathname.current !== pathname) {
    if (navigationType === 'POP') {
      direction.current = 'back';
    } else {
      const previousDepth = pathDepth(previousPathname.current);
      const currentDepth = pathDepth(pathname);
      direction.current =
        currentDepth > previousDepth ? 'forward' : currentDepth < previousDepth ? 'back' : 'tab';
    }
    previousPathname.current = pathname;
  }

  return direction.current;
}

/** `/a/b/c` is depth 3; `/` is depth 0. Query strings and hashes do not count. */
function pathDepth(pathname: string): number {
  return pathname.split('/').filter(Boolean).length;
}

/**
 * Route paths that share the same view component and should not trigger
 * full page unmounts/exit animations when navigating between internal resources
 * (e.g. lessons in a course).
 */
export function getTransitionKey(pathname: string): string {
  if (pathname.startsWith('/learning/lessons/')) {
    return '/learning/lessons';
  }
  return pathname;
}

export interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
}

export const PageTransition: React.FC<PageTransitionProps> = ({ children, className }) => {
  const { pathname } = useLocation();
  const direction = useNavigationDirection();
  const { variants, transition } = usePageTransitionVariants(direction);
  const isFirstMount = useRef(true);

  useEffect(() => {
    isFirstMount.current = false;
  }, []);

  return (
    <motion.div
      key={getTransitionKey(pathname)}
      data-transition-direction={direction}
      variants={variants}
      initial={isFirstMount.current ? false : 'initial'}
      animate="animate"
      transition={transition}
      className={cn('min-w-0', className)}
    >
      {children}
    </motion.div>
  );
};

export default PageTransition;
