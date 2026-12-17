/**
 * Metric tile component — DESIGN.md §8 "Metric Tile"
 *
 * Used on every page's quick-stats row. Renders a compact rounded-xl card
 * with an icon, label, animated numeric value, and optional sub-label.
 *
 * Usage:
 *   <MetricTile
 *     icon={<BookOpen size={16} aria-hidden="true" />}
 *     label="Active Courses"
 *     value={8}
 *     suffix=" Modules"
 *   />
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from './Card';
import { useCountUp } from '@/shared/hooks/useCountUp';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';

export interface MetricTileProps {
  /** Lucide icon element. Caller sets size and aria-hidden. */
  icon: React.ReactNode;
  /** Short metric label. e.g. "Coding Streak" */
  label: string;
  /** Numeric value to animate to on mount. */
  value: number;
  /** Optional suffix appended after the number. e.g. " Days" or "/100" */
  suffix?: string;
  /** Optional sub-text below the value. */
  subLabel?: string;
  /** Optional router destination URL */
  to?: string;
  /** Optional click handler */
  onClick?: () => void;
  /** Extra class names on the outer card. */
  className?: string;
}

/**
 * A compact metric display tile with icon, label, and animated count-up value.
 * Matches the DESIGN.md reference mockup's three-tile metrics row.
 */
export const MetricTile: React.FC<MetricTileProps> = ({
  icon,
  label,
  value,
  suffix = '',
  subLabel,
  to,
  onClick,
  className,
}) => {
  const animatedValue = useCountUp(value);
  const shouldReduce = useReducedMotion();
  const interactive = Boolean(to || onClick);

  const content = (
    <>
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-soft-text">
          {icon}
        </span>
        <span className="truncate font-ui text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          {label}
        </span>
      </div>
      <p className="font-ui text-headline-md sm:text-headline-lg font-bold tabular-nums leading-none tracking-tight text-ink">
        {animatedValue}
        {suffix}
      </p>
      {subLabel && (
        <p className="truncate font-body text-xs font-medium text-ink-secondary" title={subLabel}>
          {subLabel}
        </p>
      )}
    </>
  );

  const cardClasses = cn(
    'flex min-h-[44px] flex-col justify-between gap-3 rounded-xl border border-edge bg-surface p-4 sm:p-5 shadow-xs transition-[transform,border-color,box-shadow] duration-quick',
    interactive &&
      'cursor-pointer hover:border-brand/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
    interactive && !shouldReduce && 'hover:-translate-y-0.5',
    className,
  );

  if (to) {
    return (
      <Link
        to={to}
        className="group block h-full rounded-xl no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
      >
        <Card className={cardClasses}>{content}</Card>
      </Link>
    );
  }

  return (
    <Card className={cardClasses} onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}>
      {content}
    </Card>
  );
};
