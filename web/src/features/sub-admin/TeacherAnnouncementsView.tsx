import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, Megaphone, Plus, RefreshCw, Send, Trash2 } from 'lucide-react';
import { BentoCard } from '@/shared/motion';
import { SkeletonCard } from '@/shared/ui/Skeleton';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { teacherApi, type TeacherAnnouncement } from './teacherApi';
import { formatLastUpdated, useRefreshOnFocus } from './useFreshData';

export const TeacherAnnouncementsView: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const [items, setItems] = useState<TeacherAnnouncement[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<'low' | 'normal' | 'high'>('normal');
  const [targetYear, setTargetYear] = useState('');
  const [targetSection, setTargetSection] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await teacherApi.getAnnouncements();
      setItems(res.announcements);
      setLastUpdated(res.updatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load announcements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useRefreshOnFocus(() => void load());

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const hasFilter = Boolean(targetYear || targetSection.trim());
    try {
      await teacherApi.createAnnouncement({
        title: title.trim(),
        message: message.trim(),
        priority,
        targetAll: !hasFilter,
        targetYear: targetYear ? Number(targetYear) : null,
        targetSection: targetSection.trim() ? targetSection.trim().toUpperCase() : null,
      });
      setTitle('');
      setMessage('');
      setPriority('normal');
      setTargetYear('');
      setTargetSection('');
      setShowCreate(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create announcement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAction = async (id: string, action: 'publish' | 'delete') => {
    setBusyId(id);
    setError(null);
    try {
      if (action === 'publish') await teacherApi.publishAnnouncement(id);
      else await teacherApi.deleteAnnouncement(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${action} announcement.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-edge pb-4">
        <div>
          <h2 className="font-heading text-xl font-bold text-ink">Announcements</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Target any year or section · Creators can delete their own (including published) · Last updated {formatLastUpdated(lastUpdated)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="btn btn-primary min-h-[44px] sm:min-h-[40px] rounded-full px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New announcement</span>
          </button>
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Refresh announcements"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-full border border-edge bg-surface text-ink-muted hover:text-ink cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-brand' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-edge bg-surface p-5 space-y-3">
          <input
            aria-label="Announcement title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Announcement title"
            className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs"
          />
          <textarea
            aria-label="Announcement message"
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Message to students..."
            rows={3}
            className="w-full rounded-xl border border-edge bg-surface p-3 text-xs"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              aria-label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'low' | 'normal' | 'high')}
              className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs"
            >
              <option value="low">Priority: Low</option>
              <option value="normal">Priority: Normal</option>
              <option value="high">Priority: High</option>
            </select>
            <select
              aria-label="Target year"
              value={targetYear}
              onChange={(e) => setTargetYear(e.target.value)}
              className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs"
            >
              <option value="">All years</option>
              <option value="1">Year 1</option>
              <option value="2">Year 2</option>
              <option value="3">Year 3</option>
              <option value="4">Year 4</option>
            </select>
            <input
              aria-label="Target section"
              value={targetSection}
              onChange={(e) => setTargetSection(e.target.value.toUpperCase())}
              placeholder="Section (blank = all)"
              className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs"
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={submitting} className="btn btn-primary min-h-[44px] sm:min-h-[40px] rounded-full px-4 text-xs cursor-pointer disabled:opacity-50">
              {submitting ? 'Saving…' : 'Save draft'}
            </button>
            <button type="button" onClick={() => setShowCreate(false)} className="btn btn-secondary min-h-[44px] sm:min-h-[40px] rounded-full px-4 text-xs cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading && items.length === 0 ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading announcements">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-edge p-10 text-center">
          <Megaphone className="mx-auto h-7 w-7 text-ink-muted" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-ink">No announcements yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((a, idx) => (
            <motion.div
              key={a.id}
              initial={shouldReduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={shouldReduce ? { duration: 0 } : { duration: 0.22, delay: Math.min(idx * 0.04, 0.24) }}
            >
            <BentoCard className="p-5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-sm text-ink">{a.title}</h3>
                  <p className="text-xs text-ink-muted font-mono">
                    {a.targetAll ? 'All students' : `${a.targetYear ? `Year ${a.targetYear}` : 'All years'}${a.targetSection ? ` · Sec ${a.targetSection}` : ''}`}{' '}
                    · Priority: {a.priority} · By {a.createdBy}
                  </p>
                </div>
                <span className="rounded-full border border-edge bg-surface-sunken px-2.5 py-0.5 font-mono text-xs font-semibold">
                  {a.status}
                </span>
              </div>

              <p className="text-xs text-ink-secondary">{a.message}</p>

              {!a.canManage ? (
                <div className="inline-flex items-center gap-1.5 text-xs text-ink-muted pt-1">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View only (managed by creator or admin)</span>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-edge">
                  {a.status !== 'PUBLISHED' && (
                    <button
                      type="button"
                      disabled={busyId === a.id}
                      onClick={() => void handleAction(a.id, 'publish')}
                      className="btn btn-primary min-h-[44px] sm:min-h-[38px] rounded-full px-3.5 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{busyId === a.id ? 'Publishing…' : 'Publish'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === a.id}
                    onClick={() => void handleAction(a.id, 'delete')}
                    className="btn btn-secondary min-h-[44px] sm:min-h-[38px] rounded-full px-3.5 text-xs text-danger inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </BentoCard>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};
