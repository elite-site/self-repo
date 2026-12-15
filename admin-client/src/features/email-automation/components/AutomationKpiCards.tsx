import React from 'react';
import { BentoCard, CountUpNumber } from '@/shared/motion';

export interface AutomationKpiCardsProps {
  total: number;
  activeCount: number;
  templatesCount: number;
}

export const AutomationKpiCards: React.FC<AutomationKpiCardsProps> = ({
  total,
  activeCount,
  templatesCount,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <BentoCard className="p-4">
        <span className="text-xs font-semibold text-ink-muted block mb-1">Total Workflows</span>
        <CountUpNumber value={total} className="text-2xl font-semibold text-ink" />
      </BentoCard>
      <BentoCard className="p-4">
        <span className="text-xs font-semibold text-ink-muted block mb-1">Active Pipelines</span>
        <div className="text-2xl font-semibold text-status-approved">
          <CountUpNumber value={activeCount} suffix=" Active" />
        </div>
      </BentoCard>
      <BentoCard className="p-4">
        <span className="text-xs font-semibold text-ink-muted block mb-1">Prepared Email Templates</span>
        <div className="text-2xl font-semibold text-ink">
          <CountUpNumber value={templatesCount} suffix=" Templates" />
        </div>
      </BentoCard>
    </div>
  );
};
