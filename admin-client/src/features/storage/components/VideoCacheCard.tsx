import React, { useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import {
  Film,
  RotateCw,
  Trash2,
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  Loader2,
  Clock,
  HardDrive,
  Users,
  Search,
  X,
  ExternalLink,
} from 'lucide-react';
import { VideoCacheEntry } from '../types';
import {
  extractStorageErrorMessage,
  useEvictVideoCacheMutation,
  usePurgeIdleVideoCacheMutation,
  useRetryVideoCacheMutation,
  useVideoCacheQuery,
} from '../hooks/useVideoCache';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { BentoCard } from '@/shared/motion';

function formatBytes(bytesStr: string): string {
  const bytes = Number(bytesStr || 0);
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  return `${mb.toFixed(1)} MB`;
}

function formatDate(isoString: string): string {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

interface CourseEditLinkProps {
  courseId: string;
  children: React.ReactNode;
}

/** Uses React Router Link inside the app shell and falls back to an anchor in isolated tests. */
const CourseEditLink: React.FC<CourseEditLinkProps> = ({ courseId, children }) => {
  const inRouter = useInRouterContext();
  const href = `/admin/learning/courses/${encodeURIComponent(courseId)}/edit`;
  const className =
    'inline-flex items-center gap-1.5 min-h-[44px] py-1 font-ui text-xs font-semibold text-ink hover:text-brand underline-offset-4 hover:underline transition-colors';

  if (inRouter) {
    return (
      <Link to={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
};

export const VideoCacheCard: React.FC = () => {
  const confirm = useConfirm();
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [searchInput, setSearchInput] = useState<string>('');
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const { data, loading, error, refetch } = useVideoCacheQuery(page, filterStatus, searchInput);
  const retryMutation = useRetryVideoCacheMutation();
  const purgeMutation = usePurgeIdleVideoCacheMutation();
  const evictMutation = useEvictVideoCacheMutation();

  const retryingId = retryMutation.isPending ? retryMutation.variables : null;
  const evictingId = evictMutation.isPending ? evictMutation.variables : null;
  const purging = purgeMutation.isPending;

  const handleRetry = async (id: string) => {
    setMessage(null);
    try {
      const res = await retryMutation.mutateAsync(id);
      setMessage({
        text: res.message || 'Video copy retry initiated successfully.',
        type: 'success',
      });
    } catch (err) {
      setMessage({
        text: extractStorageErrorMessage(err, 'Failed to retry video copy'),
        type: 'error',
      });
    }
  };

  const handleEvict = async (entry: VideoCacheEntry) => {
    if (entry.activeLeaseCount > 0) return;

    const lessonLabel = entry.lessons?.[0]?.title
      ? `"${entry.lessons[0].title}"`
      : `cache entry ${entry.id}`;

    const confirmed = await confirm({
      title: 'Evict cached video from R2?',
      description: `This removes ${lessonLabel} from the Cloudflare R2 edge cache immediately. The original Google Drive video remains intact and will re-cache on next student playback.`,
      confirmLabel: 'Evict Video',
      tone: 'danger',
    });
    if (!confirmed) return;

    setMessage(null);
    try {
      const res = await evictMutation.mutateAsync(entry.id);
      const freedLabel = formatBytes(res.freedBytes || '0');
      setMessage({
        text: `Evicted cached video (${freedLabel} freed from R2).`,
        type: 'success',
      });
    } catch (err) {
      setMessage({
        text: extractStorageErrorMessage(err, 'Failed to evict video cache entry'),
        type: 'error',
      });
    }
  };

  const handlePurge = async () => {
    const confirmed = await confirm({
      title: 'Purge idle video cache?',
      description:
        'This will evict cached videos that have no active student playback leases and exceed the idle threshold. Active playback sessions are never interrupted.',
      confirmLabel: 'Purge Idle Videos',
      tone: 'danger',
    });
    if (!confirmed) return;

    setMessage(null);
    try {
      const res = await purgeMutation.mutateAsync();
      const freedMb = (Number(res.freedBytes || 0) / (1024 * 1024)).toFixed(1);
      setMessage({
        text: `Purged ${res.evictedCount} idle video(s), freeing ${freedMb} MB.`,
        type: 'success',
      });
    } catch (err) {
      setMessage({
        text: extractStorageErrorMessage(err, 'Failed to purge idle video cache'),
        type: 'error',
      });
    }
  };

  const renderStatusBadge = (entry: VideoCacheEntry) => {
    if (entry.status === 'READY') {
      return (
        <span className="badge badge-approved border border-edge">
          <span className="w-1.5 h-1.5 rounded-full bg-status-approved" aria-hidden="true" />
          READY
        </span>
      );
    }
    if (entry.status === 'COPYING') {
      return (
        <span className="badge badge-pending border border-edge">
          <Loader2 className="w-3 h-3 animate-spin text-status-pending" aria-hidden="true" />
          COPYING
        </span>
      );
    }
    return (
      <span className="badge badge-rejected border border-edge">
        <span className="w-1.5 h-1.5 rounded-full bg-status-rejected" aria-hidden="true" />
        FAILED
      </span>
    );
  };

  const usedBytesNum = Number(data?.totals.usedBytes || 0);
  const maxBytesNum = Number(data?.totals.maxBytes || 0);
  const rawPercent = maxBytesNum > 0 ? Math.min(100, Math.round((usedBytesNum / maxBytesNum) * 100)) : 0;
  const fillScale = usedBytesNum > 0 && maxBytesNum > 0 ? Math.max(0.02, Math.min(1, usedBytesNum / maxBytesNum)) : 0;
  const isNearCapacity = rawPercent > 85;
  const hasCopyingEntries = (data?.totals?.counts?.copying ?? 0) > 0;

  return (
    <BentoCard spotlight={false} hoverLift={false} className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-edge">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-status-bg-review text-status-review flex items-center justify-center shrink-0">
            <Film className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-ui text-headline-sm font-bold text-ink flex flex-wrap items-center gap-2">
              <span>Cloudflare R2 Video Cache</span>
              {hasCopyingEntries && (
                <span className="badge badge-pending border border-edge text-[11px]">
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                  Live syncing
                </span>
              )}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Edge stream caching for Google Drive lesson videos with active student lease protection
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePurge}
            disabled={purging || loading}
            className="btn btn-danger min-h-[44px] px-3.5 text-xs inline-flex items-center gap-1.5"
            title="Evict idle unleased videos to reclaim disk space"
          >
            <Trash2 className={`w-3.5 h-3.5 ${purging ? 'animate-spin' : ''}`} aria-hidden="true" />
            Purge Idle
          </button>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={loading}
            className="btn btn-secondary min-h-[44px] px-3.5 text-xs inline-flex items-center gap-1.5"
            title="Refresh video cache status"
          >
            <RotateCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-ink-brand' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Action Notification Message */}
      {message && (
        <div
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            message.type === 'error'
              ? 'bg-status-bg-rejected border-status-rejected/30 text-status-rejected'
              : 'bg-status-bg-approved border-status-approved/30 text-status-approved'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {message.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span className="break-words">{message.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="btn btn-ghost min-h-[44px] px-3 font-bold underline text-xs shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* > 85% Capacity Warning Banner */}
      {isNearCapacity && (
        <div
          role="status"
          className="p-3.5 rounded-xl border border-status-pending/40 bg-status-bg-pending text-ink text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-status-pending shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-status-pending">
                R2 cache capacity at {rawPercent}% — approaching storage ceiling
              </p>
              <p className="text-ink-secondary mt-0.5 leading-relaxed">
                LRU auto-eviction automatically rotates unleased idle copies (and falls back to Tier-2 eviction for videos idle &ge; 15 min) so new classes never hit CACHE_FULL.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handlePurge}
            disabled={purging || loading}
            className="btn btn-secondary min-h-[44px] px-3 text-xs shrink-0"
          >
            Purge Idle Now
          </button>
        </div>
      )}

      {/* Capacity Progress & Stats Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 p-4 rounded-xl bg-surface-sunken border border-edge space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
              Cache Storage Capacity
            </span>
            <span className="font-mono tabular-nums text-ink-secondary">
              <strong className="text-ink">{formatBytes(data?.totals.usedBytes || '0')}</strong> used of{' '}
              {formatBytes(data?.totals.maxBytes || '0')} ({rawPercent}%)
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={rawPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Cloudflare R2 video cache storage usage"
            className="w-full bg-surface h-2.5 rounded-full overflow-hidden border border-edge"
          >
            <div
              className={`h-full w-full rounded-full origin-left progress-bar-fill ${
                rawPercent > 90
                  ? 'bg-status-rejected'
                  : rawPercent > 85
                    ? 'bg-status-pending'
                    : 'bg-status-approved'
              }`}
              style={{ transform: `scaleX(${fillScale})` }}
            />
          </div>

          <p className="text-[11px] text-ink-muted leading-tight">
            LRU eviction automatically rotates idle videos when approaching the 9 GiB R2 cap.
          </p>
        </div>

        {/* Status Count Badges */}
        <div className="p-4 rounded-xl bg-surface-sunken border border-edge flex items-center justify-around gap-2 text-center">
          <div>
            <div className="text-xl font-mono tabular-nums font-bold text-status-approved">
              {data?.totals.counts.ready ?? 0}
            </div>
            <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
              Ready
            </span>
          </div>
          <div className="h-8 w-px bg-edge" />
          <div>
            <div className="text-xl font-mono tabular-nums font-bold text-status-pending">
              {data?.totals.counts.copying ?? 0}
            </div>
            <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
              Copying
            </span>
          </div>
          <div className="h-8 w-px bg-edge" />
          <div>
            <div className="text-xl font-mono tabular-nums font-bold text-status-rejected">
              {data?.totals.counts.failed ?? 0}
            </div>
            <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
              Failed
            </span>
          </div>
        </div>
      </div>

      {/* Filter Tabs + Search Input */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-edge pb-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter cached videos by status">
          {(['ALL', 'READY', 'COPYING', 'FAILED'] as const).map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={filterStatus === status}
              onClick={() => {
                setFilterStatus(status);
                setPage(1);
              }}
              className={`btn min-h-[44px] px-3.5 text-xs ${
                filterStatus === status ? 'btn-primary' : 'btn-ghost'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Search Course, Lesson, or Cache ID..."
            aria-label="Search cached videos by course, lesson, or cache ID"
            className="input min-h-[44px] w-full pl-9 pr-10 text-xs sm:text-sm"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setPage(1);
              }}
              aria-label="Clear cache search"
              className="btn btn-ghost min-h-[44px] min-w-[44px] p-0 absolute right-0 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Entries Table */}
      {loading ? (
        <div className="space-y-2 py-4" aria-busy="true">
          <div className="skeleton h-10 w-full rounded-lg" />
          <div className="skeleton h-12 w-full rounded-lg" />
          <div className="skeleton h-12 w-full rounded-lg" />
          <div className="skeleton h-12 w-full rounded-lg" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="p-8 text-center text-xs text-status-rejected bg-status-bg-rejected rounded-xl border border-edge"
        >
          <AlertCircle className="w-6 h-6 mx-auto mb-2" aria-hidden="true" />
          <p className="font-semibold mb-3">{error}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="btn btn-secondary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" /> Retry
          </button>
        </div>
      ) : !data || data.entries.length === 0 ? (
        <div className="p-8 text-center text-xs text-ink-muted bg-surface-sunken rounded-xl border border-edge">
          <Film className="w-8 h-8 mx-auto mb-2 opacity-40 text-ink-muted" aria-hidden="true" />
          <p className="font-medium text-ink">
            {searchInput.trim() ? 'No matching cached videos' : 'No cached videos yet'}
          </p>
          <p className="text-[11px] text-ink-muted mt-1">
            {searchInput.trim()
              ? 'Try another course title, lesson title, or cache ID.'
              : 'When students stream Google Drive lesson videos, R2 cache copies will appear here.'}
          </p>
        </div>
      ) : (
        <div className="table-responsive rounded-xl border border-edge">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-surface-sunken text-ink-secondary font-semibold border-b border-edge">
              <tr>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Course &amp; Lesson</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Active Leases</th>
                <th className="px-4 py-3">Last Accessed</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge text-ink-secondary">
              {data.entries.map((entry) => {
                const lessons = entry.lessons ?? [];
                const isEvicting = evictingId === entry.id;
                const isRetrying = retryingId === entry.id;
                const hasActiveLeases = entry.activeLeaseCount > 0;

                return (
                  <tr key={entry.id} className="hover:bg-surface-sunken/50 transition-colors align-top">
                    <td className="px-4 py-3 whitespace-nowrap">
                      {renderStatusBadge(entry)}
                    </td>

                    <td className="px-4 py-3 min-w-[220px] max-w-[340px]">
                      {lessons.length > 0 ? (
                        <div className="space-y-1">
                          {lessons.map((lesson) => (
                            <div key={lesson.id} className="leading-snug">
                              <CourseEditLink courseId={lesson.courseId}>
                                <span className="truncate">
                                  {lesson.course?.title ? `${lesson.course.title} — ` : ''}
                                  {lesson.title}
                                </span>
                                <ExternalLink className="w-3 h-3 shrink-0 text-ink-muted" aria-hidden="true" />
                              </CourseEditLink>
                            </div>
                          ))}
                          <div className="font-mono text-[11px] text-ink-muted truncate" title={entry.id}>
                            ID: {entry.id}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <span className="font-medium text-ink block">Unlinked cache entry</span>
                          <span className="font-mono text-[11px] text-ink-muted block truncate" title={entry.id}>
                            ID: {entry.id}
                          </span>
                        </div>
                      )}

                      {entry.status === 'FAILED' && entry.failReason && (
                        <p
                          role="note"
                          className="mt-1.5 text-xs text-status-rejected bg-status-bg-rejected/60 border border-status-rejected/20 rounded-lg px-2.5 py-1.5 break-words"
                        >
                          {entry.failReason}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3 font-mono tabular-nums text-ink whitespace-nowrap">
                      {entry.sizeMb !== null ? `${entry.sizeMb} MB` : '—'}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      {hasActiveLeases ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-status-approved">
                          <Users className="w-3 h-3" aria-hidden="true" />
                          {entry.activeLeaseCount} active
                        </span>
                      ) : (
                        <span className="text-ink-muted">0 active</span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-ink-muted whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                        {formatDate(entry.lastAccessedAt)}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {entry.status === 'FAILED' ? (
                        <button
                          type="button"
                          onClick={() => handleRetry(entry.id)}
                          disabled={isRetrying}
                          className="btn btn-secondary min-h-[44px] px-3 text-xs text-brand border-brand/30 hover:bg-brand-soft inline-flex items-center gap-1.5"
                          title="Retry copying video from Drive to R2"
                        >
                          <RotateCw
                            className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`}
                            aria-hidden="true"
                          />
                          Retry
                        </button>
                      ) : entry.status === 'READY' ? (
                        <button
                          type="button"
                          onClick={() => void handleEvict(entry)}
                          disabled={hasActiveLeases || isEvicting}
                          title={
                            hasActiveLeases
                              ? 'Cannot evict while active student playback leases exist'
                              : 'Evict this video copy from Cloudflare R2 cache'
                          }
                          aria-label={
                            hasActiveLeases
                              ? `Evict disabled: ${entry.activeLeaseCount} active student playback leases`
                              : `Evict cached video ${entry.lessons?.[0]?.title ?? entry.id}`
                          }
                          className="btn btn-danger min-h-[44px] px-3 text-xs inline-flex items-center gap-1.5"
                        >
                          <Trash2
                            className={`w-3.5 h-3.5 ${isEvicting ? 'animate-spin' : ''}`}
                            aria-hidden="true"
                          />
                          Evict
                        </button>
                      ) : (
                        <span className="text-ink-muted inline-flex items-center min-h-[44px] px-2">
                          —
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination Footer */}
      {data && data.pagination.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted pt-2 border-t border-edge">
          <span className="font-mono tabular-nums">
            Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total}{' '}
            items)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn btn-secondary min-h-[44px] px-3.5 text-xs"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="btn btn-secondary min-h-[44px] px-3.5 text-xs"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </BentoCard>
  );
};

export default VideoCacheCard;
