import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Briefcase, Code2, Compass, Rocket, type LucideIcon } from 'lucide-react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { MOTION_SPRINGS } from '@/shared/lib/motion';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import type { FocusIntent } from '../../types';
import { onboardingSfx } from '../../utils/soundEffects';

export interface ActWelcomeProps {
  firstName: string;
  year: number;
  branch: string;
  selectedIntent: FocusIntent | null;
  isSaving?: boolean;
  onHoverIntent: (hovering: boolean) => void;
  onSelectIntent: (intent: FocusIntent) => void;
  onNext: () => void;
}

interface IntentOption {
  intent: FocusIntent;
  shortcut: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
}

const INTENT_OPTIONS: readonly IntentOption[] = [
  {
    intent: 'PLACEMENT',
    shortcut: '1',
    title: 'Placement & Internships',
    subtitle: 'Highlight resume, verified stack, and 60s intro for recruiters.',
    icon: Briefcase,
  },
  {
    intent: 'HACKATHONS',
    shortcut: '2',
    title: 'Hackathons & Teams',
    subtitle: 'Showcase your builder stack and top repos for fast team matching.',
    icon: Rocket,
  },
  {
    intent: 'OPEN_SOURCE',
    shortcut: '3',
    title: 'Open Source & Projects',
    subtitle: 'Sync GitHub first and feature your best engineering repos.',
    icon: Code2,
  },
  {
    intent: 'EXPLORE',
    shortcut: '4',
    title: 'Just Exploring',
    subtitle: 'Keep it light—get a crisp starter showcase ready in under a minute.',
    icon: Compass,
  },
];

export const ActWelcome: React.FC<ActWelcomeProps> = ({
  firstName,
  year,
  branch,
  selectedIntent,
  isSaving = false,
  onHoverIntent,
  onSelectIntent,
  onNext,
}) => {
  const shouldReduce = useReducedMotion();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      const match = INTENT_OPTIONS.find((opt) => opt.shortcut === event.key);
      if (match) {
        event.preventDefault();
        onboardingSfx.chipTap();
        onSelectIntent(match.intent);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onSelectIntent]);

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div>
        <h1 className="font-heading text-headline-sm font-bold text-ink sm:text-headline-md">
          Hey {firstName || 'there'}, let&apos;s build your Year {year} {branch || 'Engineering'} showcase
        </h1>
        <p className="mt-1.5 font-body text-sm text-ink-secondary">
          Takes ~90 seconds. Pick what you&apos;re aiming for right now so we tailor your Live Public Card—or jump straight in.
        </p>
      </div>

      <div
        role="group"
        aria-label="Choose your primary focus"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {INTENT_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isSelected = selectedIntent === option.intent;

          return (
            <motion.button
              key={option.intent}
              type="button"
              aria-pressed={isSelected}
              whileHover={shouldReduce ? undefined : { y: -2 }}
              whileTap={shouldReduce ? undefined : { scale: 0.985 }}
              transition={shouldReduce ? { duration: 0 } : { duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onMouseEnter={() => onHoverIntent(true)}
              onMouseLeave={() => onHoverIntent(false)}
              onFocus={() => onHoverIntent(true)}
              onBlur={() => onHoverIntent(false)}
              onClick={() => {
                onboardingSfx.chipTap();
                onSelectIntent(option.intent);
              }}
              className={cn(
                'group relative flex min-h-[88px] flex-col items-start justify-between gap-2 rounded-xl border p-4 text-left transition-colors duration-fast ease-standard',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                isSelected
                  ? 'border-brand bg-brand-soft shadow-sm'
                  : 'border-edge bg-surface-sunken/50 hover:border-brand-ring hover:bg-surface',
              )}
            >
              {isSelected && (
                <motion.span
                  layoutId={shouldReduce ? undefined : 'welcome-intent-ring'}
                  transition={shouldReduce ? { duration: 0 } : MOTION_SPRINGS.tab}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-brand-ring/50"
                />
              )}
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className={cn(
                    'inline-flex size-9 items-center justify-center rounded-lg',
                    isSelected
                      ? 'bg-brand text-on-primary'
                      : 'bg-surface text-ink-brand border border-edge',
                  )}
                >
                  <Icon className="size-4" aria-hidden={true} />
                </span>
                <kbd
                  aria-hidden="true"
                  className="rounded-md border border-edge bg-surface px-2 py-0.5 font-mono text-xs text-ink-muted"
                >
                  {option.shortcut}
                </kbd>
              </div>

              <div>
                <p
                  className={cn(
                    'font-ui text-sm font-bold',
                    isSelected ? 'text-ink-brand' : 'text-ink',
                  )}
                >
                  {option.title}
                </p>
                <p className="mt-0.5 font-body text-xs leading-relaxed text-ink-secondary">
                  {option.subtitle}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-4">
        <p className="font-ui text-xs text-ink-muted">
          Tip: Press <kbd className="rounded border border-edge px-1.5 py-0.5 font-mono">1</kbd>–
          <kbd className="rounded border border-edge px-1.5 py-0.5 font-mono">4</kbd> or click a tile, then continue.
        </p>

        <Button
          variant="primary"
          size="lg"
          loading={isSaving}
          icon={ArrowRight}
          iconPosition="end"
          onClick={onNext}
          className="min-h-[44px] w-full sm:w-auto"
        >
          Let&apos;s Build My Card
        </Button>
      </div>
    </Card>
  );
};
