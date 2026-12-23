import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { client } from '@/shared/api/client';
import { ActivityHeatmap, type ActivityHeatmapDay } from '@/shared/ui/ActivityHeatmap';

interface GithubContributionsResponse {
  username: string;
  totalContributions: number;
  activeDays: number;
  currentStreak: number;
  longestStreak: number;
  dailyContributions: ActivityHeatmapDay[];
}

export const GithubContributionsHeatmap: React.FC = () => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['github', 'contributions'],
    queryFn: async () => {
      const res = await client.get<GithubContributionsResponse>('/student/github/contributions');
      return res.data;
    },
    staleTime: 10 * 60 * 1000,
    retry: false,
  });

  if (isLoading || isError || !data) {
    return null;
  }

  return (
    <ActivityHeatmap
      title="Contribution Heatmap"
      subtitle={`GitHub contributions for @${data.username} over the last 12 months`}
      unitSingular="contribution"
      unitPlural="contributions"
      totalLabel="Contributions"
      totalCount={data.totalContributions}
      activeDays={data.activeDays}
      currentStreak={data.currentStreak}
      longestStreak={data.longestStreak}
      dailyContributions={data.dailyContributions}
    />
  );
};
