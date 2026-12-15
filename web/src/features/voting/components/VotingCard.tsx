import React from 'react';
import { motion } from 'framer-motion';
import { Clock, Users } from 'lucide-react';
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
            <span className="badge badge-pending flex items-center gap-1 shrink-0">
              <Clock className="w-3 h-3" aria-hidden="true" />
              Active
            </span>
          </div>
          <p className="text-body-sm text-ink-secondary leading-relaxed">{c.description}</p>
          <div className="flex items-center gap-1.5 text-label-sm text-ink-muted font-mono tabular-nums">
            <Users className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
            <span>
              <CountUpNumber value={candidateCount} duration={0.45} /> Candidates running for election
            </span>
          </div>
        </div>

        <div className="bg-surface-sunken px-6 py-4 border-t border-edge flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-xs text-ink-secondary font-medium tabular-nums">
            Ends {formatDate(c.endDate)}
          </span>
          <MorphActionButton
            status="idle"
            onClick={() => onOpenVote(c)}
            label="View Candidates & Vote"
            aria-label={`View candidates and vote in ${c.title}`}
            className="text-xs px-4"
          />
        </div>
      </BentoCard>
    </motion.div>
  );
};
