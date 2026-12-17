import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useLocation, useNavigationType } from 'react-router-dom';
import { usePageTransitionVariants } from '@/shared/lib/motion';

export type NavigationDirection = 'forward' | 'back' | 'tab';

function pathDepth(pathname: string): number {
  const normalized = pathname.replace(/^\/admin\/?/, '');
  return normalized.split('/').filter(Boolean).length;
}

export function useNavigationDirection(): NavigationDirection {
  const navigationType = useNavigationType();
  const { pathname } = useLocation();
  const previousPathname = useRef(pathname);
  const direction = useRef<NavigationDirection>('forward');

  if (previousPathname.current !== pathname) {
    if (navigationType === 'POP') {
      direction.current = 'back';
    } else {
      const previousDepth = pathDepth(previousPathname.current);
      const currentDepth = pathDepth(pathname);
      direction.current =
        currentDepth > previousDepth
          ? 'forward'
          : currentDepth < previousDepth
            ? 'back'
            : 'tab';
    }
    previousPathname.current = pathname;
  }

  return direction.current;
}

export function getTransitionKey(pathname: string): string {
  if (pathname.startsWith('/admin/learning/courses/')) {
    const segments = pathname.split('/').filter(Boolean);
    if (segments.length >= 4) {
      return `/${segments.slice(0, 4).join('/')}`;
    }
  }
  return pathname;
}

export const PageTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => {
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
      data-direction={direction}
      variants={variants}
      initial={isFirstMount.current ? false : 'initial'}
      animate="animate"
      transition={transition}
      className="will-change-transform"
    >
      {children}
    </motion.div>
  );
};

export default PageTransition;
