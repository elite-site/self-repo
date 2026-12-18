import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trash2, ExternalLink, Loader2 } from 'lucide-react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionReduced } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/cn';
import { EventRegistration } from '../types';

interface RegistrationCardProps {
  registration: EventRegistration;
  cancelling: boolean;
  onCancel: (id: string) => void;
  layoutMode?: 'grid' | 'list';
}

export const RegistrationCard: React.FC<RegistrationCardProps> = ({
  registration: r,
  cancelling,
  onCancel,
  layoutMode = 'grid',
}) => {
  const shouldReduce = useReducedMotion();
  const event = r.event || { title: 'Department Event', type: 'COMPETITION', date: undefined };
  const formatDate = (date?: string) =>
    date ? new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'REGISTERED':
      case 'CONFIRMED':
        return { className: 'badge badge-approved', label: 'Registered' };
      case 'WAITLISTED':
        return { className: 'badge badge-draft', label: 'Waitlisted' };
      default:
        return { className: 'badge badge-pending', label: 'Pending' };
    }
  };

  const badge = getStatusBadge(r.status);
  const isList = layoutMode === 'list';

  return (
    <motion.div
      layout={!shouldReduce}
      transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
      style={{ viewTransitionName: `registration-card-${r.id}` }}
      className={cn(
        'surface rounded-2xl border border-edge overflow-hidden hover:border-brand-hover hover:shadow-card-hover transition-colors flex',
        isList ? 'flex-col sm:flex-row sm:items-center justify-between' : 'flex-col justify-between',
      )}
      role="listitem"
    >
      <div className={cn('p-5 space-y-3', isList && 'flex-1 min-w-0')}>
        <div className="flex items-start justify-between gap-2">
          <span className="badge badge-brand text-xs uppercase">{event.type || 'Event'}</span>
          <span className={badge.className}>{badge.label}</span>
        </div>

        <h3 className="font-bold text-body-md text-ink font-heading leading-snug">
          <Link to={`/events/${r.eventId}`} className="hover:text-brand transition-colors">
            {event.title}
          </Link>
        </h3>

        <div className="text-body-sm text-ink-secondary space-y-1 font-mono text-xs tabular-nums">
          <div>
            <span className="text-ink-muted font-sans">Scheduled:</span>{' '}
            <span className="font-medium text-ink">{formatDate(event.date)}</span>
          </div>
          {r.team && (
            <div>
              <span className="text-ink-muted font-sans">Team:</span>{' '}
              <Link
                to={`/teams?teamId=${encodeURIComponent(r.team.id)}`}
                className="font-medium text-ink-brand font-sans hover:underline"
              >
                {r.team.name}
              </Link>
            </div>
          )}
          <div>
            <span className="text-ink-muted font-sans">Registered:</span>{' '}
            <span>{formatDate(r.registeredAt || r.createdAt)}</span>
          </div>
        </div>
      </div>

      <div
        className={cn(
          'bg-surface-sunken px-5 py-3 flex items-center justify-between gap-4',
          isList ? 'border-t sm:border-t-0 sm:border-l border-edge sm:flex-col sm:items-end sm:self-stretch sm:justify-center shrink-0' : 'border-t border-edge',
        )}
      >
        <Link
          to={`/events/${r.eventId}`}
          className="min-h-[44px] text-label-sm font-bold text-brand hover:underline inline-flex items-center gap-1"
        >
          <span>Event details</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>

        <button
          type="button"
          onClick={() => onCancel(r.id)}
          disabled={cancelling}
          className="min-h-[44px] px-2 text-label-sm text-ink-muted hover:text-status-rejected flex items-center gap-1 cursor-pointer transition-colors"
          aria-label={`Cancel registration for ${event.title}`}
        >
          {cancelling ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>Cancel</span>
        </button>
      </div>
    </motion.div>
  );
};
