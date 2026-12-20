import React from 'react';
import { ActivityHeatmap, formatLocalDateKey } from '@/shared/ui/ActivityHeatmap';
import type { CodeChefDetails } from '../types';

export { formatLocalDateKey };

interface CodeChefHeatmapProps {
  heatmap: CodeChefDetails['heatmap'];
}

export const CodeChefHeatmap: React.FC<CodeChefHeatmapProps> = ({ heatmap }) => {
  const daily = heatmap.dailyContributions || [];
  const activeDays = daily.filter((d) => d.count > 0).length;

  return (
    <ActivityHeatmap
      title="Submission Heatmap"
      subtitle="Your CodeChef submissions over the last 12 months"
      unitSingular="submission"
      unitPlural="submissions"
      totalLabel="Submissions"
      totalCount={heatmap.totalSubmissions ?? 0}
      activeDays={activeDays}
      currentStreak={heatmap.currentStreak ?? 0}
      longestStreak={heatmap.longestStreak ?? 0}
      dailyContributions={daily}
    />
  );
};
