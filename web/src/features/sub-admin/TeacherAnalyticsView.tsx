import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { teacherApi, type TeacherAnalyticsData } from './teacherApi';
import { formatLastUpdated, useRefreshOnFocus } from './useFreshData';

export const TeacherAnalyticsView: React.FC = () => {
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
          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-edge bg-surface text-ink-muted hover:text-ink cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-brand' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-edge bg-surface p-5">
              <div className="text-xs text-ink-muted">Total Students</div>
              <div className="mt-1 font-mono text-2xl font-bold text-ink">{data.totalStudents}</div>
            </div>
            <div className="rounded-2xl border border-edge bg-surface p-5">
              <div className="text-xs text-ink-muted">Active Profiles</div>
              <div className="mt-1 font-mono text-2xl font-bold text-ink">{data.totalProfiles}</div>
            </div>
            <div className="rounded-2xl border border-edge bg-surface p-5">
              <div className="text-xs text-ink-muted">Pending Reviews</div>
              <div className="mt-1 font-mono text-2xl font-bold text-brand">{data.pendingModeration}</div>
            </div>
            <div className="rounded-2xl border border-edge bg-surface p-5">
              <div className="text-xs text-ink-muted">Active Votes</div>
              <div className="mt-1 font-mono text-2xl font-bold text-ink">{data.activeCampaigns}</div>
            </div>
          </div>

          <div className="rounded-2xl border border-edge bg-surface p-5 space-y-3">
            <h3 className="font-semibold text-sm text-ink">Students by year</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {data.yearDistribution.map((row) => (
                <div key={row.year} className="rounded-xl border border-edge bg-surface-sunken p-3 text-center">
                  <div className="text-xs text-ink-muted">Year {row.year}</div>
                  <div className="mt-1 font-mono text-lg font-bold text-ink">{row.count}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
