import React from 'react';
import { Mail, Check, X } from 'lucide-react';
import { BentoCard } from '@/shared/motion';
import { TeamInvitation } from '../types';

interface TeamInvitationsListProps {
  invitations: TeamInvitation[];
  onAccept: (id: string) => void;
  onDecline: (id: string) => void;
}

export const TeamInvitationsList: React.FC<TeamInvitationsListProps> = ({
  invitations,
  onAccept,
  onDecline,
}) => {
  if (invitations.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Mail className="w-4 h-4 text-status-review" aria-hidden="true" />
        <h2 className="text-body-md font-bold text-ink font-heading">
          Pending team invitations ({invitations.length})
        </h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {invitations.map((inv) => (
          <BentoCard
            key={inv.id}
            interactive
            className="border-status-review/25 p-5 flex flex-col justify-between space-y-4"
          >
            <div>
              <span className="badge badge-review">Invitation</span>
              <h3 className="font-bold text-body-sm text-ink font-heading mt-2">
                {inv.team?.name || 'Hackathon Squad'}
              </h3>
              <p className="text-body-sm text-ink-secondary mt-0.5">
                {inv.team?.event?.name || inv.team?.event?.title || inv.event?.name || inv.event?.title
                  ? `For ${inv.team?.event?.name || inv.team?.event?.title || inv.event?.name || inv.event?.title}`
                  : 'Standalone Project Team'}
              </p>
            </div>
            <div className="flex gap-2 pt-3 border-t border-edge">
              <button
                type="button"
                onClick={() => onAccept(inv.id)}
                className="btn btn-primary min-h-[44px] flex-1 flex justify-center items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" /> Accept
              </button>
              <button
                type="button"
                onClick={() => onDecline(inv.id)}
                className="btn btn-ghost min-h-[44px] flex-1 flex justify-center items-center gap-1.5"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" /> Decline
              </button>
            </div>
          </BentoCard>
        ))}
      </div>
    </div>
  );
};
