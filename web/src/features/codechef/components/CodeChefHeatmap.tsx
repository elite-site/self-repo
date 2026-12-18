import React, { useMemo } from 'react';
import { BentoCard, CountUpNumber } from '@/shared/motion';
import type { CodeChefDetails } from '../types';

interface CodeChefHeatmapProps {
  heatmap: CodeChefDetails['heatmap'];
}

export function formatLocalDateKey(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export const CodeChefHeatmap: React.FC<CodeChefHeatmapProps> = ({ heatmap }) => {
  const contributionsMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of heatmap.dailyContributions || []) {
      map.set(d.date, d.count);
    }
    return map;
  }, [heatmap.dailyContributions]);

  const weeks = useMemo(() => {
    const days: Array<{ date: string; count: number; level: number }> = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const start = new Date(today);
    start.setDate(start.getDate() - 364);
    // Align grid start strictly to Sunday (getDay() === 0) so columns map Sun–Sat
    start.setDate(start.getDate() - start.getDay());

    const cursor = new Date(start);
    while (cursor <= today) {
      const dateStr = formatLocalDateKey(cursor);
      const count = contributionsMap.get(dateStr) || 0;
      let level = 0;
      if (count >= 7) level = 4;
      else if (count >= 4) level = 3;
      else if (count >= 2) level = 2;
      else if (count >= 1) level = 1;
      days.push({ date: dateStr, count, level });
      cursor.setDate(cursor.getDate() + 1);
    }

    const weekBuckets: Array<typeof days> = [];
    for (let i = 0; i < days.length; i += 7) {
      weekBuckets.push(days.slice(i, i + 7));
    }
    return weekBuckets;
  }, [contributionsMap]);

  const levelColors = [
    'bg-surface-sunken/70 border-edge/60',
    'bg-status-bg-approved border-status-approved/30',
    'bg-status-approved/45 border-status-approved/40',
    'bg-status-approved/75 border-status-approved/60',
    'bg-status-approved border-status-approved',
  ];

  return (
    <BentoCard spotlight className="p-5 text-ink">
      <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-heading text-base font-bold text-ink">Submission Heatmap</h3>
          <p className="font-mono text-xs text-ink-muted">
            <CountUpNumber value={heatmap.totalSubmissions ?? 0} /> submissions in the last 12 months • Streak:{' '}
            <CountUpNumber value={heatmap.currentStreak ?? 0} suffix="d" />
          </p>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-xs text-ink-muted">
          <span>Less</span>
          {levelColors.map((color, i) => (
            <div key={i} className={`h-3 w-3 rounded-sm border ${color}`} />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="inline-grid min-w-[700px] grid-flow-col gap-1">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="grid grid-rows-7 gap-1">
              {week.map((day, dIdx) => (
                <div
                  key={dIdx}
                  className={`h-3 w-3 rounded-sm border transition-colors ${levelColors[day.level]}`}
                  title={`${day.date}: ${day.count} submissions`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </BentoCard>
  );
};
