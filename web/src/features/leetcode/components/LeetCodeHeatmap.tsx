import React from 'react';
import { ActivityHeatmap } from '@/shared/ui/ActivityHeatmap';
import type { LeetCodeHeatmapDay } from '../types';

interface LeetCodeHeatmapProps {
  daily: LeetCodeHeatmapDay[];
  totalSubmissions: number;
  totalActiveDays: number;
  currentStreak: number;
  longestStreak: number;
}

export const LeetCodeHeatmap: React.FC<LeetCodeHeatmapProps> = ({
  daily,
  totalSubmissions,
  totalActiveDays,
  currentStreak,
  longestStreak,
}) => {
  return (
    <ActivityHeatmap
      title="Submission Activity"
      subtitle="Your LeetCode submissions over the last 12 months"
      unitSingular="submission"
      unitPlural="submissions"
      totalLabel="Submissions"
      totalCount={totalSubmissions}
      activeDays={totalActiveDays}
      currentStreak={currentStreak}
      longestStreak={longestStreak}
      dailyContributions={daily}
    />
  );
};
