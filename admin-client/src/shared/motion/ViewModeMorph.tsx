import React, { useId } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import { LayoutGrid, List, Table2 } from 'lucide-react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, MOTION_EASINGS } from '@/shared/lib/motion';

export type AdminViewMode = 'grid' | 'list' | 'table';

export interface ViewModeOption<T extends string = AdminViewMode> {
  id: T;
  label: string;
  icon?: React.ReactNode;
}

const DEFAULT_OPTIONS: ViewModeOption<AdminViewMode>[] = [
  { id: 'table', label: 'Table', icon: <Table2 className="w-3.5 h-3.5" /> },
  { id: 'grid', label: 'Cards', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
  { id: 'list', label: 'List', icon: <List className="w-3.5 h-3.5" /> },
];

export interface ViewModeMorphProps<T extends string = AdminViewMode> {
  mode: T;
  onModeChange: (mode: T) => void;
  options?: ViewModeOption<T>[];
  layoutId?: string;
  ariaLabel?: string;
  className?: string;
}

export function ViewModeMorph<T extends string = AdminViewMode>({
  mode,
  onModeChange,
  options,
  layoutId,
  ariaLabel = 'View mode',
  className = '',
}: ViewModeMorphProps<T>): React.ReactElement {
  const shouldReduce = useReducedMotion();
  const autoId = useId();
  const pillId = layoutId ?? `view-mode-pill-${autoId}`;
  const items = (options ?? DEFAULT_OPTIONS) as ViewModeOption<T>[];

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 rounded-xl border border-edge bg-surface-sunken p-1 ${className}`}
    >
      {items.map((item) => {
        const isActive = item.id === mode;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onModeChange(item.id)}
            aria-pressed={isActive}
            aria-label={item.label}
            className={`relative shrink-0 inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-ui text-xs font-medium whitespace-nowrap transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer ${
              isActive ? 'text-ink font-semibold' : 'text-ink-muted hover:text-ink'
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
              {item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
              <span>{item.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface ViewModeStageProps {
  modeKey: string;
  children: React.ReactNode;
  className?: string;
}

export const ViewModeStage: React.FC<ViewModeStageProps> = ({
  modeKey,
  children,
  className = '',
}) => {
  const shouldReduce = useReducedMotion();
  const groupId = useId();

  return (
    <LayoutGroup id={groupId}>
      <motion.div
        key={modeKey}
        layout={!shouldReduce}
        initial={shouldReduce ? false : { opacity: 0.72, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          shouldReduce
            ? { duration: 0 }
            : { duration: 0.22, ease: MOTION_EASINGS.snappy }
        }
        className={className}
      >
        {children}
      </motion.div>
    </LayoutGroup>
  );
};
