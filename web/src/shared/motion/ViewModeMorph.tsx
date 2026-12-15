import React, { useId } from 'react';
import { motion } from 'framer-motion';
import { LayoutGrid, List, Table2, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

export type ViewMode = 'grid' | 'list' | 'table';

export interface ViewModeMorphProps {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
  modes?: ReadonlyArray<ViewMode>;
  layoutId?: string;
  ariaLabel?: string;
  className?: string;
}

const MODE_META: Record<ViewMode, { label: string; icon: LucideIcon }> = {
  grid: { label: 'Grid', icon: LayoutGrid },
  list: { label: 'List', icon: List },
  table: { label: 'Table', icon: Table2 },
};

const SEGMENT_SPRING = { type: 'spring', stiffness: 420, damping: 32 } as const;

/**
 * Segmented Grid / List / Table toggle with a smooth `layoutId` pill morph.
 */
export const ViewModeMorph: React.FC<ViewModeMorphProps> = ({
  value,
  onChange,
  modes = ['grid', 'list'],
  layoutId,
  ariaLabel = 'View layout',
  className,
}) => {
  const autoId = useId();
  const pillLayoutId = layoutId ?? `view-mode-pill-${autoId}`;
  const shouldReduce = useReducedMotion();

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-1 rounded-xl border border-edge bg-surface-sunken p-1',
        className,
      )}
    >
      {modes.map((mode) => {
        const meta = MODE_META[mode];
        const Icon = meta.icon;
        const active = value === mode;

        return (
          <button
            key={mode}
            type="button"
            aria-label={`${meta.label} view`}
            aria-pressed={active}
            onClick={() => onChange(mode)}
            className={cn(
              'relative inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 font-ui text-label-sm font-semibold transition-colors duration-quick',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
              active ? 'text-ink' : 'text-ink-muted hover:text-ink',
            )}
          >
            {active ? (
              shouldReduce ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-lg border border-edge bg-surface shadow-xs"
                />
              ) : (
                <motion.span
                  layoutId={pillLayoutId}
                  aria-hidden="true"
                  transition={SEGMENT_SPRING}
                  className="pointer-events-none absolute inset-0 rounded-lg border border-edge bg-surface shadow-xs"
                />
              )
            ) : null}

            <Icon
              size={15}
              strokeWidth={active ? 2.1 : 1.75}
              aria-hidden="true"
              className={cn('relative z-10', active && 'text-ink-brand')}
            />
            <span className="relative z-10 hidden sm:inline">{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
};
