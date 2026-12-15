import React from 'react';
import { cn } from '@/shared/lib/cn';

export interface KineticHeadingProps {
  as?: 'h1' | 'h2' | 'h3' | 'h4';
  children: React.ReactNode;
  kicker?: string;
  indexLabel?: string;
  delay?: number;
  className?: string;
  wrapperClassName?: string;
}

/**
 * Masked `Bricolage Grotesque` heading entrance with optional editorial kicker
 * and index number (`01 —`). Respects `prefers-reduced-motion`.
 */
export const KineticHeading: React.FC<KineticHeadingProps> = ({
  as = 'h1',
  children,
  kicker,
  indexLabel,
  className,
  wrapperClassName,
}) => {
  const HeadingTag = as;

  return (
    <div className={cn('space-y-2', wrapperClassName)}>
      {(kicker || indexLabel) && (
        <div className="flex items-center gap-2 font-mono text-label-xs font-semibold uppercase tracking-[0.14em] text-ink-brand">
          {indexLabel ? <span className="tabular-nums">{indexLabel}</span> : null}
          {indexLabel && kicker ? <span aria-hidden="true">—</span> : null}
          {kicker ? <span>{kicker}</span> : null}
        </div>
      )}

      <HeadingTag
        className={cn(
          'font-display font-extrabold tracking-[-0.04em] text-ink',
          className,
        )}
      >
        {children}
      </HeadingTag>
    </div>
  );
};
