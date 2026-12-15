import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { CountUpNumber } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import type { CodeChefDetails } from '../types';

interface CodeChefTopicsDifficultyProps {
  difficulty: CodeChefDetails['difficulty'];
  topics: CodeChefDetails['topics'];
}

export const CodeChefTopicsDifficulty: React.FC<CodeChefTopicsDifficultyProps> = ({
  difficulty = {},
  topics = [],
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const shouldReduce = useReducedMotion();

  const easy = difficulty?.Easy || difficulty?.easy || 0;
  const medium = difficulty?.Medium || difficulty?.medium || 0;
  const hard = difficulty?.Hard || difficulty?.hard || 0;
  const total = easy + medium + hard || 1;

  const topTopics = (topics || []).slice(0, 6);
  const maxTopicCount = topTopics.length > 0 ? Math.max(...topTopics.map((t) => t.count), 1) : 1;

  useEffect(() => {
    const root = containerRef.current;
    if (!root || shouldReduce) return;
    const bars = root.querySelectorAll<HTMLElement>('[data-bar-width]');
    if (!bars.length) return;

    const ctx = gsap.context(() => {
      bars.forEach((bar, i) => {
        const targetWidth = bar.dataset.barWidth || '0%';
        gsap.fromTo(
          bar,
          { width: '0%' },
          {
            width: targetWidth,
            duration: 0.75,
            delay: i * 0.04,
            ease: 'power2.inOut',
          },
        );
      });
    }, root);

    return () => ctx.revert();
  }, [easy, medium, hard, topTopics.length, shouldReduce]);

  return (
    <div ref={containerRef} className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <div className="rounded-2xl border border-edge/80 bg-surface/60 p-5 text-ink">
        <h3 className="mb-1 font-heading text-base font-bold text-ink">Difficulty Breakdown</h3>
        <p className="mb-4 text-xs text-ink-muted">Distribution of solved problems</p>

        <div className="space-y-3.5">
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-status-approved">Easy</span>
              <span className="font-mono font-semibold tabular-nums text-ink">
                <CountUpNumber value={easy} /> ({Math.round((easy / total) * 100)}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
              <div
                data-bar-width={`${(easy / total) * 100}%`}
                className="h-full rounded-full bg-status-approved"
                style={{ width: `${(easy / total) * 100}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-status-pending">Medium</span>
              <span className="font-mono font-semibold tabular-nums text-ink">
                <CountUpNumber value={medium} /> ({Math.round((medium / total) * 100)}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
              <div
                data-bar-width={`${(medium / total) * 100}%`}
                className="h-full rounded-full bg-status-pending"
                style={{ width: `${(medium / total) * 100}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-status-rejected">Hard</span>
              <span className="font-mono font-semibold tabular-nums text-ink">
                <CountUpNumber value={hard} /> ({Math.round((hard / total) * 100)}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
              <div
                data-bar-width={`${(hard / total) * 100}%`}
                className="h-full rounded-full bg-status-rejected"
                style={{ width: `${(hard / total) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-edge/80 bg-surface/60 p-5 text-ink">
        <h3 className="mb-1 font-heading text-base font-bold text-ink">Top Problem Topics</h3>
        <p className="mb-4 text-xs text-ink-muted">Algorithms and data structures focus</p>

        {topTopics.length === 0 ? (
          <p className="py-4 text-center text-sm text-ink-muted">No topic analysis available yet.</p>
        ) : (
          <div className="space-y-2.5">
            {topTopics.map((t, idx) => {
              const pct = `${(t.count / maxTopicCount) * 100}%`;
              return (
                <div key={`${t.topic}-${idx}`}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="max-w-[200px] truncate font-medium text-ink">{t.topic}</span>
                    <span className="font-mono font-semibold tabular-nums text-ink-muted">{t.count} solved</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
                    <div
                      data-bar-width={pct}
                      className="h-full rounded-full bg-brand"
                      style={{ width: pct }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
