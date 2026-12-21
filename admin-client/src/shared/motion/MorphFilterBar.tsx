import React, { useId } from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS } from '@/shared/lib/motion';

export interface MorphFilterOption<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface MorphFilterBarProps<T extends string = string> {
  options: MorphFilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId?: string;
  ariaLabel?: string;
  className?: string;
}

export function MorphFilterBar<T extends string = string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel = 'Filter options',
  className = '',
}: MorphFilterBarProps<T>): React.ReactElement {
  const shouldReduce = useReducedMotion();
  const autoId = useId();
  const pillId = layoutId ?? `morph-filter-pill-${autoId}`;

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center gap-1 rounded-xl border border-edge bg-surface-sunken p-1 ${className}`}
    >
      {options.map((option) => {
        const isActive = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            aria-pressed={isActive}
            className={`relative shrink-0 inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-lg px-3 py-1.5 font-ui text-xs font-medium whitespace-nowrap transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer ${
              isActive
                ? 'text-brand-soft-text font-semibold'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={shouldReduce ? undefined : pillId}
                aria-hidden="true"
                transition={MOTION_SPRINGS.tab}
                className="absolute inset-0 rounded-lg bg-surface border border-edge shadow-xs"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {option.icon ? <span aria-hidden="true">{option.icon}</span> : null}
              <span>{option.label}</span>
              {typeof option.count === 'number' ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-xs tabular-nums leading-none ${
                    isActive
                      ? 'bg-brand-soft text-brand-soft-text'
                      : 'bg-surface-inset text-ink-muted'
                  }`}
                >
                  {option.count}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
