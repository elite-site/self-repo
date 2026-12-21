import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  XCircle,
  MessageSquare,
  EyeOff,
  Video,
  FileText,
  Award,
  FolderGit2,
  Star,
  RefreshCw,
} from 'lucide-react';
import { BentoCard } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { subAdminApi } from './api';
import type { SubAdminModerationItem } from './types';

const TYPE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'videos', label: 'Videos' },
  { id: 'resumes', label: 'Resumes' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'projects', label: 'Projects' },
] as const;

const STATUS_FILTERS = [
  { id: 'ALL', label: 'All Statuses' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'APPROVED', label: 'Accepted' },
  { id: 'CHANGES_REQUESTED', label: 'Changes Requested' },
  { id: 'REJECTED', label: 'Rejected' },
] as const;

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'APPROVED':
      return 'bg-status-bg-approved text-status-approved border-status-approved/30';
    case 'REJECTED':
      return 'bg-status-bg-rejected text-status-rejected border-status-rejected/30';
    case 'CHANGES_REQUESTED':
      return 'bg-brand-soft text-brand-soft-text border-brand/30';
    default:
      return 'bg-surface-sunken text-ink-secondary border-edge';
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case 'APPROVED':
      return 'Accepted';
    case 'CHANGES_REQUESTED':
      return 'Changes Requested';
    case 'UNDER_REVIEW':
      return 'Under Review';
    case 'PENDING':
      return 'Pending';
    case 'REJECTED':
      return 'Rejected';
    case 'HIDDEN':
      return 'Hidden';
    default:
      return status;
  }
}

function typeIcon(type: string) {
  switch (type) {
    case 'video':
      return Video;
    case 'resume':
      return FileText;
    case 'achievement':
      return Award;
    case 'project':
      return FolderGit2;
    default:
      return CheckCircle2;
  }
}

interface SubAdminReviewViewProps {
  onActionDone?: () => void;
}

export const SubAdminReviewView: React.FC<SubAdminReviewViewProps> = ({ onActionDone }) => {
  const shouldReduce = useReducedMotion();
  const [typeFilter, setTypeFilter] = useState<string>('videos');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [items, setItems] = useState<SubAdminModerationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [ratingById, setRatingById] = useState<Record<string, 'GOOD' | 'AVERAGE' | 'POOR'>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await subAdminApi.getModerationItems(typeFilter, statusFilter);
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load review queue.');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handleDecision = async (
    item: SubAdminModerationItem,
    action: 'approve' | 'reject' | 'hide' | 'request-changes',
  ) => {
    const note = (noteById[item.id] || '').trim();
    if ((action === 'reject' || action === 'request-changes') && !note) {
      setError('Please add a brief note before rejecting or requesting changes.');
      return;
    }
    setBusyId(item.id);
    setFeedback(null);
    setError(null);
    try {
      await subAdminApi.decideModeration(item.type, item.id, action, note || undefined);
      setFeedback(`Marked as ${action === 'approve' ? 'Accepted' : action.replace('-', ' ')}.`);
      await loadItems();
      onActionDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRating = async (item: SubAdminModerationItem, rating: 'GOOD' | 'AVERAGE' | 'POOR') => {
    setBusyId(item.id);
    setFeedback(null);
    setError(null);
    try {
      await subAdminApi.rateSubmission(item.id, rating);
      setRatingById((prev) => ({ ...prev, [item.id]: rating }));
      setFeedback(`Rated as ${rating === 'GOOD' ? 'Best / Good' : rating}.`);
      onActionDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save rating.');
    } finally {
      setBusyId(null);
    }
  };

  const acceptedCount = items.filter((i) => i.status === 'APPROVED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-heading text-xl font-bold text-ink">Review Queue & Accepted Videos</h2>
          <p className="text-sm text-ink-muted">
            Inspect submissions, see which videos are accepted, rate quality (Best / Average / Poor), and approve or request changes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-status-approved/30 bg-status-bg-approved px-3 py-1 font-mono text-xs font-semibold text-status-approved">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{acceptedCount} Accepted</span>
          </span>
          <button
            type="button"
            onClick={() => void loadItems()}
            aria-label="Refresh review queue"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-edge bg-surface text-ink-muted hover:text-ink transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-brand' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {TYPE_FILTERS.map((f) => {
            const active = typeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setTypeFilter(f.id)}
                className={`relative min-h-[40px] rounded-full border px-4 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-brand text-on-primary'
                    : 'border-edge bg-surface text-ink-secondary hover:text-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={shouldReduce ? undefined : 'subadmin-review-type-pill'}
                    transition={shouldReduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-brand"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{f.label}</span>
              </button>
            );
          })}
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[40px] rounded-full border border-edge bg-surface px-4 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
        >
          {STATUS_FILTERS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <AnimatePresence>
        {feedback && (
          <motion.div
            key="review-feedback"
            role="status"
            initial={shouldReduce ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
            className="rounded-xl border border-status-approved/30 bg-status-bg-approved px-4 py-2.5 text-xs font-semibold text-status-approved"
          >
            {feedback}
          </motion.div>
        )}
        {error && (
          <motion.div
            key="review-error"
            role="alert"
            initial={shouldReduce ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
            className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-xs font-semibold text-danger"
          >
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="rounded-2xl border border-edge bg-surface p-10 text-center text-sm text-ink-muted">
          Loading review items…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-edge bg-surface p-10 text-center">
          <CheckCircle2 className="mx-auto h-7 w-7 text-ink-muted/60" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-ink">No items match this filter</p>
          <p className="mt-0.5 text-xs text-ink-muted">Try switching type or status above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {items.map((item, idx) => {
            const Icon = typeIcon(item.type);
            const busy = busyId === item.id;
            const currentRating = ratingById[item.id];
            const title = item.title || item.filename || `${item.type} submission`;
            const sName = item.studentName || item.student?.name;
            const sRoll = item.studentRoll || item.student?.rollNo;
            const sYear = item.studentYear ?? item.student?.year;
            const sSection = item.studentSection || item.student?.section;
            const studentLabel = sName
              ? `${sName}${sRoll ? ` (${sRoll})` : ''}`
              : 'Student';

            return (
              <motion.div
                key={`${item.type}-${item.id}`}
                initial={shouldReduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  shouldReduce
                    ? { duration: 0 }
                    : { duration: 0.24, delay: Math.min(idx * 0.04, 0.24) }
                }
              >
              <BentoCard className="p-5 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand border border-brand/20">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-sm sm:text-base font-bold text-ink truncate">
                          {title}
                        </h3>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${statusBadgeClass(item.status)}`}
                        >
                          {statusLabel(item.status)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {studentLabel}
                        {sYear ? ` · Year ${sYear}` : ''}
                        {sSection ? ` · Sec ${sSection}` : ''}
                      </p>
                      {item.reviewNote && (
                        <p className="mt-2 rounded-lg bg-surface-sunken px-3 py-1.5 text-xs text-ink-secondary">
                          Note: {item.reviewNote}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Quality Rating (Best / Average / Poor) */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted mr-1">
                      <Star className="h-3 w-3" aria-hidden="true" />
                      Rate:
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={currentRating === 'GOOD'}
                      onClick={() => void handleRating(item, 'GOOD')}
                      className={`min-h-[44px] sm:min-h-[38px] rounded-full border px-3 text-xs font-semibold cursor-pointer disabled:opacity-50 transition-all ${
                        currentRating === 'GOOD'
                          ? 'border-status-solid-approved bg-status-solid-approved text-on-primary ring-2 ring-status-approved/30'
                          : 'border-status-approved/30 bg-status-bg-approved text-status-approved hover:brightness-95'
                      }`}
                    >
                      Best
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={currentRating === 'AVERAGE'}
                      onClick={() => void handleRating(item, 'AVERAGE')}
                      className={`min-h-[44px] sm:min-h-[38px] rounded-full border px-3 text-xs font-semibold cursor-pointer disabled:opacity-50 transition-all ${
                        currentRating === 'AVERAGE'
                          ? 'border-brand bg-brand text-on-primary ring-2 ring-brand/30'
                          : 'border-edge bg-surface-sunken text-ink-secondary hover:text-ink'
                      }`}
                    >
                      Average
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={currentRating === 'POOR'}
                      onClick={() => void handleRating(item, 'POOR')}
                      className={`min-h-[44px] sm:min-h-[38px] rounded-full border px-3 text-xs font-semibold cursor-pointer disabled:opacity-50 transition-all ${
                        currentRating === 'POOR'
                          ? 'border-status-solid-rejected bg-status-solid-rejected text-on-primary ring-2 ring-status-rejected/30'
                          : 'border-status-rejected/30 bg-status-bg-rejected text-status-rejected hover:brightness-95'
                      }`}
                    >
                      Poor
                    </button>
                  </div>
                </div>

                {/* Note + Decision buttons */}
                <div className="flex flex-col gap-3 border-t border-edge/70 pt-3 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    aria-label={`Feedback note for ${title}`}
                    value={noteById[item.id] ?? ''}
                    onChange={(e) => setNoteById((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="Optional feedback note for student…"
                    className="flex-1 min-h-[44px] sm:min-h-[42px] rounded-xl border border-edge bg-surface-sunken/40 px-3 text-xs text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDecision(item, 'approve')}
                      className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-full bg-status-solid-approved px-4 text-xs font-semibold text-on-primary hover:brightness-110 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDecision(item, 'request-changes')}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-4 text-xs font-semibold text-brand-soft-text hover:brightness-95 cursor-pointer disabled:opacity-50"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      Changes
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDecision(item, 'reject')}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-status-rejected/30 bg-status-bg-rejected px-4 text-xs font-semibold text-status-rejected hover:brightness-95 cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDecision(item, 'hide')}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-edge bg-surface px-3.5 text-xs font-semibold text-ink-secondary hover:text-ink cursor-pointer disabled:opacity-50"
                    >
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      Hide
                    </button>
                  </div>
                </div>
              </BentoCard>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
