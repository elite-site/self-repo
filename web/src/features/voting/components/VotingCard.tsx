import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Clock, Lock, Users } from 'lucide-react';
import { BentoCard, CountUpNumber, MorphActionButton } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS, transitionReduced } from '@/shared/lib/motion';
import { VotingCampaign } from '../types';

interface VotingCardProps {
  campaign: VotingCampaign;
  index?: number;
  onOpenVote: (campaign: VotingCampaign) => void;
}

export const VotingCard: React.FC<VotingCardProps> = ({ campaign: c, index = 0, onOpenVote }) => {
  const shouldReduce = useReducedMotion();
  const formatDate = (date?: string) => (date ? new Date(date).toLocaleDateString() : 'To be announced');
  const candidateCount = c.candidates?.length || 0;
  const hasVoted = Boolean(c.hasVoted);
  const isClosed =
    c.computedStatus === 'CLOSED' || c.status === 'CLOSED' || c.status === 'FINALIZED';
  const notStarted = c.computedStatus === 'NOT_STARTED' || c.status === 'SCHEDULED';
  const hasResults =
    typeof c.totalVotes === 'number' ||
    Boolean(c.candidates?.some((cand) => typeof cand.voteCount === 'number'));
  const endDate = c.endDate ?? c.endsAt;

  const badge = hasVoted
    ? { className: 'badge badge-approved', icon: CheckCircle2, label: 'Voted' }
    : isClosed
      ? { className: 'badge badge-draft', icon: Lock, label: 'Closed' }
      : notStarted
        ? { className: 'badge badge-draft', icon: Clock, label: 'Upcoming' }
        : { className: 'badge badge-pending', icon: Clock, label: 'Active' };
  const BadgeIcon = badge.icon;

  const ctaDisabled = (hasVoted && !hasResults) || isClosed || notStarted;
  const ctaLabel = hasVoted
    ? hasResults
      ? 'View Results'
      : 'Ballot Submitted'
    : isClosed
      ? 'Voting Closed'
      : notStarted
        ? 'Not Started'
        : 'View Candidates & Vote';

  return (
    <motion.div
      initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        shouldReduce
          ? transitionReduced
          : {
              duration: MOTION_DURATIONS.moderate,
              delay: Math.min(index * 0.06, 0.3),
              ease: MOTION_EASINGS.snappy,
            }
      }
      role="listitem"
    >
      <BentoCard interactive className="p-0 overflow-hidden flex flex-col justify-between text-left">
        <div className="p-6 space-y-3">
          <div className="flex justify-between items-start gap-2">
            <h3 className="text-body-md font-bold text-ink font-heading">{c.title}</h3>
            <span className={`${badge.className} flex items-center gap-1 shrink-0`}>
              <BadgeIcon className="w-3 h-3" aria-hidden="true" />
              {badge.label}
            </span>
          </div>
          {c.description && (
            <p className="text-body-sm text-ink-secondary leading-relaxed">{c.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label-sm text-ink-muted font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              <span>
                <CountUpNumber value={candidateCount} duration={0.45} /> Candidates running for election
              </span>
            </span>
            {typeof c.totalVotes === 'number' && (
              <span>{c.totalVotes} votes cast</span>
            )}
          </div>
        </div>

        <div className="bg-surface-sunken px-6 py-4 border-t border-edge flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-xs text-ink-secondary font-medium tabular-nums">
            Ends {formatDate(endDate)}
          </span>
          <MorphActionButton
            status="idle"
            disabled={ctaDisabled}
            onClick={() => onOpenVote(c)}
            label={ctaLabel}
            aria-label={`${ctaLabel} for ${c.title}`}
            className="text-xs px-4"
          />
        </div>
      </BentoCard>
    </motion.div>
  );
};
