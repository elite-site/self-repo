import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, RefreshCw, ShieldCheck, Users, Vote } from 'lucide-react';
import { BentoCard, CountUpNumber } from '@/shared/motion';
import { SkeletonCard } from '@/shared/ui/Skeleton';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { teacherApi, type TeacherAnalyticsData } from './teacherApi';
import { formatLastUpdated, useRefreshOnFocus } from './useFreshData';

export const TeacherAnalyticsView: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const [data, setData] = useState<TeacherAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await teacherApi.getAnalytics();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useRefreshOnFocus(() => void load());

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-edge pb-4">
        <div>
          <h2 className="font-heading text-xl font-bold text-ink">Analytics (View only)</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Read-only department metrics · No export or changes · Last updated {formatLastUpdated(data?.updatedAt ?? null)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Refresh analytics"
          className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-full border border-edge bg-surface text-ink-muted hover:text-ink cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-brand' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-busy="true" aria-label="Loading analytics">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <BentoCard spotlight className="p-5">
              <Users className="h-4 w-4 text-brand" aria-hidden="true" />
              <div className="mt-3 text-xs text-ink-muted">Total Students</div>
              <div className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                <CountUpNumber value={data.totalStudents} />
              </div>
            </BentoCard>
            <BentoCard spotlight className="p-5">
              <Users className="h-4 w-4 text-status-approved" aria-hidden="true" />
              <div className="mt-3 text-xs text-ink-muted">Active Profiles</div>
              <div className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                <CountUpNumber value={data.totalProfiles} />
              </div>
            </BentoCard>
            <BentoCard spotlight className="p-5">
              <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
              <div className="mt-3 text-xs text-ink-muted">Pending Reviews</div>
              <div className="mt-1 font-mono text-2xl font-bold text-brand tabular-nums">
                <CountUpNumber value={data.pendingModeration} />
              </div>
            </BentoCard>
            <BentoCard spotlight className="p-5">
              <Vote className="h-4 w-4 text-brand" aria-hidden="true" />
              <div className="mt-3 text-xs text-ink-muted">Active Votes</div>
              <div className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                <CountUpNumber value={data.activeCampaigns} />
              </div>
            </BentoCard>
          </div>

          <BentoCard className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-brand" aria-hidden="true" />
              <h3 className="font-heading text-base font-bold text-ink">Students by year</h3>
            </div>
            {data.yearDistribution.length === 0 ? (
              <p className="text-xs text-ink-muted py-4 text-center">No student records yet.</p>
            ) : (
              <div className="space-y-4">
                {data.yearDistribution.map((row, idx) => {
                  const maxYear = Math.max(1, ...data.yearDistribution.map((y) => y.count));
                  const ratio = row.count / maxYear;
                  return (
                    <div key={row.year}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-ink">Year {row.year}</span>
                        <span className="font-mono text-ink-muted tabular-nums">{row.count}</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-sunken">
                        <motion.div
                          initial={shouldReduce ? { scaleX: ratio } : { scaleX: 0 }}
                          animate={{ scaleX: row.count > 0 ? Math.max(ratio, 0.03) : 0 }}
                          transition={shouldReduce ? { duration: 0 } : { duration: 0.5, delay: idx * 0.06 }}
                          className="h-full w-full origin-left rounded-full bg-brand"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </BentoCard>
        </>
      ) : null}
    </div>
  );
};
