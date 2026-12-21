import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Vote, Plus, Play, Square, CheckCircle2, RefreshCw } from 'lucide-react';
import { BentoCard } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { subAdminApi } from './api';
import type { SubAdminVotingCampaign } from './types';

export const SubAdminVotingView: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const [campaigns, setCampaigns] = useState<SubAdminVotingCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eligibleYear, setEligibleYear] = useState('');
  const [eligibleSection, setEligibleSection] = useState('');

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCampaigns(await subAdminApi.getVotingCampaigns());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load voting campaigns.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCampaigns();
  }, [loadCampaigns]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setError(null);
    setFeedback(null);
    try {
      await subAdminApi.createVotingCampaign({
        title: title.trim(),
        description: description.trim() || undefined,
        eligibleYear: eligibleYear ? Number(eligibleYear) : null,
        eligibleSection: eligibleSection.trim() || null,
        rule: 'ONE_TOTAL',
      });
      setTitle('');
      setDescription('');
      setEligibleYear('');
      setEligibleSection('');
      setFeedback('Voting campaign created.');
      await loadCampaigns();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create campaign.');
    } finally {
      setCreating(false);
    }
  };

  const handleStatus = async (id: string, status: 'ACTIVE' | 'CLOSED' | 'FINALIZED') => {
    setBusyId(id);
    setError(null);
    setFeedback(null);
    try {
      await subAdminApi.updateVotingStatus(id, status);
      setFeedback(`Campaign marked ${status}.`);
      await loadCampaigns();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update campaign.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-heading text-xl font-bold text-ink">Elections & Voting</h2>
          <p className="text-sm text-ink-muted">
            Create voting campaigns, open or close polls, and track participation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadCampaigns()}
          aria-label="Refresh campaigns"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-edge bg-surface text-ink-muted hover:text-ink cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-brand' : ''}`} aria-hidden="true" />
        </button>
      </div>

      <AnimatePresence>
        {feedback && (
          <motion.div
            key="voting-feedback"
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
            key="voting-error"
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

      {/* Create Campaign Form */}
      <BentoCard className="p-5 sm:p-6">
        <h3 className="font-heading text-base font-bold text-ink mb-4 flex items-center gap-2">
          <Plus className="h-4 w-4 text-brand" aria-hidden="true" />
          Conduct New Election / Poll
        </h3>
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            aria-label="Campaign title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Campaign title (e.g. Best Intro Video — Sec A)"
            className="sm:col-span-2 min-h-[44px] sm:min-h-[42px] rounded-xl border border-edge bg-surface-sunken/40 px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
          />
          <textarea
            aria-label="Campaign description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description or voting rules…"
            rows={2}
            className="sm:col-span-2 rounded-xl border border-edge bg-surface-sunken/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
          />
          <input
            type="number"
            aria-label="Eligible year"
            min={1}
            max={4}
            value={eligibleYear}
            onChange={(e) => setEligibleYear(e.target.value)}
            placeholder="Eligible year (blank = all)"
            className="min-h-[44px] sm:min-h-[42px] rounded-xl border border-edge bg-surface-sunken/40 px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
          />
          <input
            type="text"
            aria-label="Eligible section"
            value={eligibleSection}
            onChange={(e) => setEligibleSection(e.target.value)}
            placeholder="Eligible section (blank = all)"
            className="min-h-[44px] sm:min-h-[42px] rounded-xl border border-edge bg-surface-sunken/40 px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
          />
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="btn btn-primary min-h-[42px] rounded-full px-5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Vote className="h-4 w-4" aria-hidden="true" />
              <span>{creating ? 'Creating…' : 'Create Campaign'}</span>
            </button>
          </div>
        </form>
      </BentoCard>

      {/* Campaign List */}
      {loading ? (
        <div className="rounded-2xl border border-edge bg-surface p-10 text-center text-sm text-ink-muted">
          Loading campaigns…
        </div>
      ) : campaigns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-edge bg-surface p-10 text-center text-sm text-ink-muted">
          No voting campaigns yet. Create one above to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {campaigns.map((c, idx) => (
            <motion.div
              key={c.id}
              initial={shouldReduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                shouldReduce
                  ? { duration: 0 }
                  : { duration: 0.24, delay: Math.min(idx * 0.05, 0.25) }
              }
            >
            <BentoCard className="p-5 flex h-full flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-heading text-base font-bold text-ink">{c.title}</h3>
                  <span className="shrink-0 rounded-full border border-edge bg-surface-sunken px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                    {c.status}
                  </span>
                </div>
                {c.description && <p className="mt-1.5 text-xs text-ink-muted">{c.description}</p>}
                <div className="mt-3 flex flex-wrap gap-3 font-mono text-xs text-ink-secondary">
                  <span>{c._count?.votes ?? 0} votes</span>
                  <span>·</span>
                  <span>{c._count?.candidates ?? 0} candidates</span>
                  {c.eligibleYear && (
                    <>
                      <span>·</span>
                      <span>Year {c.eligibleYear}</span>
                    </>
                  )}
                  {c.eligibleSection && (
                    <>
                      <span>·</span>
                      <span>Sec {c.eligibleSection}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-edge/70 pt-3">
                {c.status !== 'ACTIVE' && c.status !== 'FINALIZED' && (
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => void handleStatus(c.id, 'ACTIVE')}
                    className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-full bg-status-solid-approved px-4 text-xs font-semibold text-on-primary cursor-pointer hover:brightness-110 disabled:opacity-50"
                  >
                    <Play className="h-3 w-3" aria-hidden="true" />
                    Open Poll
                  </button>
                )}
                {c.status === 'ACTIVE' && (
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => void handleStatus(c.id, 'CLOSED')}
                    className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1 rounded-full border border-status-rejected/30 bg-status-bg-rejected px-3.5 text-xs font-semibold text-status-rejected cursor-pointer disabled:opacity-50"
                  >
                    <Square className="h-3 w-3" aria-hidden="true" />
                    Close Poll
                  </button>
                )}
                {c.status === 'CLOSED' && (
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => void handleStatus(c.id, 'FINALIZED')}
                    className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1 rounded-full border border-brand/30 bg-brand-soft px-3.5 text-xs font-semibold text-brand-soft-text cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Finalize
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
