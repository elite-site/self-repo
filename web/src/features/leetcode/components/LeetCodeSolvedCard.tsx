import React from 'react';
import type { LeetCodeDifficultyStats } from '../types';

interface LeetCodeSolvedCardProps {
  solved: LeetCodeDifficultyStats;
}

const ROWS = [
  {
    label: 'Easy',
    valueKey: 'easy' as const,
    totalKey: 'totalEasy' as const,
    barClass: 'bg-emerald-500',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    label: 'Medium',
    valueKey: 'medium' as const,
    totalKey: 'totalMedium' as const,
    barClass: 'bg-amber-500',
    textClass: 'text-amber-600 dark:text-amber-400',
  },
  {
    label: 'Hard',
    valueKey: 'hard' as const,
    totalKey: 'totalHard' as const,
    barClass: 'bg-rose-500',
    textClass: 'text-rose-600 dark:text-rose-400',
  },
];

export const LeetCodeSolvedCard: React.FC<LeetCodeSolvedCardProps> = ({ solved }) => {
  return (
    <div className="rounded-2xl border border-edge bg-surface p-5">
      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-ink">Problems Solved</h3>
        <span className="text-xs text-ink-muted">
          <strong className="text-base text-ink">{solved.total}</strong> / {solved.totalQuestions || '—'}
        </span>
      </div>

      <div className="space-y-3">
        {ROWS.map(({ label, valueKey, totalKey, barClass, textClass }) => {
          const val = solved[valueKey];
          const max = solved[totalKey] || 1;
          const pct = Math.min(100, Math.round((val / max) * 100));
          return (
            <div key={label}>
              <div className="mb-1 flex justify-between text-xs">
                <span className={`font-medium ${textClass}`}>{label}</span>
                <span className="text-ink-muted">
                  <strong className="text-ink">{val}</strong> / {solved[totalKey] || '—'}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${barClass}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
