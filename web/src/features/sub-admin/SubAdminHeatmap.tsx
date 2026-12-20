import React from 'react';
import { ActivityHeatmap, formatLocalDateKey } from '@/shared/ui/ActivityHeatmap';
import type { SubAdminHomeData } from './types';

export { formatLocalDateKey };

interface SubAdminHeatmapProps {
  heatmap: SubAdminHomeData['heatmap'];
  title?: string;
  subtitle?: string;
}

export const SubAdminHeatmap: React.FC<SubAdminHeatmapProps> = ({
  heatmap,
  title = 'Personal Activity Heatmap',
  subtitle = 'Your reviews and actions over the last 12 months',
}) => {
  return (
    <ActivityHeatmap
      title={title}
      subtitle={subtitle}
      unitSingular="action"
      unitPlural="actions"
      totalLabel="Total Actions"
      totalCount={heatmap.totalActions}
      activeDays={heatmap.activeDays}
      currentStreak={heatmap.currentStreak}
      longestStreak={heatmap.longestStreak}
      dailyContributions={heatmap.dailyContributions || []}
    />
  );
};
