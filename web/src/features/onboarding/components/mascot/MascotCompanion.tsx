import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { ONBOARDING_QUERY_KEY } from '@/shared/lib/queryClient';
import { prefetchRoute } from '@/shared/utils/prefetch';
import { onboardingApi } from '../../api';
import type { OnboardingData } from '../../types';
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
 * The mascot that stays with the student after the Studio closes.
 *
 * Real onboarding assistants do not hold a page hostage: they wait in a corner,
 * keep their state across navigation, and let the student come back on their own
 * schedule. This one is a passive companion — it never blocks the page, it can be
 * dismissed for the session, and it reads the same cached onboarding payload the
 * Studio uses, so it always reflects what is actually left to do.
 */
export const MascotCompanion: React.FC = () => {
  const { pathname } = useLocation();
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

  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-sticky flex flex-col items-end gap-2 md:bottom-6 md:right-6">
      {isOpen && (
        <div className="pointer-events-auto w-64 rounded-2xl border border-brand-ring bg-surface p-3 shadow-card">
          <p className="font-body text-xs leading-relaxed text-ink">{copy.message}</p>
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
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label="ELITE mascot: finish your showcase"
        className="pointer-events-auto rounded-full p-1 transition-transform duration-quick hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
      >
        <IntroMascot mood={isOpen ? 'curious' : 'greeting'} step={0} compact />
      </button>
    </div>
  );
};

export default MascotCompanion;
