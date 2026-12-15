import React, { useId } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionFast } from '@/shared/lib/motion';

export interface MorphFilterItem<T extends string = string> {
  value: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface MorphFilterBarProps<T extends string = string> {
  items: ReadonlyArray<MorphFilterItem<T>>;
  value: T;
  onChange: (value: T) => void;
  layoutId?: string;
  ariaLabel?: string;
  showActiveCheck?: boolean;
  className?: string;
}

const LIQUID_CAPSULE_SPRING = { type: 'spring', stiffness: 420, damping: 32 } as const;

/**
 * Pill tabs / filter chips with a Framer Motion `layoutId` sliding ELITE Red
 * capsule and an icon morph (`Check` on active). GPU-safe & reduced-motion aware.
 */
export function MorphFilterBar<T extends string = string>({
  items,
  value,
  onChange,
  layoutId,
  ariaLabel = 'Filter options',
  showActiveCheck = true,
  className,
}: MorphFilterBarProps<T>): React.ReactElement {
  const autoId = useId();
  const pillLayoutId = layoutId ?? `morph-filter-pill-${autoId}`;
  const shouldReduce = useReducedMotion();

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-2xl border border-edge bg-surface-sunken/80 p-1.5',
        className,
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'relative inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 font-ui text-label-md font-semibold transition-colors duration-quick',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
              active ? 'text-on-primary' : 'text-ink-secondary hover:text-ink',
            )}
          >
            {active ? (
              shouldReduce ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-xl bg-brand shadow-brand"
                />
              ) : (
                <motion.span
                  layoutId={pillLayoutId}
                  aria-hidden="true"
                  transition={LIQUID_CAPSULE_SPRING}
                  className="pointer-events-none absolute inset-0 rounded-xl bg-brand shadow-brand"
                />
              )
            ) : null}

            {(showActiveCheck || item.icon) && (
              <span className="relative z-10 flex shrink-0 items-center justify-center">
                {shouldReduce ? (
                  active && showActiveCheck ? (
                    <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    item.icon ?? null
                  )
                ) : (
                  <AnimatePresence mode="wait" initial={false}>
                    {active && showActiveCheck ? (
                      <motion.span
                        key="active-check"
                        initial={{ scale: 0.5, opacity: 0, rotate: -25 }}
                        animate={{ scale: 1, opacity: 1, rotate: 0 }}
                        exit={{ scale: 0.5, opacity: 0 }}
                        transition={MOTION_SPRINGS.spring}
                        className="flex items-center justify-center"
                      >
                        <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                      </motion.span>
                    ) : item.icon ? (
                      <motion.span
                        key="idle-icon"
                        initial={{ scale: 0.85, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.85, opacity: 0 }}
                        transition={transitionFast}
                        className="flex items-center justify-center"
                      >
                        {item.icon}
                      </motion.span>
                    ) : null}
                  </AnimatePresence>
                )}
              </span>
            )}

            <span className="relative z-10 whitespace-nowrap">{item.label}</span>

            {typeof item.count === 'number' && (
              <span
                className={cn(
                  'relative z-10 rounded-full px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-none tabular-nums',
                  active ? 'bg-on-primary/20 text-on-primary' : 'bg-surface text-ink-muted',
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
