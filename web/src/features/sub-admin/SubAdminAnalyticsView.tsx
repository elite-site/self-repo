import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Users, Video, Star, Vote, RefreshCw } from 'lucide-react';
import { BentoCard, CountUpNumber } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { subAdminApi } from './api';
import type { SubAdminAnalytics } from './types';

export const SubAdminAnalyticsView: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const [data, setData] = useState<SubAdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await subAdminApi.getAnalytics());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-edge bg-surface p-10 text-center text-sm text-ink-muted">
        Loading analysis…
      </div>
    );
  }

  if (error && !data) {
    return (
      <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
        {error}
      </div>
    );
  }

  const summary = data?.summary;
  const ratings = data?.ratings ?? { good: 0, average: 0, poor: 0 };
  const totalRated = Math.max(1, ratings.good + ratings.average + ratings.poor);
  const years = data?.yearDistribution ?? [];
  const maxYear = Math.max(1, ...years.map((y) => y.count));

  const ratingBars = [
    { label: 'Best / Good', count: ratings.good, pct: Math.round((ratings.good / totalRated) * 100), color: 'bg-status-approved' },
    { label: 'Average', count: ratings.average, pct: Math.round((ratings.average / totalRated) * 100), color: 'bg-brand' },
    { label: 'Poor', count: ratings.poor, pct: Math.round((ratings.poor / totalRated) * 100), color: 'bg-status-rejected' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-bold text-ink">Analysis & Insights</h2>
          <p className="text-sm text-ink-muted">
            Rating distribution (Best / Average / Poor), participation, and year-wise submissions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Refresh analytics"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-edge bg-surface text-ink-muted hover:text-ink cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-brand' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {/* Headline metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <BentoCard spotlight className="p-5">
          <Users className="h-4 w-4 text-brand" aria-hidden="true" />
          <p className="mt-3 text-xs text-ink-muted">Total Students</p>
          <p className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
            <CountUpNumber value={summary?.totalStudents ?? 0} />
          </p>
        </BentoCard>
        <BentoCard spotlight className="p-5">
          <Video className="h-4 w-4 text-brand" aria-hidden="true" />
          <p className="mt-3 text-xs text-ink-muted">Submissions</p>
          <p className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
            <CountUpNumber value={summary?.totalSubmissions ?? 0} />
          </p>
        </BentoCard>
        <BentoCard spotlight className="p-5">
          <Star className="h-4 w-4 text-status-approved" aria-hidden="true" />
          <p className="mt-3 text-xs text-ink-muted">Rated Items</p>
          <p className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
            <CountUpNumber value={summary?.totalRated ?? 0} />
          </p>
        </BentoCard>
        <BentoCard spotlight className="p-5">
          <Vote className="h-4 w-4 text-brand" aria-hidden="true" />
          <p className="mt-3 text-xs text-ink-muted">Total Votes</p>
          <p className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
            <CountUpNumber value={summary?.totalVotes ?? 0} />
          </p>
        </BentoCard>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Rating quality breakdown */}
        <BentoCard className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 text-brand" aria-hidden="true" />
            <h3 className="font-heading text-base font-bold text-ink">Quality Rating Breakdown</h3>
          </div>
          <div className="space-y-4">
            {ratingBars.map((bar, idx) => (
              <div key={bar.label}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-ink">{bar.label}</span>
                  <span className="font-mono text-ink-muted">
                    {bar.count} ({bar.pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-sunken">
                  <motion.div
                    initial={shouldReduce ? { scaleX: bar.count > 0 ? Math.max(bar.pct / 100, 0.03) : 0 } : { scaleX: 0 }}
                    animate={{ scaleX: bar.count > 0 ? Math.max(bar.pct / 100, 0.03) : 0 }}
                    transition={shouldReduce ? { duration: 0 } : { duration: 0.45, delay: idx * 0.06 }}
                    className={`h-full w-full origin-left rounded-full ${bar.color}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </BentoCard>

        {/* Year distribution */}
        <BentoCard className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-brand" aria-hidden="true" />
            <h3 className="font-heading text-base font-bold text-ink">Submissions by Year</h3>
          </div>
          {years.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">No submissions yet.</p>
          ) : (
            <div className="space-y-4">
              {years.map((y, idx) => {
                const pct = Math.round((y.count / maxYear) * 100);
                return (
                  <div key={y.year}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-ink">Year {y.year}</span>
                      <span className="font-mono text-ink-muted">{y.count}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-sunken">
                      <motion.div
                        initial={shouldReduce ? { scaleX: y.count > 0 ? Math.max(pct / 100, 0.03) : 0 } : { scaleX: 0 }}
                        animate={{ scaleX: y.count > 0 ? Math.max(pct / 100, 0.03) : 0 }}
                        transition={shouldReduce ? { duration: 0 } : { duration: 0.45, delay: idx * 0.06 }}
                        className="h-full w-full origin-left rounded-full bg-brand"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </BentoCard>
      </div>
    </div>
  );
};
