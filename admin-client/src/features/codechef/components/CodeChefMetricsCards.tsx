import React from 'react';
import { Link2, ShieldCheck, Flame, AlertTriangle } from 'lucide-react';
import type { CodeChefAdminStatsResponse } from '../types';
import { BentoCard, CountUpNumber } from '@/shared/motion';

interface CodeChefMetricsCardsProps {
  stats?: CodeChefAdminStatsResponse;
  loading: boolean;
}

export const CodeChefMetricsCards: React.FC<CodeChefMetricsCardsProps> = ({ stats, loading }) => {
  if (loading || !stats) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4" aria-busy="true">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 skeleton rounded-xl" />
        ))}
      </div>
    );
  }

  const verifiedPct =
    stats.connectedCount > 0 ? Math.round((stats.verifiedCount / stats.connectedCount) * 100) : 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
      <BentoCard className="p-4 rounded-xl flex flex-col justify-between">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-ink-muted">Connected Students</span>
          <div className="p-2 rounded-lg border bg-brand-soft border-brand/20">
            <Link2 className="w-5 h-5 text-brand" />
          </div>
        </div>
        <div>
          <div className="text-2xl font-mono font-bold text-ink tabular-nums">
            <CountUpNumber value={stats.connectedCount} />{' '}
            <span className="text-base text-ink-muted font-medium">/ {stats.totalStudents}</span>
          </div>
          <p className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
            {stats.connectedPercentage}% adoption rate
          </p>
        </div>
      </BentoCard>

      <BentoCard className="p-4 rounded-xl flex flex-col justify-between">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-ink-muted">Verified Ownership</span>
          <div className="p-2 rounded-lg border bg-status-approved/10 border-status-approved/20">
            <ShieldCheck className="w-5 h-5 text-status-approved" />
          </div>
        </div>
        <div>
          <div className="text-2xl font-mono font-bold text-ink tabular-nums">
            <CountUpNumber value={stats.verifiedCount} />
          </div>
          <p className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
            {verifiedPct}% of connected
          </p>
        </div>
      </BentoCard>

      <BentoCard className="p-4 rounded-xl flex flex-col justify-between">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-ink-muted">Active This Month</span>
          <div className="p-2 rounded-lg border bg-status-pending/10 border-status-pending/20">
            <Flame className="w-5 h-5 text-status-pending" />
          </div>
        </div>
        <div>
          <div className="text-2xl font-mono font-bold text-ink tabular-nums">
            <CountUpNumber value={stats.activeThisMonthCount} />
          </div>
          <p className="text-xs text-ink-muted mt-0.5">Synced within last 30 days</p>
        </div>
      </BentoCard>

      <BentoCard className="p-4 rounded-xl flex flex-col justify-between">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-ink-muted">Stale / Need Sync</span>
          <div className="p-2 rounded-lg border bg-status-rejected/10 border-status-rejected/20">
            <AlertTriangle className="w-5 h-5 text-status-rejected" />
          </div>
        </div>
        <div>
          <div className="text-2xl font-mono font-bold text-ink tabular-nums">
            <CountUpNumber value={stats.staleCount} />
          </div>
          <p className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
            {stats.errorCount} error accounts
          </p>
        </div>
      </BentoCard>
    </div>
  );
};

export default CodeChefMetricsCards;
