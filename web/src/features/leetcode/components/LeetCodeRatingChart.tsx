import React, { useMemo } from 'react';
import type { LeetCodeContestPoint } from '../types';

interface LeetCodeRatingChartProps {
  history: LeetCodeContestPoint[];
  currentRating: number | null;
}

const WIDTH = 640;
const HEIGHT = 200;
const PAD = { top: 18, right: 16, bottom: 26, left: 46 };

export const LeetCodeRatingChart: React.FC<LeetCodeRatingChartProps> = ({
  history,
  currentRating,
}) => {
  const chart = useMemo(() => {
    if (history.length === 0) return null;
    const ratings = history.map((h) => h.rating);
    const minVal = Math.floor((Math.min(...ratings) - 40) / 50) * 50;
    const maxVal = Math.ceil((Math.max(...ratings) + 40) / 50) * 50;
    const span = Math.max(50, maxVal - minVal);
    const plotW = WIDTH - PAD.left - PAD.right;
    const plotH = HEIGHT - PAD.top - PAD.bottom;

    const points = history.map((entry, idx) => {
      const x = PAD.left + (history.length === 1 ? plotW / 2 : (idx / (history.length - 1)) * plotW);
      const y = PAD.top + plotH - ((entry.rating - minVal) / span) * plotH;
      return { x, y, entry };
    });

    const d = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    return { points, d, minVal, maxVal };
  }, [history]);

  return (
    <div className="rounded-2xl border border-edge bg-surface p-5">
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-ink">Contest Rating History</h3>
        <span className="text-xs text-ink-muted">
          Current:{' '}
          <strong className="text-ink">
            {currentRating !== null ? currentRating : 'Unrated'}
          </strong>
        </span>
      </div>

      {!chart ? (
        <p className="py-10 text-center text-xs text-ink-muted">No contest history yet.</p>
      ) : (
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-48 w-full"
          role="img"
          aria-label="LeetCode contest rating chart"
        >
          <line
            x1={PAD.left}
            y1={PAD.top}
            x2={WIDTH - PAD.right}
            y2={PAD.top}
            className="stroke-edge"
            strokeDasharray="3 3"
          />
          <line
            x1={PAD.left}
            y1={HEIGHT - PAD.bottom}
            x2={WIDTH - PAD.right}
            y2={HEIGHT - PAD.bottom}
            className="stroke-edge"
          />
          <text x={PAD.left - 8} y={PAD.top + 4} textAnchor="end" className="fill-ink-muted text-[10px]">
            {chart.maxVal}
          </text>
          <text
            x={PAD.left - 8}
            y={HEIGHT - PAD.bottom}
            textAnchor="end"
            className="fill-ink-muted text-[10px]"
          >
            {chart.minVal}
          </text>
          <path d={chart.d} fill="none" stroke="currentColor" strokeWidth="2.5" className="text-status-pending" />
          {chart.points.map((p) => (
            <circle key={p.entry.timestamp} cx={p.x} cy={p.y} r="3" className="fill-status-pending">
              <title>{`${p.entry.title} (${p.entry.date}): ${p.entry.rating} (#${p.entry.ranking})`}</title>
            </circle>
          ))}
        </svg>
      )}
    </div>
  );
};
