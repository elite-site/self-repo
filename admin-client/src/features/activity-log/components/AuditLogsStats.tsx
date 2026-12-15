import React from 'react';
import { ActivityStats } from '../types';
import { BentoCard, CountUpNumber } from '@/shared/motion';

interface AuditLogsStatsProps {
  stats: ActivityStats;
}

export const AuditLogsStats: React.FC<AuditLogsStatsProps> = ({ stats }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      <BentoCard className="p-4">
        <span className="text-xs font-semibold text-ink-muted block mb-1">
          Total Logged Events
        </span>
        <CountUpNumber
          value={stats.totalActivities}
          className="text-2xl font-semibold text-ink"
        />
      </BentoCard>

      <BentoCard className="p-4">
        <span className="text-xs font-semibold text-ink-muted block mb-1">
          Admin Operations
        </span>
        <div className="text-2xl font-semibold text-status-approved">
          <CountUpNumber value={stats.adminActions} suffix=" Actions" />
        </div>
      </BentoCard>

      <BentoCard className="p-4">
        <span className="text-xs font-semibold text-ink-muted block mb-1">
          System Reliability
        </span>
        <div className="text-2xl font-semibold text-status-approved">
          <CountUpNumber value={stats.successRate} suffix="% Success" />
        </div>
      </BentoCard>

      <BentoCard className="p-4">
        <span className="text-xs font-semibold text-ink-muted block mb-1">
          Errors / Anomalies
        </span>
        <div className="text-2xl font-semibold text-status-rejected">
          <CountUpNumber value={stats.errorsCount} suffix=" Recorded" />
        </div>
      </BentoCard>

      <BentoCard className="p-4">
        <span className="text-xs font-semibold text-ink-muted block mb-1">
          Applications Today
        </span>
        <div className="text-2xl font-semibold text-status-review">
          <CountUpNumber value={stats.applicationsToday} suffix=" Received" />
        </div>
      </BentoCard>
    </div>
  );
};
