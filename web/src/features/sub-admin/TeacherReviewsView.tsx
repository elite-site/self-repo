import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, MessageSquarePlus, RefreshCw, ShieldCheck } from 'lucide-react';
import { BentoCard } from '@/shared/motion';
import { SkeletonCard } from '@/shared/ui/Skeleton';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { teacherApi, type TeacherModerationItem } from './teacherApi';
import { formatLastUpdated, useRefreshOnFocus } from './useFreshData';

const TEACHER_TYPE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'videos', label: 'Videos' },
  { id: 'resumes', label: 'Resumes' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'projects', label: 'Projects' },
] as const;

const TEACHER_STATUS_FILTERS = [
  { id: 'ALL', label: 'All Statuses' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'CHANGES_REQUESTED', label: 'Changes Requested' },
  { id: 'REJECTED', label: 'Rejected' },
] as const;

export const TeacherReviewsView: React.FC<{ onActionDone?: () => void }> = ({ onActionDone }) => {
  const shouldReduce = useReducedMotion();
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [items, setItems] = useState<TeacherModerationItem[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await teacherApi.getModeration(typeFilter, statusFilter);
      setItems(res.items);
      setLastUpdated(res.updatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load review queue.');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  useRefreshOnFocus(() => void load());

  const handleDecision = async (
    item: TeacherModerationItem,
    action: 'approve' | 'reject' | 'hide' | 'request-changes',
  ) => {
    const note = (notes[item.id] ?? '').trim();
    if ((action === 'reject' || action === 'request-changes') && !note) {
      setError('A reason is required when rejecting or requesting changes.');
      return;
    }
    setBusyId(item.id);
    setError(null);
    try {
      await teacherApi.decideModeration(item.type, item.id, action, note || undefined);
      setNotes((prev) => ({ ...prev, [item.id]: '' }));
      await load();
      onActionDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save decision.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddRemark = async (item: TeacherModerationItem) => {
    const note = (remarks[item.id] ?? '').trim();
    if (!note) return;
    setBusyId(item.id);
    setError(null);
    try {
      await teacherApi.addRemark(item.type, item.id, note);
      setRemarks((prev) => ({ ...prev, [item.id]: '' }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add remark.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-edge pb-4">
        <div>
          <h2 className="font-heading text-xl font-bold text-ink">Reviews</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Reason required for reject or request changes · Decisions lock after review · Last updated {formatLastUpdated(lastUpdated)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Refresh reviews"
          className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-full border border-edge bg-surface text-ink-muted hover:text-ink cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-brand' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {TEACHER_TYPE_FILTERS.map((f) => {
            const active = typeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setTypeFilter(f.id)}
                className={`min-h-[44px] sm:min-h-[40px] rounded-full border px-4 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-brand bg-brand text-on-primary'
                    : 'border-edge bg-surface text-ink-secondary hover:text-ink'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[44px] sm:min-h-[40px] rounded-full border border-edge bg-surface px-4 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
        >
          {TEACHER_STATUS_FILTERS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading review queue">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-edge p-10 text-center">
          <ShieldCheck className="mx-auto h-7 w-7 text-ink-muted" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-ink">No submissions in queue</p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item, idx) => (
            <motion.div
              key={`${item.type}-${item.id}`}
              initial={shouldReduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={shouldReduce ? { duration: 0 } : { duration: 0.24, delay: Math.min(idx * 0.04, 0.24) }}
            >
            <BentoCard className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm text-ink">{item.title || item.type}</div>
                  <div className="text-xs text-ink-muted font-mono">
                    {item.studentName || 'Student'} {item.studentRoll ? `· ${item.studentRoll}` : ''} · {item.type}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-edge bg-surface-sunken px-2.5 py-0.5 font-mono text-xs font-semibold">
                    {item.status}
                  </span>
                  {item.isLocked && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-soft-text">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Admin only to change
                    </span>
                  )}
                </div>
              </div>

              {item.reviewNote && (
                <p className="rounded-lg bg-surface-sunken p-2.5 text-xs text-ink-secondary">
                  Decision note: {item.reviewNote}
                </p>
              )}

              {!item.isLocked ? (
                <div className="space-y-2 pt-2 border-t border-edge">
                  <input
                    type="text"
                    aria-label={`Decision reason for ${item.title || item.type}`}
                    value={notes[item.id] ?? ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="Reason (required to reject or request changes)..."
                    className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs text-ink"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleDecision(item, 'approve')}
                      className="btn btn-primary min-h-[40px] rounded-full px-4 text-xs cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleDecision(item, 'request-changes')}
                      className="btn btn-secondary min-h-[40px] rounded-full px-4 text-xs cursor-pointer"
                    >
                      Request changes
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleDecision(item, 'reject')}
                      className="btn btn-secondary min-h-[40px] rounded-full px-4 text-xs text-danger cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleDecision(item, 'hide')}
                      className="btn btn-secondary min-h-[40px] rounded-full px-4 text-xs cursor-pointer"
                    >
                      Hide
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Staff-only remarks */}
              <div className="pt-2 border-t border-edge space-y-2">
                <div className="text-xs font-semibold text-ink-muted">Staff-only remarks</div>
                {item.remarks?.length > 0 && (
                  <ul className="space-y-1.5">
                    {item.remarks.map((r) => (
                      <li key={r.id} className="rounded-lg bg-surface-sunken px-3 py-2 text-xs">
                        <span className="font-semibold text-ink">{r.authorName}:</span>{' '}
                        <span className="text-ink-secondary">{r.note}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label={`Staff remark for ${item.title || item.type}`}
                    value={remarks[item.id] ?? ''}
                    onChange={(e) => setRemarks((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="Add a staff-only remark..."
                    className="flex-1 min-h-[44px] sm:min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs text-ink"
                  />
                  <button
                    type="button"
                    disabled={busyId === item.id || !(remarks[item.id] ?? '').trim()}
                    onClick={() => void handleAddRemark(item)}
                    className="btn btn-secondary min-h-[44px] sm:min-h-[40px] rounded-full px-3 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </BentoCard>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};
