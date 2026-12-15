import React, { useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';

export interface MorphAccordionProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

export const MorphAccordion: React.FC<MorphAccordionProps> = ({
  title,
  subtitle,
  badge,
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  children,
  className = '',
}) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const shouldReduce = useReducedMotion();
  const headingId = useId();
  const regionId = useId();

  const toggle = () => {
    const next = !isOpen;
    if (!isControlled) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };

  return (
    <div
      className={`rounded-xl border border-edge bg-surface overflow-hidden transition-colors duration-fast ${className}`}
    >
      <button
        id={headingId}
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        aria-controls={regionId}
        className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-fast hover:bg-surface-sunken/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand cursor-pointer"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 font-ui text-sm font-semibold text-ink">
            <span className="truncate">{title}</span>
            {badge}
          </div>
          {subtitle ? (
            <div className="mt-0.5 text-xs text-ink-muted truncate">{subtitle}</div>
          ) : null}
        </div>
        <motion.span
          aria-hidden="true"
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={
            shouldReduce
              ? { duration: 0 }
              : { duration: MOTION_DURATIONS.normal, ease: MOTION_EASINGS.snappy }
          }
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-ink-muted"
        >
          <ChevronDown className="h-4 w-4" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id={regionId}
            role="region"
            aria-labelledby={headingId}
            initial={shouldReduce ? { opacity: 1 } : { height: 0, opacity: 0 }}
            animate={
              shouldReduce
                ? { opacity: 1 }
                : {
                    height: 'auto',
                    opacity: 1,
                    transition: {
                      height: { duration: MOTION_DURATIONS.moderate, ease: MOTION_EASINGS.snappy },
                      opacity: { duration: MOTION_DURATIONS.normal, delay: 0.04 },
                    },
                  }
            }
            exit={
              shouldReduce
                ? { opacity: 0 }
                : {
                    height: 0,
                    opacity: 0,
                    transition: {
                      height: { duration: MOTION_DURATIONS.normal, ease: MOTION_EASINGS.snappy },
                      opacity: { duration: MOTION_DURATIONS.fast },
                    },
                  }
            }
            className="overflow-hidden"
          >
            <div className="border-t border-edge px-4 py-3 text-sm text-ink-secondary">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
