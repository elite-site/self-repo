import React from 'react';
import { Layers, CheckCircle2, Clock, UserCheck, X, Users } from 'lucide-react';
import { RegistrationStats } from '../types';
import { BentoCard, CountUpNumber } from '@/shared/motion';

export const RegistrationStatsCards: React.FC<{ stats: RegistrationStats }> = ({ stats }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      <BentoCard className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-ink-muted">Total</span>
          <Layers className="w-4 h-4 text-status-approved" />
        </div>
        <CountUpNumber
          value={stats.total}
          className="text-2xl font-semibold text-ink mt-2 block"
        />
        <div className="text-xs text-ink-muted mt-0.5">All applications</div>
      </BentoCard>

      <BentoCard className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-ink-muted">Confirmed</span>
          <CheckCircle2 className="w-4 h-4 text-status-approved" />
        </div>
        <CountUpNumber
          value={stats.confirmed}
          className="text-2xl font-semibold text-status-approved mt-2 block"
        />
        <div className="text-xs text-status-approved/80 font-medium mt-0.5">Approved &amp; active</div>
      </BentoCard>

      <BentoCard className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-ink-muted">Pending</span>
          <Clock className="w-4 h-4 text-status-pending" />
        </div>
        <CountUpNumber
          value={stats.pending}
          className="text-2xl font-semibold text-status-pending mt-2 block"
        />
        <div className="text-xs text-status-pending/80 font-medium mt-0.5">Requires review</div>
      </BentoCard>

      <BentoCard className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-ink-muted">Waitlist</span>
          <UserCheck className="w-4 h-4 text-status-approved" />
        </div>
        <CountUpNumber
          value={stats.waitlisted}
          className="text-2xl font-semibold text-status-approved mt-2 block"
        />
        <div className="text-xs text-status-approved/80 font-medium mt-0.5">Backup roster</div>
      </BentoCard>

      <BentoCard className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-ink-muted">Cancelled</span>
          <X className="w-4 h-4 text-ink-muted" />
        </div>
        <CountUpNumber
          value={stats.cancelled + stats.rejected}
          className="text-2xl font-semibold text-ink-secondary mt-2 block"
        />
        <div className="text-xs text-ink-muted mt-0.5">Withdrawn/rejected</div>
      </BentoCard>

      <BentoCard className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-ink-muted">Teams</span>
          <Users className="w-4 h-4 text-status-review" />
        </div>
        <CountUpNumber
          value={stats.totalTeams ?? 0}
          className="text-2xl font-semibold text-status-review mt-2 block"
        />
        <div className="text-xs text-status-review/80 font-medium mt-0.5 font-mono tabular-nums">
          {stats.completedTeams ?? 0} completed
        </div>
      </BentoCard>
    </div>
  );
};
