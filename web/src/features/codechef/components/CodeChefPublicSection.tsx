import React from 'react';
import { Trophy, Star, CheckCircle, Calendar, ExternalLink } from 'lucide-react';
import { Card } from '@/shared/ui/Card';

export interface CodeChefPublicData {
  handle: string;
  currentRating?: number | null;
  stars?: number | null;
  totalSolved?: number | null;
  totalContests?: number | null;
  globalRank?: number | null;
}

interface CodeChefPublicSectionProps {
  data?: CodeChefPublicData | null;
}

export const CodeChefPublicSection: React.FC<CodeChefPublicSectionProps> = ({ data }) => {
  if (!data) return null;

  return (
    <Card className="p-6 border border-edge bg-surface text-ink shadow-sm">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-edge">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-warning-subtle text-warning flex items-center justify-center font-bold text-lg">
            {data.stars ? `${data.stars}★` : 'CC'}
          </div>
          <div>
            <h3 className="font-bold text-base text-ink">Competitive Programming</h3>
            <p className="text-xs text-ink-muted">CodeChef Verified Profile</p>
          </div>
        </div>

        <a
          href={`https://www.codechef.com/users/${encodeURIComponent(data.handle)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-brand hover:underline flex items-center gap-1 font-medium"
        >
          @{data.handle} <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 bg-surface-sunken/50 rounded-xl text-center">
          <div className="flex items-center justify-center gap-1 text-xs text-ink-muted mb-1">
            <Star className="w-3.5 h-3.5 text-warning" /> CodeChef Rating
          </div>
          <span className="font-mono text-xl font-bold tabular-nums text-ink">
            {data.currentRating ? Math.round(data.currentRating) : 'Unrated'}
          </span>
          {data.stars && (
            <p className="text-label-xs text-warning font-semibold mt-0.5 tabular-nums">{data.stars} Star Coder</p>
          )}
        </div>

        <div className="p-3 bg-surface-sunken/50 rounded-xl text-center">
          <div className="flex items-center justify-center gap-1 text-xs text-ink-muted mb-1">
            <CheckCircle className="w-3.5 h-3.5 text-success" /> Problems Solved
          </div>
          <span className="font-mono text-xl font-bold tabular-nums text-ink">
            {data.totalSolved?.toLocaleString() || '0'}
          </span>
          <p className="text-label-xs text-ink-muted mt-0.5">Challenges</p>
        </div>

        <div className="p-3 bg-surface-sunken/50 rounded-xl text-center">
          <div className="flex items-center justify-center gap-1 text-xs text-ink-muted mb-1">
            <Calendar className="w-3.5 h-3.5 text-info" /> Contests
          </div>
          <span className="font-mono text-xl font-bold tabular-nums text-ink">
            {data.totalContests?.toLocaleString() || '0'}
          </span>
          <p className="text-label-xs text-ink-muted mt-0.5">Rated Rounds</p>
        </div>

        <div className="p-3 bg-surface-sunken/50 rounded-xl text-center">
          <div className="flex items-center justify-center gap-1 text-xs text-ink-muted mb-1">
            <Trophy className="w-3.5 h-3.5 text-brand" /> Global Rank
          </div>
          <span className="font-mono text-xl font-bold tabular-nums text-ink">
            {data.globalRank ? `#${data.globalRank.toLocaleString()}` : '—'}
          </span>
          <p className="text-label-xs text-ink-muted mt-0.5">Worldwide</p>
        </div>
      </div>
    </Card>
  );
};
