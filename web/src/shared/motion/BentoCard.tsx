import React, { useRef } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { cn } from '@/shared/lib/cn';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { transitionReduced } from '@/shared/lib/motion';

export interface BentoCardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children: React.ReactNode;
  interactive?: boolean;
  spotlight?: boolean;
}

/**
 * Cursor-reactive Bento surface honoring Light & Dark semantic tokens.
 * Uses CSS custom properties (`--spot-x`, `--spot-y`) on pointer move so
 * spotlight tracking causes zero React re-renders.
 */
export const BentoCard: React.FC<BentoCardProps> = ({
  children,
  interactive = false,
  spotlight = true,
  className,
  onPointerMove,
  onPointerLeave,
  ...rest
}) => {
  const shouldReduce = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const spotlightActive = spotlight && !shouldReduce;

  const handlePointerMove: React.PointerEventHandler<HTMLDivElement> = (event) => {
    onPointerMove?.(event);
    if (!spotlightActive || event.pointerType === 'touch') return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
    el.style.setProperty('--spot-opacity', '1');
  };

  const handlePointerLeave: React.PointerEventHandler<HTMLDivElement> = (event) => {
    onPointerLeave?.(event);
    if (!spotlightActive) return;
    cardRef.current?.style.setProperty('--spot-opacity', '0');
  };

  return (
    <motion.div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      whileHover={interactive && !shouldReduce ? { y: -2 } : undefined}
      transition={
        shouldReduce
          ? transitionReduced
          : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
      }
      className={cn(
        'group relative overflow-hidden rounded-2xl border border-edge bg-surface p-6 shadow-card transition-colors duration-quick',
        interactive && 'hover:border-edge-strong hover:shadow-card-hover',
        className,
      )}
      {...rest}
    >
      {spotlightActive ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-moderate"
          style={{
            opacity: 'var(--spot-opacity, 0)',
            background:
              'radial-gradient(380px circle at var(--spot-x, 50%) var(--spot-y, 50%), color-mix(in srgb, var(--brand) 11%, transparent), transparent 70%)',
          }}
        />
      ) : null}

      <div className="relative z-10">{children}</div>
    </motion.div>
  );
};
