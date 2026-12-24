import React from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';

export interface BentoCardProps {
  children: React.ReactNode;
  className?: string;
  spotlight?: boolean;
  hoverLift?: boolean;
  onClick?: () => void;
}

export const BentoCard: React.FC<BentoCardProps> = ({
  children,
  className = '',
  spotlight = true,
  hoverLift = true,
  onClick,
}) => {
  const shouldReduce = useReducedMotion();

  return (
    <motion.div
      onClick={onClick}
      whileHover={
        hoverLift && !shouldReduce
          ? {
              y: -2,
              transition: { duration: MOTION_DURATIONS.quick, ease: MOTION_EASINGS.snappy },
            }
          : undefined
      }
      className={`group/bento relative overflow-hidden rounded-2xl border border-edge bg-surface p-5 shadow-card transition-colors duration-fast hover:border-edge-strong ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {spotlight && !shouldReduce ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-brand/5 opacity-0 transition-opacity duration-normal group-hover/bento:opacity-100"
        />
      ) : null}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
};
