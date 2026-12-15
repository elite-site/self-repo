import React, { useCallback, useState } from 'react';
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
  const [cursor, setCursor] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const handleMouseMove = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (!spotlight || shouldReduce) return;
      const rect = event.currentTarget.getBoundingClientRect();
      setCursor({
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        active: true,
      });
    },
    [spotlight, shouldReduce],
  );

  const handleMouseLeave = useCallback(() => {
    setCursor((prev) => (prev.active ? { ...prev, active: false } : prev));
  }, []);

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      whileHover={
        hoverLift && !shouldReduce
          ? {
              y: -2,
              transition: { duration: MOTION_DURATIONS.quick, ease: MOTION_EASINGS.snappy },
            }
          : undefined
      }
      className={`relative overflow-hidden rounded-2xl border border-edge bg-surface p-5 shadow-card transition-colors duration-fast hover:border-edge-strong ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {spotlight && !shouldReduce ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-normal"
          style={{
            opacity: cursor.active ? 1 : 0,
            background: `radial-gradient(280px circle at ${cursor.x}px ${cursor.y}px, color-mix(in srgb, var(--brand) 10%, transparent), transparent 70%)`,
          }}
        />
      ) : null}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
};
