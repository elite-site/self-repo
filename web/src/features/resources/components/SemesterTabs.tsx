import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionReduced } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/cn';

interface SemesterTabsProps {
  allowedSemesters?: number[];
  selectedSemester: number;
  onSelectSemester: (semester: number) => void;
}

export const SemesterTabs: React.FC<SemesterTabsProps> = ({
  allowedSemesters,
  selectedSemester,
  onSelectSemester,
}) => {
  const shouldReduce = useReducedMotion();
  const tabRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  const semesters = React.useMemo(() => {
    if (!allowedSemesters || allowedSemesters.length === 0) return [];
    return [...allowedSemesters].sort((a, b) => a - b);
  }, [allowedSemesters]);

  if (semesters.length <= 1) {
    return null;
  }

  return (
    <div
      role="tablist"
      aria-label="Allowed Semesters"
      className="flex w-full min-w-0 select-none items-center gap-2 overflow-x-auto scroll-smooth overscroll-x-contain pb-2 scrollbar-none"
    >
      {semesters.map((sem, index) => {
        const isSelected = sem === selectedSemester;
        const year = Math.ceil(sem / 2);
        const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          const delta = event.key === 'ArrowRight' ? 1 : -1;
          const nextSem = semesters[(index + delta + semesters.length) % semesters.length];
          onSelectSemester(nextSem);
          tabRefs.current[nextSem]?.focus();
        };
        return (
          <motion.button
            key={sem}
            ref={(el) => {
              tabRefs.current[sem] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            whileTap={shouldReduce ? undefined : { scale: 0.97 }}
            transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
            onClick={() => onSelectSemester(sem)}
            onKeyDown={handleKeyDown}
            className={cn(
              'group shrink-0 inline-flex min-h-[44px] items-center gap-2 px-4 py-2 rounded-xl font-heading text-sm font-bold transition-all duration-150 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
              isSelected
                ? 'bg-brand text-on-primary border-brand shadow-brand'
                : 'bg-surface text-ink-secondary border-edge hover:text-ink hover:border-brand/40 hover:bg-surface-sunken'
            )}
          >
            <span>Semester {sem}</span>
            <span
              className={cn(
                'text-[10px] uppercase font-mono px-1.5 py-0.5 rounded-md transition-colors tabular-nums',
                isSelected
                  ? 'bg-on-primary/20 text-on-primary'
                  : 'bg-surface-sunken text-ink-muted group-hover:text-ink'
              )}
            >
              YEAR {year}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
};

