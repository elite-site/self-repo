import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import type { CodeChefContestEntry } from '../types';

interface CodeChefRatingChartProps {
  contests: CodeChefContestEntry[];
}

export const CodeChefRatingChart: React.FC<CodeChefRatingChartProps> = ({ contests = [] }) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const areaRef = useRef<SVGPathElement | null>(null);
  const pointsRef = useRef<SVGGElement | null>(null);
  const gradId = useId().replace(/:/g, '');
  const shouldReduce = useReducedMotion();

  const ratedContests = (contests || []).filter((c) => c.rating !== null && c.rating > 0);
  const ratings = ratedContests.map((c) => c.rating as number);
  const minRating = ratings.length ? Math.max(0, Math.floor(Math.min(...ratings) / 100) * 100 - 100) : 1200;
  const maxRating = ratings.length ? Math.ceil(Math.max(...ratings) / 100) * 100 + 100 : 1800;
  const ratingRange = maxRating - minRating || 1;

  const width = 600;
  const height = 200;
  const paddingX = 40;
  const paddingY = 25;
  const plotWidth = width - paddingX * 2;
  const plotHeight = height - paddingY * 2;

  const points = ratedContests.map((c, i) => {
    const x = paddingX + (i / Math.max(ratedContests.length - 1, 1)) * plotWidth;
    const y = height - paddingY - (((c.rating as number) - minRating) / ratingRange) * plotHeight;
    return { x, y, contest: c };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - paddingY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - paddingY).toFixed(1)} Z`
      : '';

  useEffect(() => {
    if (ratedContests.length < 2 || !pathRef.current) return;
    const pathEl = pathRef.current;
    const length = typeof pathEl.getTotalLength === 'function' ? pathEl.getTotalLength() : 800;

    if (shouldReduce) {
      pathEl.style.strokeDasharray = 'none';
      pathEl.style.strokeDashoffset = '0';
      if (areaRef.current) areaRef.current.style.opacity = '1';
      if (pointsRef.current) pointsRef.current.style.opacity = '1';
      return;
    }

    const ctx = gsap.context(() => {
      gsap.set(pathEl, { strokeDasharray: length, strokeDashoffset: length });
      gsap.to(pathEl, {
        strokeDashoffset: 0,
        duration: 0.9,
        ease: 'power2.inOut',
      });
      if (areaRef.current) {
        gsap.fromTo(
          areaRef.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.85, delay: 0.15, ease: 'power2.inOut' },
        );
      }
      if (pointsRef.current) {
        gsap.fromTo(
          pointsRef.current.children,
          { opacity: 0, scale: 0.6, transformOrigin: '50% 50%' },
          { opacity: 1, scale: 1, duration: 0.45, stagger: 0.04, delay: 0.25, ease: 'power2.inOut' },
        );
      }
    });

    return () => ctx.revert();
  }, [linePath, ratedContests.length, shouldReduce]);

  if (ratedContests.length < 2) {
    return (
      <div className="rounded-2xl border border-edge/80 bg-surface/60 p-6 text-center text-sm text-ink-muted">
        Participate in at least 2 rated CodeChef contests to view your rating progression chart.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-edge/80 bg-surface/60 p-5 text-ink">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="font-heading text-base font-bold text-ink">Rating Progress</h3>
          <p className="font-mono text-xs text-ink-muted">
            Performance across {ratedContests.length} rated contests
          </p>
        </div>
        {hoveredIndex !== null && points[hoveredIndex] && (
          <div className="text-right font-mono text-xs transition-opacity duration-200 ease-in-out">
            <span className="font-semibold text-ink-brand">{points[hoveredIndex].contest.rating}</span>
            <span className="ml-1.5 text-ink-muted">({points[hoveredIndex].contest.name})</span>
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full min-w-[500px]">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--brand)" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {[1400, 1600, 1800, 2000].map((tier) => {
            if (tier < minRating || tier > maxRating) return null;
            const y = height - paddingY - ((tier - minRating) / ratingRange) * plotHeight;
            return (
              <g key={tier}>
                <line
                  x1={paddingX}
                  y1={y}
                  x2={width - paddingX}
                  y2={y}
                  stroke="currentColor"
                  strokeDasharray="3 3"
                  className="text-edge"
                  strokeWidth={1}
                />
                <text
                  x={paddingX - 6}
                  y={y + 3}
                  fill="currentColor"
                  textAnchor="end"
                  className="fill-current font-mono text-xs text-ink-muted opacity-70"
                >
                  {tier}
                </text>
              </g>
            );
          })}

          {areaPath ? <path ref={areaRef} d={areaPath} fill={`url(#${gradId})`} /> : null}

          <path
            ref={pathRef}
            d={linePath}
            fill="none"
            stroke="var(--brand)"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <g ref={pointsRef}>
            {points.map((p, idx) => (
              <circle
                key={`${p.contest.name}-${idx}`}
                cx={p.x}
                cy={p.y}
                r={hoveredIndex === idx ? 5.5 : 3.4}
                fill="var(--brand)"
                tabIndex={0}
                role="button"
                aria-label={`${p.contest.name}: rating ${p.contest.rating}`}
                className="cursor-pointer transition-opacity duration-200 ease-in-out focus:outline-none focus-visible:stroke-ink focus-visible:stroke-2"
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                onFocus={() => setHoveredIndex(idx)}
                onBlur={() => setHoveredIndex(null)}
              />
            ))}
          </g>
        </svg>
      </div>
    </div>
  );
};
