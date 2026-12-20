import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Flame, CalendarCheck, Trophy, Activity } from 'lucide-react';
import { BentoCard, CountUpNumber } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

export interface ActivityHeatmapData {
  totalActions: number;
  activeDays: number;
  currentStreak: number;
  longestStreak: number;
  dailyContributions: Array<{ date: string; count: number }>;
}

interface PersonalActivityHeatmapProps {
  heatmap: ActivityHeatmapData;
  title?: string;
  subtitle?: string;
}

export function formatLocalDateKey(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatReadableDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const LEVEL_CLASSES = [
  'bg-surface-sunken/70 border-edge/60 hover:border-edge-strong',
  'bg-status-bg-approved border-status-approved/30 hover:border-status-approved/60',
  'bg-status-approved/45 border-status-approved/40 hover:border-status-approved/70',
  'bg-status-approved/75 border-status-approved/60 hover:border-status-approved',
  'bg-status-approved border-status-approved hover:brightness-110',
] as const;

export const PersonalActivityHeatmap: React.FC<PersonalActivityHeatmapProps> = ({
  heatmap,
  title = 'Personal Activity Heatmap',
  subtitle = 'Your reviews and actions over the last 12 months',
}) => {
  const shouldReduce = useReducedMotion();
  const [hovered, setHovered] = useState<{ date: string; count: number } | null>(null);

  const contributionsMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of heatmap.dailyContributions || []) {
      map.set(d.date, (map.get(d.date) || 0) + d.count);
    }
    return map;
  }, [heatmap.dailyContributions]);

  const { weeks, monthMarkers } = useMemo(() => {
    const days: Array<{ date: string; count: number; level: number; month: number }> = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const start = new Date(today);
    start.setDate(start.getDate() - 364);
    // Align grid start strictly to Sunday so columns represent Sun–Sat weeks.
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
      days.push({ date: dateStr, count, level, month: cursor.getMonth() });
      cursor.setDate(cursor.getDate() + 1);
    }

    const weekBuckets: Array<typeof days> = [];
    const markers: Array<{ weekIndex: number; label: string }> = [];
    let lastMonth = -1;

    for (let i = 0; i < days.length; i += 7) {
      const slice = days.slice(i, i + 7);
      const firstMonth = slice[0]?.month ?? -1;
      if (firstMonth !== lastMonth && firstMonth !== -1) {
        markers.push({ weekIndex: weekBuckets.length, label: MONTH_LABELS[firstMonth] });
        lastMonth = firstMonth;
      }
      weekBuckets.push(slice);
    }

    return { weeks: weekBuckets, monthMarkers: markers };
  }, [contributionsMap]);

  return (
    <BentoCard spotlight className="p-5 sm:p-6 text-ink">
      <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-base sm:text-lg font-bold tracking-tight text-ink">
              {title}
            </h3>
            <span className="inline-flex items-center rounded-full border border-status-approved/25 bg-status-bg-approved px-2 py-0.5 font-mono text-label-xs font-semibold text-status-approved">
              12 months
            </span>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted">{subtitle}</p>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-xs text-ink-muted shrink-0">
          <span>Less</span>
          {LEVEL_CLASSES.map((cls, i) => (
            <span key={i} className={`h-3 w-3 rounded-[3px] border ${cls}`} aria-hidden="true" />
          ))}
          <span>More</span>
        </div>
      </div>

      {/* Stat chips matching student portal editorial style */}
      <div className="mb-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-edge bg-surface-sunken/50 px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <Activity className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            <span>Total Actions</span>
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-ink tabular-nums">
            <CountUpNumber value={heatmap.totalActions} />
          </div>
        </div>
        <div className="rounded-xl border border-edge bg-surface-sunken/50 px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <Flame className="h-3.5 w-3.5 text-status-approved" aria-hidden="true" />
            <span>Current Streak</span>
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-status-approved tabular-nums">
            <CountUpNumber value={heatmap.currentStreak} suffix="d" />
          </div>
        </div>
        <div className="rounded-xl border border-edge bg-surface-sunken/50 px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <Trophy className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            <span>Longest Streak</span>
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-ink tabular-nums">
            <CountUpNumber value={heatmap.longestStreak} suffix="d" />
          </div>
        </div>
        <div className="rounded-xl border border-edge bg-surface-sunken/50 px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <CalendarCheck className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
            <span>Active Days</span>
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-ink tabular-nums">
            <CountUpNumber value={heatmap.activeDays} />
          </div>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto pb-2">
        <div className="inline-flex min-w-[740px] flex-col gap-1.5">
          {/* Month labels row */}
          <div className="flex items-center pl-8">
            <div className="relative h-4 flex-1">
              {monthMarkers.map((m) => (
                <span
                  key={`${m.label}-${m.weekIndex}`}
                  className="absolute top-0 font-mono text-[11px] text-ink-muted"
                  style={{ left: `${(m.weekIndex / Math.max(weeks.length, 1)) * 100}%` }}
                >
                  {m.label}
                </span>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            {/* Day labels column */}
            <div className="grid grid-rows-7 gap-1 pr-1 font-mono text-[10px] text-ink-muted select-none leading-none">
              <span className="h-3" />
              <span className="h-3 flex items-center">Mon</span>
              <span className="h-3" />
              <span className="h-3 flex items-center">Wed</span>
              <span className="h-3" />
              <span className="h-3 flex items-center">Fri</span>
              <span className="h-3" />
            </div>

            {/* Week columns */}
            <div
              role="grid"
              aria-label={title}
              className="inline-grid grid-flow-col gap-1"
            >
              {weeks.map((week, wIdx) => (
                <motion.div
                  key={wIdx}
                  initial={shouldReduce ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    shouldReduce
                      ? { duration: 0 }
                      : { duration: 0.22, delay: Math.min(wIdx * 0.006, 0.28) }
                  }
                  className="grid grid-rows-7 gap-1"
                >
                  {week.map((day) => (
                    <button
                      key={day.date}
                      type="button"
                      onMouseEnter={() => setHovered({ date: day.date, count: day.count })}
                      onMouseLeave={() => setHovered(null)}
                      onFocus={() => setHovered({ date: day.date, count: day.count })}
                      onBlur={() => setHovered(null)}
                      aria-label={`${formatReadableDate(day.date)}: ${day.count} ${day.count === 1 ? 'action' : 'actions'}`}
                      className={`h-3 w-3 rounded-[3px] border transition-transform duration-100 cursor-default focus:outline-none focus:ring-2 focus:ring-brand/50 hover:scale-125 ${LEVEL_CLASSES[day.level]}`}
                    />
                  ))}
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive live hover readout */}
      <div className="mt-3 flex min-h-[24px] items-center justify-between border-t border-edge/70 pt-2.5 text-xs">
        {hovered ? (
          <span className="font-mono text-ink">
            <strong className="font-semibold text-status-approved">
              {hovered.count} {hovered.count === 1 ? 'action' : 'actions'}
            </strong>{' '}
            on {formatReadableDate(hovered.date)}
          </span>
        ) : (
          <span className="text-ink-muted">
            Hover or focus any square to inspect daily activity.
          </span>
        )}
        <span className="hidden sm:inline font-mono text-ink-muted">
          Sun–Sat local calendar
        </span>
      </div>
    </BentoCard>
  );
};

export default PersonalActivityHeatmap;
