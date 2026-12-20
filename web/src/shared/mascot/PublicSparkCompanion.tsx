import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { useKeyboardOpen } from '@/shared/hooks/useKeyboardOpen';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { MOTION_SPRINGS, transitionFast, transitionReduced } from '@/shared/lib/motion';
import { SparkMascot } from './SparkMascot';
import type { SparkMood, SparkStageIndex } from './sparkPaths';

const PUBLIC_DISMISS_KEY = 'elite_public_spark_dismissed';

function readDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(PUBLIC_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

interface PublicSparkMeta {
  mood: SparkMood;
  stage: SparkStageIndex;
  message: string;
  ctaLabel: string;
  ctaTo: string;
}

function getPublicSparkMeta(pathname: string): PublicSparkMeta {
  if (pathname.startsWith('/students/') && pathname.endsWith('/resume')) {
    return {
      mood: 'reading',
      stage: 2,
      message: 'Reviewing a student resume. Jump back to their portfolio anytime.',
      ctaLabel: 'Browse Students',
      ctaTo: '/students',
    };
  }
  if (pathname.startsWith('/students/')) {
    return {
      mood: 'impressed',
      stage: 3,
      message: 'Exploring a student showcase! Check out their projects, skills, and GitHub proof.',
      ctaLabel: 'More Portfolios',
      ctaTo: '/students',
    };
  }
  if (pathname.startsWith('/students')) {
    return {
      mood: 'curious',
      stage: 1,
      message: 'Filter by year, section, or tech stack to find student portfolios.',
      ctaLabel: 'View Events',
      ctaTo: '/events',
    };
  }
  if (pathname.startsWith('/events')) {
    return {
      mood: 'listening',
      stage: 5,
      message: 'Department hackathons, symposiums, and workshops. Sign in with your SASI ID to join.',
      ctaLabel: 'Student Sign In',
      ctaTo: '/login',
    };
  }
  if (pathname.startsWith('/login')) {
    return {
      mood: 'supportive',
      stage: 0,
      message: 'Sign in with your institutional account to manage your showcase and events.',
      ctaLabel: 'Browse Directory',
      ctaTo: '/students',
    };
  }
  return {
    mood: 'greeting',
    stage: 0,
    message: 'Meet Spark! Explore IT student portfolios, resumes, and department events.',
    ctaLabel: 'Explore Students',
    ctaTo: '/students',
  };
}

/**
 * Lightweight floating Spark companion for public routes (`/`, `/students`,
 * `/students/:rollNo`, `/events`). Docked cleanly above the iPhone bottom tab
 * bar and automatically tucks away when the mobile virtual keyboard opens.
 */
export const PublicSparkCompanion: React.FC = () => {
  const { pathname } = useLocation();
  const shouldReduce = useReducedMotion();
  const keyboardOpen = useKeyboardOpen();
  const [dismissed, setDismissed] = useState(readDismissed);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  const handleDismiss = useCallback(() => {
    try {
      window.sessionStorage.setItem(PUBLIC_DISMISS_KEY, '1');
    } catch {
      // Storage can be blocked in private browsing.
    }
    setDismissed(true);
    setIsOpen(false);
  }, []);

  if (dismissed) return null;

  const meta = getPublicSparkMeta(pathname);

  return (
    <div
      className={cn(
        'pointer-events-none fixed bottom-[calc(5.5rem+var(--safe-area-bottom))] right-4 z-sticky flex flex-col items-end gap-2 transition-all duration-quick md:bottom-6 md:right-6 print:hidden',
        keyboardOpen && 'translate-y-4 opacity-0',
      )}
    >
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.96 }}
            transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
            className="pointer-events-auto w-64 rounded-2xl border border-brand-ring/60 bg-surface/95 p-3.5 shadow-raised backdrop-blur-xl"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="font-body text-xs leading-relaxed text-ink">{meta.message}</p>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Dismiss Spark companion"
                className="-mr-1 -mt-1 flex size-11 sm:size-8 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <Link
                to={meta.ctaTo}
                onClick={() => setIsOpen(false)}
                className="btn btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs"
              >
                <span>{meta.ctaLabel}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label="Spark assistant: explore ELITE"
        whileHover={shouldReduce ? undefined : { scale: 1.06 }}
        whileTap={shouldReduce ? undefined : { scale: 0.95 }}
        transition={shouldReduce ? transitionReduced : transitionFast}
        className={cn(
          'pointer-events-auto rounded-full border border-edge bg-surface/90 p-1 shadow-raised backdrop-blur-md',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
          keyboardOpen && 'pointer-events-none',
        )}
      >
        <SparkMascot mood={isOpen ? 'curious' : meta.mood} stage={meta.stage} compact />
      </motion.button>
    </div>
  );
};

export default PublicSparkCompanion;
