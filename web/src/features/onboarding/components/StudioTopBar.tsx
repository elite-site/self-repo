import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { useCountUp } from '@/shared/hooks/useCountUp';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { MOTION_SPRINGS } from '@/shared/lib/motion';
import type { OnboardingStepIndex } from '../types';
import { isSfxEnabled, onboardingSfx, setSfxEnabled } from '../utils/soundEffects';

export const ACT_LABELS: readonly string[] = [
  'Welcome',
  'Coding Profiles',
  'Resume Drop',
  'Skills & Bio',
  'Intro Video',
  'Launch',
];

export interface StudioTopBarProps {
  step: OnboardingStepIndex;
  readinessPct: number;
  isDismissing?: boolean;
  onSelectStep?: (step: OnboardingStepIndex) => void;
  onSkipToDashboard: () => void;
}

export const StudioTopBar: React.FC<StudioTopBarProps> = ({
  step,
  readinessPct,
  isDismissing = false,
  onSelectStep,
  onSkipToDashboard,
}) => {
  const shouldReduce = useReducedMotion();
  const animatedPct = useCountUp(readinessPct);
  const [sfxOn, setSfxOn] = useState<boolean>(() => isSfxEnabled());

  const handleToggleSfx = () => {
    const next = !sfxOn;
    setSfxEnabled(next);
    setSfxOn(next);
    if (next) {
      onboardingSfx.chipTap();
    }
  };

  return (
    <header className="rounded-2xl border border-edge bg-surface px-4 py-3 shadow-xs sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Studio Brand + Current Act */}
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-ink-brand">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-heading text-sm font-bold text-ink sm:text-base">
              ELITE Intro Studio
            </p>
            <p className="truncate font-ui text-xs text-ink-muted">
              Act {step + 1} of {ACT_LABELS.length} · {ACT_LABELS[step]}
            </p>
          </div>
        </div>

        {/* Segmented Goal-Gradient Progress Bar (Desktop inline) */}
        <nav
          aria-label="Onboarding steps"
          className="order-3 flex w-full items-center gap-1.5 lg:order-2 lg:w-auto lg:min-w-[260px] lg:flex-1 lg:max-w-md"
        >
          {ACT_LABELS.map((label, index) => {
            const actIndex = index as OnboardingStepIndex;
            const isCompleted = index < step;
            const isActive = index === step;
            const canJump = Boolean(onSelectStep) && index <= step;

            return (
              <button
                key={label}
                type="button"
                disabled={!canJump}
                onClick={() => canJump && onSelectStep?.(actIndex)}
                aria-label={`Act ${index + 1}: ${label}${isActive ? ' (current)' : isCompleted ? ' (completed)' : ''}`}
                aria-current={isActive ? 'step' : undefined}
                title={`${index + 1}. ${label}`}
                className={cn(
                  'group relative flex min-h-[44px] flex-1 items-center px-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-md',
                  canJump ? 'cursor-pointer' : 'cursor-default',
                )}
              >
                <span
                  className={cn(
                    'relative block h-2 w-full overflow-hidden rounded-full',
                    shouldReduce ? '' : 'transition-colors duration-normal ease-gentle',
                    isCompleted && 'bg-brand/75 group-hover:bg-brand',
                    !isActive && !isCompleted && 'bg-surface-sunken',
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId={shouldReduce ? undefined : 'studio-active-step-pill'}
                      transition={shouldReduce ? { duration: 0 } : MOTION_SPRINGS.tab}
                      className="block h-full w-full rounded-full bg-brand shadow-xs"
                    />
                  )}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Readiness Pill, SFX Toggle, Non-trapping Skip CTA */}
        <div className="order-2 flex items-center gap-2 lg:order-3">
          <div
            aria-label={`Profile readiness ${readinessPct} percent`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-edge bg-surface-sunken px-3 font-ui text-xs font-semibold tabular-nums text-ink"
          >
            <span
              aria-hidden="true"
              className={cn(
                'size-2 rounded-full',
                readinessPct >= 100 ? 'bg-status-approved' : 'bg-brand',
              )}
            />
            <span>{animatedPct}%</span>
            <span className="hidden text-ink-muted sm:inline">ready</span>
          </div>

          <button
            type="button"
            onClick={handleToggleSfx}
            aria-pressed={sfxOn}
            aria-label={sfxOn ? 'Mute studio sound effects' : 'Enable studio sound effects'}
            title={sfxOn ? 'Sound effects on' : 'Sound effects muted'}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-edge bg-surface text-ink-secondary transition-colors hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            {sfxOn ? (
              <Volume2 className="size-4 text-ink-brand" aria-hidden="true" />
            ) : (
              <VolumeX className="size-4 text-ink-muted" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onSkipToDashboard}
            disabled={isDismissing}
            aria-label="Skip Intro Studio and go to Dashboard"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-edge bg-surface px-3.5 font-ui text-xs font-semibold text-ink-secondary transition-colors hover:bg-surface-sunken hover:text-ink disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:text-sm"
          >
            <span>{isDismissing ? 'Exiting…' : 'Skip to Dashboard'}</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
};
