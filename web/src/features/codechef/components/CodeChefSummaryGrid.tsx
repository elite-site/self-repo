import React from 'react';
import { Trophy, Award, Star, Flame, Calendar, CheckSquare, TrendingUp, Percent } from 'lucide-react';
import { BentoCard, CountUpNumber } from '@/shared/motion';
import type { CodeChefDetails } from '../types';

interface CodeChefSummaryGridProps {
  summary: CodeChefDetails['summary'];
}

export const CodeChefSummaryGrid: React.FC<CodeChefSummaryGridProps> = ({ summary }) => {
  const items: Array<{
    title: string;
    numeric?: number;
    prefix?: string;
    suffix?: string;
    fallback?: string;
    subtitle: string;
    icon: React.ReactNode;
    accentClass: string;
  }> = [
    {
      title: 'Current Rating',
      numeric: summary.currentRating !== null ? summary.currentRating : undefined,
      fallback: 'Unrated',
      subtitle: summary.stars ? `${summary.stars}★ CodeChef Division` : 'No rating yet',
      icon: <Star className="h-5 w-5 text-award-gold" aria-hidden="true" />,
      accentClass: 'border-edge bg-surface-sunken/40',
    },
    {
      title: 'Max Rating',
      numeric: summary.maxRating !== null ? summary.maxRating : undefined,
      fallback: '—',
      subtitle: 'Peak Contest Rating',
      icon: <TrendingUp className="h-5 w-5 text-status-approved" aria-hidden="true" />,
      accentClass: 'border-edge bg-surface-sunken/40',
    },
    {
      title: 'Global Rank',
      numeric: summary.globalRanking || undefined,
      prefix: '#',
      fallback: '—',
      subtitle: summary.topPercentage ? `Top ${summary.topPercentage}%` : 'Worldwide Rank',
      icon: <Trophy className="h-5 w-5 text-ink-brand" aria-hidden="true" />,
      accentClass: 'border-edge bg-surface-sunken/40',
    },
    {
      title: 'Problems Solved',
      numeric: summary.totalSolved ?? 0,
      subtitle: 'Practice & Contests',
      icon: <CheckSquare className="h-5 w-5 text-ink-brand" aria-hidden="true" />,
      accentClass: 'border-edge bg-surface-sunken/40',
    },
    {
      title: 'Contests',
      numeric: summary.totalContests ?? 0,
      subtitle: 'Rated Contests',
      icon: <Calendar className="h-5 w-5 text-status-review" aria-hidden="true" />,
      accentClass: 'border-edge bg-surface-sunken/40',
    },
    {
      title: 'Streak',
      numeric: summary.currentStreak ?? 0,
      suffix: 'd',
      subtitle: `Longest: ${summary.longestStreak ?? 0} days`,
      icon: <Flame className="h-5 w-5 text-brand" aria-hidden="true" />,
      accentClass: 'border-edge bg-surface-sunken/40',
    },
    {
      title: 'Active Days',
      numeric: summary.totalActiveDays ?? 0,
      subtitle: 'Problem solving activity',
      icon: <Percent className="h-5 w-5 text-status-approved" aria-hidden="true" />,
      accentClass: 'border-edge bg-surface-sunken/40',
    },
    {
      title: 'Badges Earned',
      numeric: summary.badgesCount ?? 0,
      subtitle: 'CodeChef Achievements',
      icon: <Award className="h-5 w-5 text-award-gold" aria-hidden="true" />,
      accentClass: 'border-edge bg-surface-sunken/40',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
      {items.map((it) => (
        <BentoCard
          key={it.title}
          spotlight
          className={`flex flex-col justify-between p-4 ${it.accentClass}`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="font-ui text-xs font-semibold text-ink-muted">{it.title}</span>
            <div className="rounded-lg border border-edge bg-surface p-1.5">{it.icon}</div>
          </div>
          <div>
            <div className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
              {typeof it.numeric === 'number' ? (
                <CountUpNumber value={it.numeric} prefix={it.prefix} suffix={it.suffix} />
              ) : (
                <span className="font-mono tabular-nums">{it.fallback}</span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-ink-muted">{it.subtitle}</p>
          </div>
        </BentoCard>
      ))}
    </div>
  );
};
