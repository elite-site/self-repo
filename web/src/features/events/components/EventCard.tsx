import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Clock, CheckCircle2, ChevronRight, Lock } from 'lucide-react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionReduced } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/cn';
import { Event, classifyEventState } from '../types';

interface EventCardProps {
  event: Event;
  isRegistered?: boolean;
  layoutMode?: 'grid' | 'list';
}

const eventDateParts = (value?: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return {
    month: date.toLocaleDateString(undefined, { month: 'short' }).toUpperCase(),
    day: date.toLocaleDateString(undefined, { day: '2-digit' }),
    full: date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long' }),
  };
};

export const EventCard: React.FC<EventCardProps> = ({
  event: e,
  isRegistered,
  layoutMode = 'grid',
}) => {
  const shouldReduce = useReducedMotion();
  const parts = eventDateParts(e.date);
  const isList = layoutMode === 'list';
  const eventState = classifyEventState(e);
  const statusBadgeClass =
    eventState.badgeLabel === 'Open'
      ? 'badge badge-pending'
      : eventState.badgeLabel === 'Closed'
        ? 'badge badge-draft'
        : 'badge badge-rejected';

  return (
    <motion.article
      layout={!shouldReduce}
      transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
      whileHover={shouldReduce ? undefined : { y: -2 }}
      style={{ viewTransitionName: `event-card-${e.id}` }}
      className={cn(
        'card card-interactive group overflow-hidden p-6 rounded-2xl border border-edge bg-surface shadow-card transition-colors hover:border-edge-strong hover:shadow-card-hover',
        isList
          ? 'flex flex-col sm:flex-row sm:items-center justify-between gap-4'
          : 'flex flex-col justify-between',
      )}
      role="listitem"
    >
      <div className={cn('space-y-3', isList && 'flex-1 min-w-0')}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-brand">{e.type || 'EVENT'}</span>
            {isRegistered ? (
              <span className="badge badge-approved inline-flex items-center gap-1">
                <CheckCircle2 size={12} strokeWidth={2.5} aria-hidden="true" />
                Registered
              </span>
            ) : (
              <span className={cn(statusBadgeClass, 'inline-flex items-center gap-1')}>
                {eventState.isOpenForRegistration ? (
                  <Clock size={12} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Lock size={12} strokeWidth={2} aria-hidden="true" />
                )}
                {eventState.badgeLabel}
              </span>
            )}
          </div>

          {parts && !isList && (
            <div className="flex flex-col items-center rounded-xl border border-edge bg-surface-sunken px-2.5 py-1 text-center shrink-0">
              <span className="text-label-xs font-mono font-bold uppercase tracking-wider text-ink-muted">
                {parts.month}
              </span>
              <span className="font-mono text-lg font-extrabold text-ink leading-tight tabular-nums">
                {parts.day}
              </span>
            </div>
          )}
        </div>

        <div>
          <h2 className="font-heading text-headline-sm-mobile sm:text-headline-sm font-bold text-ink group-hover:text-ink-brand transition-colors">
            <Link
              to={`/events/${e.id}`}
              className="line-clamp-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
            >
              {e.title}
            </Link>
          </h2>
          {e.description && (
            <p className={cn('mt-1.5 text-body-sm text-ink-secondary', isList ? 'line-clamp-2' : 'line-clamp-3')}>
              {e.description}
            </p>
          )}
        </div>
      </div>

      <div
        className={cn(
          'flex items-center justify-between gap-4',
          isList ? 'sm:flex-col sm:items-end shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-edge' : 'mt-6 border-t border-edge pt-4',
        )}
      >
        <span className="font-mono text-label-sm text-ink-muted tabular-nums">
          {parts ? parts.full : 'Date TBA'}
        </span>

        <Link
          to={`/events/${e.id}`}
          className="inline-flex min-h-[44px] items-center gap-1 text-label-sm font-semibold text-ink-brand hover:underline"
          aria-label={`View details for ${e.title}`}
        >
          <span>View details</span>
          <ChevronRight size={14} strokeWidth={2.5} aria-hidden="true" />
        </Link>
      </div>
    </motion.article>
  );
};
