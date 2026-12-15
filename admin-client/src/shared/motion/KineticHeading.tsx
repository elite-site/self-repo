import React from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';

export interface KineticHeadingProps {
  as?: 'h1' | 'h2' | 'h3';
  kicker?: string;
  children: React.ReactNode;
  subtitle?: React.ReactNode;
  className?: string;
  headingClassName?: string;
}

export const KineticHeading: React.FC<KineticHeadingProps> = ({
  as = 'h1',
  kicker,
  children,
  subtitle,
  className = '',
  headingClassName = '',
}) => {
  const shouldReduce = useReducedMotion();
  const Tag = as;

  const sizeClass =
    as === 'h1'
      ? 'text-2xl sm:text-3xl lg:text-4xl tracking-tight'
      : as === 'h2'
        ? 'text-xl sm:text-2xl tracking-tight'
        : 'text-lg sm:text-xl tracking-tight';

  return (
    <div className={`space-y-1.5 ${className}`}>
      {kicker ? (
        <motion.p
          initial={shouldReduce ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            shouldReduce
              ? { duration: 0 }
              : { duration: MOTION_DURATIONS.normal, ease: MOTION_EASINGS.snappy }
          }
          className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-brand"
        >
          {kicker}
        </motion.p>
      ) : null}

      <div className="overflow-hidden">
        <motion.div
          initial={shouldReduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            shouldReduce
              ? { duration: 0 }
              : { duration: MOTION_DURATIONS.moderate, ease: MOTION_EASINGS.snappy }
          }
        >
          <Tag
            className={`font-display font-bold text-ink leading-tight ${sizeClass} ${headingClassName}`}
          >
            {children}
          </Tag>
        </motion.div>
      </div>

      {subtitle ? (
        <motion.div
          initial={shouldReduce ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            shouldReduce
              ? { duration: 0 }
              : {
                  duration: MOTION_DURATIONS.moderate,
                  delay: 0.05,
                  ease: MOTION_EASINGS.snappy,
                }
          }
          className="font-body text-sm text-ink-secondary max-w-prose"
        >
          {subtitle}
        </motion.div>
      ) : null}
    </div>
  );
};
