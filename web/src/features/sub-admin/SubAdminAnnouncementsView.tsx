import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Megaphone, Send, Plus, RefreshCw } from 'lucide-react';
import { BentoCard } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { subAdminApi } from './api';
import type { SubAdminAnnouncement } from './types';

export const SubAdminAnnouncementsView: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const [announcements, setAnnouncements] = useState<SubAdminAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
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
      setAnnouncements(await subAdminApi.getAnnouncements());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load announcements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateAndPublish = async (e: React.FormEvent, publishNow: boolean) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      setError('Please enter both a title and a message before saving or publishing.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const targetAll = !targetYear && !targetSection.trim();
      const created = await subAdminApi.createAnnouncement({
        title: title.trim(),
        message: message.trim(),
        priority,
        targetAll,
        targetYear: targetYear ? Number(targetYear) : null,
        targetSection: targetSection.trim() || null,
      });
      if (publishNow && created?.id) {
        await subAdminApi.publishAnnouncement(created.id);
        setFeedback('Announcement published to students.');
      } else {
        setFeedback('Announcement saved as draft.');
      }
      setTitle('');
      setMessage('');
      setTargetYear('');
      setTargetSection('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save announcement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublish = async (id: string) => {
    setBusyId(id);
    setError(null);
    setFeedback(null);
    try {
      await subAdminApi.publishAnnouncement(id);
      setFeedback('Announcement published.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish announcement.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-bold text-ink">Announcements</h2>
          <p className="text-sm text-ink-muted">
            Broadcast notices to all students or target a specific year and section.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Refresh announcements"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-edge bg-surface text-ink-muted hover:text-ink cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-brand' : ''}`} aria-hidden="true" />
        </button>
      </div>

      <AnimatePresence>
        {feedback && (
          <motion.div
            key="ann-feedback"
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
            key="ann-error"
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

      {/* Composer */}
      <BentoCard className="p-5 sm:p-6">
        <h3 className="font-heading text-base font-bold text-ink mb-4 flex items-center gap-2">
          <Plus className="h-4 w-4 text-brand" aria-hidden="true" />
          New Announcement
        </h3>
        <form onSubmit={(e) => void handleCreateAndPublish(e, true)} className="space-y-3">
          <input
            type="text"
            aria-label="Announcement title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Announcement title"
            className="w-full min-h-[44px] sm:min-h-[42px] rounded-xl border border-edge bg-surface-sunken/40 px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
          />
          <textarea
            aria-label="Announcement message"
            required
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your announcement message…"
            className="w-full rounded-xl border border-edge bg-surface-sunken/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              aria-label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'low' | 'normal' | 'high')}
              className="min-h-[44px] sm:min-h-[42px] rounded-xl border border-edge bg-surface-sunken/40 px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
            >
              <option value="low">Low priority</option>
              <option value="normal">Normal priority</option>
              <option value="high">High priority</option>
            </select>
            <input
              type="number"
              aria-label="Target year"
              min={1}
              max={4}
              value={targetYear}
              onChange={(e) => setTargetYear(e.target.value)}
              placeholder="Year (blank = all)"
              className="min-h-[44px] sm:min-h-[42px] rounded-xl border border-edge bg-surface-sunken/40 px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
            <input
              type="text"
              aria-label="Target section"
              value={targetSection}
              onChange={(e) => setTargetSection(e.target.value)}
              placeholder="Section (blank = all)"
              className="min-h-[44px] sm:min-h-[42px] rounded-xl border border-edge bg-surface-sunken/40 px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={(e) => void handleCreateAndPublish(e, false)}
              className="btn btn-secondary min-h-[40px] rounded-full px-4 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              Save Draft
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary min-h-[40px] rounded-full px-5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{submitting ? 'Publishing…' : 'Publish Now'}</span>
            </button>
          </div>
        </form>
      </BentoCard>

      {/* Feed */}
      {loading ? (
        <div className="rounded-2xl border border-edge bg-surface p-10 text-center text-sm text-ink-muted">
          Loading announcements…
        </div>
      ) : announcements.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-edge bg-surface p-10 text-center text-sm text-ink-muted">
          No announcements yet.
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((a, idx) => (
            <motion.div
              key={a.id}
              initial={shouldReduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                shouldReduce
                  ? { duration: 0 }
                  : { duration: 0.22, delay: Math.min(idx * 0.04, 0.24) }
              }
            >
            <BentoCard className="p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Megaphone className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
                    <h3 className="font-heading text-sm sm:text-base font-bold text-ink">{a.title}</h3>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        a.status === 'PUBLISHED'
                          ? 'bg-status-bg-approved text-status-approved border-status-approved/30'
                          : 'bg-surface-sunken text-ink-secondary border-edge'
                      }`}
                    >
                      {a.status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs sm:text-sm text-ink-secondary">{a.message}</p>
                </div>

                {a.status !== 'PUBLISHED' && (
                  <button
                    type="button"
                    disabled={busyId === a.id}
                    onClick={() => void handlePublish(a.id)}
                    className="btn btn-primary min-h-[44px] sm:min-h-[38px] rounded-full px-4 text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {busyId === a.id ? 'Publishing…' : 'Publish'}
                  </button>
                )}
              </div>
            </BentoCard>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};
