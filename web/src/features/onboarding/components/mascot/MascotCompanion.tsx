import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { ONBOARDING_QUERY_KEY } from '@/shared/lib/queryClient';
import { useKeyboardOpen } from '@/shared/hooks/useKeyboardOpen';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { MOTION_SPRINGS, transitionFast, transitionReduced } from '@/shared/lib/motion';
import { prefetchRoute } from '@/shared/utils/prefetch';
import { onboardingApi } from '../../api';
import type { MascotMood, OnboardingData, OnboardingStepIndex } from '../../types';
import { deriveDraftMerge } from '../../utils/deriveDraftMerge';
import { IntroMascot } from './IntroMascot';

const DISMISS_KEY = 'elite_mascot_companion_dismissed';

function readDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    // Storage can be blocked; the mascot simply stays available.
    return false;
  }
}

interface CompanionCopy {
  message: string;
  cta: string;
}

interface RouteSparkContext {
  mood: MascotMood;
  step: OnboardingStepIndex;
  tip?: string;
}

function resolveRouteContext(pathname: string, data: OnboardingData): RouteSparkContext {
  if (pathname.startsWith('/github')) {
    return {
      mood:
        data.integrations.githubSyncStatus === 'QUEUED' ||
        data.integrations.githubSyncStatus === 'RUNNING'
          ? 'syncing'
          : data.integrations.githubConnected
            ? 'impressed'
            : 'curious',
      step: 1,
      tip: data.integrations.githubConnected
        ? `${data.integrations.githubRepoCount} repos synced — showcase your strongest builds.`
        : 'Connect GitHub to import repositories and skills automatically.',
    };
  }
  if (pathname.startsWith('/codechef')) {
    return {
      mood: data.integrations.codechefConnected ? 'impressed' : 'curious',
      step: 1,
      tip: 'Track your competitive programming rating and contest streak.',
    };
  }
  if (pathname.startsWith('/learning')) {
    return {
      mood: 'reading',
      step: 2,
      tip: 'Keep your streak moving — complete lessons and earn verified progress.',
    };
  }
  if (pathname.startsWith('/voting')) {
    return {
      mood: 'listening',
      step: 5,
      tip: 'Review candidate profiles carefully before locking in your vote.',
    };
  }
  if (pathname.startsWith('/events') || pathname.startsWith('/registrations') || pathname.startsWith('/teams')) {
    return {
      mood: 'nodding',
      step: 5,
      tip: 'Department hackathons, workshops, and team rosters live here.',
    };
  }
  if (pathname.startsWith('/portfolio')) {
    return {
      mood: 'impressed',
      step: 3,
      tip: 'Curate projects, certificates, and achievements for your public profile.',
    };
  }
  if (pathname.startsWith('/intro-video')) {
    return {
      mood: 'listening',
      step: 4,
      tip: 'Record a crisp 60-second intro pitch with steady lighting.',
    };
  }
  if (pathname.startsWith('/resume')) {
    return {
      mood: 'reading',
      step: 2,
      tip: 'Keep your latest PDF resume uploaded so recruiters can view it anytime.',
    };
  }
  if (pathname.startsWith('/dashboard')) {
    return {
      mood: 'greeting',
      step: 0,
      tip: 'Your showcase command center — track readiness and next actions.',
    };
  }
  return { mood: 'greeting', step: 0 };
}

function buildCompanionCopy(data: OnboardingData): CompanionCopy {
  const readinessPct = deriveDraftMerge(data).readinessPct;
  const firstName = data.student.firstName?.trim() || 'there';

  if (readinessPct >= 100) {
    return {
      message: `Your showcase is live, ${firstName}. Want a final polish?`,
      cta: 'Open Studio',
    };
  }

  return {
    message: `You're ${readinessPct}% ready, ${firstName}. Finish the rest whenever you like.`,
    cta: 'Continue',
  };
}

/**
 * The route-aware Spark companion inside the authenticated Student Portal.
 *
 * Waits unobtrusively in the bottom-right corner above the iPhone tab bar,
 * adapts its mood and contextual aura/prop to the active portal section,
 * hides automatically when a mobile virtual keyboard opens, and stays
 * dismissible for the session.
 */
export const MascotCompanion: React.FC = () => {
  const { pathname } = useLocation();
  const shouldReduce = useReducedMotion();
  const keyboardOpen = useKeyboardOpen();
  const [dismissed, setDismissed] = useState(readDismissed);
  const [isOpen, setIsOpen] = useState(false);

  const isStudio = pathname.startsWith('/onboarding');

  const { data } = useQuery<OnboardingData>({
    queryKey: ONBOARDING_QUERY_KEY,
    queryFn: onboardingApi.getOnboarding,
    staleTime: 60_000,
    retry: false,
    enabled: !isStudio && !dismissed,
  });

  // A new page is a new moment: the panel closes, the mascot stays.
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  const handleDismiss = useCallback(() => {
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Storage can be blocked; hiding for this render is still correct.
    }
    setDismissed(true);
    setIsOpen(false);
  }, []);

  if (isStudio || dismissed || !data) return null;

  const copy = buildCompanionCopy(data);
  const routeCtx = resolveRouteContext(pathname, data);

  return (
    <div
      className={cn(
        'pointer-events-none fixed bottom-[calc(5.5rem+var(--safe-area-bottom))] right-4 z-raised flex flex-col items-end gap-2 transition-[transform,opacity] duration-quick md:bottom-6 md:right-6 print:hidden',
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
            className="pointer-events-auto w-64 rounded-2xl border border-brand-ring/70 bg-surface/95 p-3.5 shadow-raised backdrop-blur-xl"
          >
            <p className="font-body text-xs leading-relaxed text-ink">{copy.message}</p>
            {routeCtx.tip ? (
              <p className="mt-1.5 border-t border-edge pt-1.5 font-body text-xs leading-relaxed text-ink-muted">
                {routeCtx.tip}
              </p>
            ) : null}
            <div className="mt-2.5 flex items-center gap-2">
              <Link
                to="/onboarding"
                viewTransition
                onMouseEnter={() => prefetchRoute('/onboarding')}
                onFocus={() => prefetchRoute('/onboarding')}
                className="btn btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 text-xs"
              >
                <span>{copy.cta}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={handleDismiss}
                className="min-h-[44px] rounded-lg px-2 font-ui text-label-xs font-semibold text-ink-muted transition-colors duration-quick hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                Dismiss
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label="ELITE mascot: finish your showcase"
        whileHover={shouldReduce ? undefined : { scale: 1.06 }}
        whileTap={shouldReduce ? undefined : { scale: 0.95 }}
        transition={shouldReduce ? transitionReduced : transitionFast}
        className={cn(
          'pointer-events-auto rounded-full border border-edge bg-surface/90 p-1 shadow-raised backdrop-blur-md',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
          keyboardOpen && 'pointer-events-none',
        )}
      >
        <IntroMascot
          mood={isOpen ? 'curious' : routeCtx.mood}
          step={routeCtx.step}
          compact
        />
      </motion.button>
    </div>
  );
};

export default MascotCompanion;
