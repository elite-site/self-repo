import React from 'react';
import { Vote, BarChart3, CheckCircle, XCircle } from 'lucide-react';
import { VotingCampaign } from '../types';
import { VotingStatusBadge } from './EventStatusBadge';
import { BentoCard, MorphActionButton } from '@/shared/motion';

export interface VotingCampaignCardProps {
  campaign: VotingCampaign;
  activating: string | null;
  onActivate: (id: string) => void;
  onClose: (id: string) => void;
}

export const VotingCampaignCard: React.FC<VotingCampaignCardProps> = ({
  campaign: c,
  activating,
  onActivate,
  onClose,
}) => {
  return (
    <BentoCard className="p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5 mb-1">
            <h3 className="text-sm font-display font-bold text-ink truncate">{c.title}</h3>
            <VotingStatusBadge status={c.status} />
          </div>
          <p className="text-xs text-ink-muted mb-2">
            Event: {c.eventId === 'self-introduction-2026' || c.eventTitle === 'Self Introduction' ? 'No event' : c.eventTitle || 'No event'}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-ink-muted">
            <span className="inline-flex items-center gap-1"><Vote className="w-3.5 h-3.5" /> {c.totalVotes} votes</span>
            <span className="inline-flex items-center gap-1"><BarChart3 className="w-3.5 h-3.5" /> {c.candidateCount} candidates</span>
            {c.votingStart && <span>Opens: {new Date(c.votingStart).toLocaleString()}</span>}
            {c.votingEnd && <span>Closes: {new Date(c.votingEnd).toLocaleString()}</span>}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {c.status === 'DRAFT' && (
            <MorphActionButton
              status={activating === c.id ? 'loading' : 'idle'}
              idleLabel="Activate"
              loadingLabel="Activating"
              icon={<CheckCircle className="w-3.5 h-3.5" />}
              onClick={() => onActivate(c.id)}
              className="bg-status-solid-approved text-on-primary hover:opacity-90"
            />
          )}
          {c.status === 'ACTIVE' && (
            <MorphActionButton
              status="idle"
              idleLabel="Close"
              icon={<XCircle className="w-3.5 h-3.5" />}
              variant="secondary"
              onClick={() => onClose(c.id)}
              className="bg-status-solid-pending text-on-primary border-transparent hover:opacity-90"
            />
          )}
        </div>
      </div>
    </BentoCard>
  );
};
