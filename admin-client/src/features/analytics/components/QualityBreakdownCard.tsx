import React from 'react';
import { motion } from 'framer-motion';
import { Star } from 'lucide-react';
import { AnalyticsResponse } from '../types';
import { BentoCard, CountUpNumber } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';

interface QualityBreakdownCardProps {
  ratings: AnalyticsResponse['ratings'];
  summary: AnalyticsResponse['summary'];
}

export const QualityBreakdownCard: React.FC<QualityBreakdownCardProps> = ({ ratings, summary }) => {
  const shouldReduce = useReducedMotion();
  const ratingTotal = (ratings.good || 0) + (ratings.average || 0) + (ratings.poor || 0);
  const goodPct = ratingTotal > 0 ? Math.round(((ratings.good || 0) / ratingTotal) * 100) : 0;
  const avgPct = ratingTotal > 0 ? Math.round(((ratings.average || 0) / ratingTotal) * 100) : 0;
  const poorPct = ratingTotal > 0 ? Math.round(((ratings.poor || 0) / ratingTotal) * 100) : 0;

  const tiers = [
    {
      key: 'good',
      label: 'GOOD (Exemplary Delivery)',
      count: ratings.good,
      pct: goodPct,
      textClass: 'text-status-approved',
      barClass: 'bg-status-approved',
    },
    {
      key: 'average',
      label: 'AVERAGE (Satisfactory Effort)',
      count: ratings.average,
      pct: avgPct,
      textClass: 'text-status-pending',
      barClass: 'bg-status-pending',
    },
    {
      key: 'poor',
      label: 'POOR (Needs Re-submission)',
      count: ratings.poor,
      pct: poorPct,
      textClass: 'text-status-rejected',
      barClass: 'bg-status-rejected',
    },
  ] as const;

  return (
    <BentoCard hoverLift={false} className="p-6 rounded-xl h-full">
      <div className="flex flex-col justify-between h-full">
        <div>
          <div className="flex items-center justify-between mb-4 gap-2">
            <div>
              <h2 className="text-base font-bold text-ink flex items-center gap-2">
                <Star className="w-4 h-4 text-status-pending" />
                Evaluation Quality Breakdown
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Faculty ratings distribution across evaluated submissions
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums font-bold px-2.5 py-1 bg-surface-sunken text-ink-secondary rounded-full border border-edge shrink-0">
              <CountUpNumber value={ratingTotal} /> Rated
            </span>
          </div>

          <div className="space-y-4 pt-2">
            {tiers.map((tier, idx) => (
              <div key={tier.key}>
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className={`${tier.textClass} flex items-center gap-1.5`}>
                    <span className={`w-2.5 h-2.5 rounded-full ${tier.barClass} inline-block`} />
                    {tier.label}
                  </span>
                  <span className="text-ink-secondary font-mono tabular-nums font-bold">
                    {tier.count} ({tier.pct}%)
                  </span>
                </div>
                <div className="w-full h-3 bg-surface-sunken rounded-full overflow-hidden">
                  <motion.div
                    initial={shouldReduce ? false : { scaleX: 0 }}
                    animate={{ scaleX: Math.min(1, Math.max(0, tier.pct / 100)) }}
                    transition={
                      shouldReduce
                        ? { duration: 0 }
                        : {
                            duration: MOTION_DURATIONS.moderate,
                            delay: idx * 0.05,
                            ease: MOTION_EASINGS.snappy,
                          }
                    }
                    style={{ transformOrigin: 'left center' }}
                    className={`h-full w-full ${tier.barClass} rounded-full`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-edge flex items-center justify-between text-xs text-ink-muted">
          <span>Unrated pending review:</span>
          <span className="font-mono tabular-nums font-semibold text-ink">
            <CountUpNumber value={Math.max(0, summary.totalSubmissions - summary.totalRated)} /> submissions
          </span>
        </div>
      </div>
    </BentoCard>
  );
};
