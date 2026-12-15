import React, { useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_EASINGS, transitionReduced } from '@/shared/lib/motion';

export interface MorphAccordionItemData {
  id: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  content: React.ReactNode;
}

export interface MorphAccordionItemProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onToggle?: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

const ACCORDION_TRANSITION = {
  duration: 0.28,
  ease: MOTION_EASINGS.snappy,
} as const;

/**
 * Single expandable card/row that morphs corner radius (`rounded-xl` -> `rounded-2xl`),
 * elevation, and content height smoothly via `AnimatePresence` + `layout`.
 */
export const MorphAccordionItem: React.FC<MorphAccordionItemProps> = ({
  title,
  subtitle,
  badge,
  open: controlledOpen,
  defaultOpen = false,
  onToggle,
  children,
  className,
}) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  const shouldReduce = useReducedMotion();
  const contentId = useId();
  const headerId = useId();

  const handleToggle = () => {
    const next = !open;
    if (!isControlled) setUncontrolledOpen(next);
    onToggle?.(next);
  };

  return (
    <motion.div
      layout={!shouldReduce}
      transition={shouldReduce ? transitionReduced : ACCORDION_TRANSITION}
      className={cn(
        'overflow-hidden border transition-colors duration-quick',
        open
          ? 'rounded-2xl border-brand-ring/50 bg-surface shadow-card'
          : 'rounded-xl border-edge bg-surface hover:border-edge-strong',
        className,
      )}
    >
      <button
        id={headerId}
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={handleToggle}
        className={cn(
          'flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-4 px-5 py-3.5 text-left',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring',
        )}
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-heading text-label-lg font-bold text-ink">{title}</span>
            {badge}
          </div>
          {subtitle ? <div className="text-body-sm text-ink-muted">{subtitle}</div> : null}
        </div>

        <motion.span
          aria-hidden="true"
          animate={{ rotate: open ? 180 : 0 }}
          transition={shouldReduce ? transitionReduced : ACCORDION_TRANSITION}
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-full transition-colors duration-quick',
            open ? 'bg-brand-soft text-brand-soft-text' : 'bg-surface-sunken text-ink-muted',
          )}
        >
          <ChevronDown size={16} strokeWidth={2} />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            id={contentId}
            role="region"
            aria-labelledby={headerId}
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={shouldReduce ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={shouldReduce ? transitionReduced : ACCORDION_TRANSITION}
            className="overflow-hidden"
          >
            <div className="border-t border-edge px-5 py-4 text-body-sm text-ink-secondary">
              {children}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
};

export interface MorphAccordionProps {
  items: ReadonlyArray<MorphAccordionItemData>;
  allowMultiple?: boolean;
  defaultOpenIds?: string[];
  className?: string;
}

export const MorphAccordion: React.FC<MorphAccordionProps> = ({
  items,
  allowMultiple = false,
  defaultOpenIds = [],
  className,
}) => {
  const [openIds, setOpenIds] = useState<string[]>(defaultOpenIds);

  const toggleItem = (id: string, nextOpen: boolean) => {
    setOpenIds((current) => {
      if (!nextOpen) return current.filter((item) => item !== id);
      return allowMultiple ? [...current, id] : [id];
    });
  };

  return (
    <div className={cn('space-y-3', className)}>
      {items.map((item) => (
        <MorphAccordionItem
          key={item.id}
          title={item.title}
          subtitle={item.subtitle}
          badge={item.badge}
          open={openIds.includes(item.id)}
          onToggle={(next) => toggleItem(item.id, next)}
        >
          {item.content}
        </MorphAccordionItem>
      ))}
    </div>
  );
};
