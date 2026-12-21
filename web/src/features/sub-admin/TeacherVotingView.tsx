import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, Plus, RefreshCw, Trash2, Vote } from 'lucide-react';
import { BentoCard } from '@/shared/motion';
import { SkeletonCard } from '@/shared/ui/Skeleton';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { teacherApi, type TeacherVoteCampaign } from './teacherApi';
import { formatLastUpdated, useRefreshOnFocus } from './useFreshData';

export const TeacherVotingView: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const confirm = useConfirm();
  const [campaigns, setCampaigns] = useState<TeacherVoteCampaign[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eligibleYear, setEligibleYear] = useState('');
  const [eligibleSection, setEligibleSection] = useState('');
  const [resultsVisibility, setResultsVisibility] = useState<'LIVE' | 'AFTER_END'>('AFTER_END');

  const [editing, setEditing] = useState<TeacherVoteCampaign | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editVisibility, setEditVisibility] = useState<'LIVE' | 'AFTER_END'>('AFTER_END');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await teacherApi.getVotes();
      setCampaigns(res.campaigns);
      setLastUpdated(res.updatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load voting campaigns.');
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
    try {
      await teacherApi.createVote({
        title: title.trim(),
        description: description.trim() || undefined,
        rule: 'ONE_TOTAL',
        eligibleYear: eligibleYear ? Number(eligibleYear) : null,
        eligibleSection: eligibleSection.trim() ? eligibleSection.trim().toUpperCase() : null,
        resultsVisibility,
      });
      setTitle('');
      setDescription('');
      setEligibleYear('');
      setEligibleSection('');
      setResultsVisibility('AFTER_END');
      setShowCreate(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create vote.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError(null);
    const risky = editing.status === 'ACTIVE' || editing.totalVotes > 0;
    const confirmed =
      !risky ||
      (await confirm({
        title: 'Save changes to active vote?',
        description: 'This vote is active or already has ballots. Changes will be logged.',
        confirmLabel: 'Save changes',
        tone: 'danger',
      }));
    if (!confirmed) return;

    setSubmitting(true);
    try {
      await teacherApi.updateVote(editing.id, {
        title: editTitle.trim(),
        description: editDescription.trim() || null,
        resultsVisibility: editVisibility,
        confirmRiskyEdit: risky,
      });
      setEditing(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update vote.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVoteAction = async (id: string, action: 'open' | 'close' | 'delete') => {
    if (action === 'delete') {
      const ok = await confirm({
        title: 'Delete voting campaign?',
        description: 'This action cannot be undone.',
        confirmLabel: 'Delete',
        tone: 'danger',
      });
      if (!ok) return;
    }
    setBusyId(id);
    setError(null);
    try {
      if (action === 'open') await teacherApi.openVote(id);
      else if (action === 'close') await teacherApi.closeVote(id);
      else await teacherApi.deleteVote(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${action} vote.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-edge pb-4">
        <div>
          <h2 className="font-heading text-xl font-bold text-ink">Voting</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Only the creator can edit, open, close, or delete · Votes with ballots cannot be deleted · Last updated {formatLastUpdated(lastUpdated)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="btn btn-primary min-h-[44px] sm:min-h-[40px] rounded-full px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create vote</span>
          </button>
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Refresh voting"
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
          <h3 className="font-semibold text-sm text-ink">New voting campaign</h3>
          <input
            aria-label="Campaign title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Campaign title"
            className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs"
          />
          <textarea
            aria-label="Campaign description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            rows={2}
            className="w-full rounded-xl border border-edge bg-surface p-3 text-xs"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              aria-label="Eligible year"
              value={eligibleYear}
              onChange={(e) => setEligibleYear(e.target.value)}
              className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs"
            >
              <option value="">All years</option>
              <option value="1">Year 1</option>
              <option value="2">Year 2</option>
              <option value="3">Year 3</option>
              <option value="4">Year 4</option>
            </select>
            <input
              aria-label="Eligible section"
              value={eligibleSection}
              onChange={(e) => setEligibleSection(e.target.value.toUpperCase())}
              placeholder="Section (blank = all)"
              className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs"
            />
            <select
              aria-label="Results visibility"
              value={resultsVisibility}
              onChange={(e) => setResultsVisibility(e.target.value as 'LIVE' | 'AFTER_END')}
              className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs"
            >
              <option value="AFTER_END">Results: After voting ends</option>
              <option value="LIVE">Results: Live</option>
            </select>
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

      {editing && (
        <form onSubmit={handleSaveEdit} className="rounded-2xl border border-brand/40 bg-surface p-5 space-y-3">
          <h3 className="font-semibold text-sm text-ink">Edit voting campaign</h3>
          <input
            aria-label="Edit campaign title"
            required
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs"
          />
          <textarea
            aria-label="Edit campaign description"
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
            rows={2}
            className="w-full rounded-xl border border-edge bg-surface p-3 text-xs"
          />
          <select
            aria-label="Edit results visibility"
            value={editVisibility}
            onChange={(e) => setEditVisibility(e.target.value as 'LIVE' | 'AFTER_END')}
            className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs"
          >
            <option value="AFTER_END">Results: After voting ends</option>
            <option value="LIVE">Results: Live</option>
          </select>
          <div className="flex gap-2">
            <button type="submit" disabled={submitting} className="btn btn-primary min-h-[44px] sm:min-h-[40px] rounded-full px-4 text-xs cursor-pointer disabled:opacity-50">
              {submitting ? 'Saving…' : 'Save changes'}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="btn btn-secondary min-h-[44px] sm:min-h-[40px] rounded-full px-4 text-xs cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading && campaigns.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true" aria-label="Loading voting campaigns">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : campaigns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-edge p-10 text-center">
          <Vote className="mx-auto h-7 w-7 text-ink-muted" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-ink">No voting campaigns yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.map((c, idx) => (
            <motion.div
              key={c.id}
              initial={shouldReduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={shouldReduce ? { duration: 0 } : { duration: 0.24, delay: Math.min(idx * 0.04, 0.24) }}
            >
            <BentoCard className="p-5 flex h-full flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-sm text-ink">{c.title}</h3>
                  <p className="text-xs text-ink-muted font-mono mt-0.5">
                    {c.eligibleYear ? `Year ${c.eligibleYear}` : 'All years'}
                    {c.eligibleSection ? ` · Sec ${c.eligibleSection}` : ''} ·{' '}
                    {c.resultsVisibility === 'LIVE' ? 'Live results' : 'After voting ends'} ·{' '}
                    {c.totalVotes} ballots
                  </p>
                </div>
                <span className="rounded-full border border-edge bg-surface-sunken px-2.5 py-0.5 font-mono text-xs font-semibold">
                  {c.status}
                </span>
              </div>

              {c.description && <p className="text-xs text-ink-secondary">{c.description}</p>}

              {!c.canManage ? (
                <div className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View only (managed by creator or admin)</span>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-edge">
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => {
                      setEditing(c);
                      setEditTitle(c.title);
                      setEditDescription(c.description || '');
                      setEditVisibility(c.resultsVisibility);
                    }}
                    className="btn btn-secondary min-h-[44px] sm:min-h-[38px] rounded-full px-3.5 text-xs cursor-pointer disabled:opacity-50"
                  >
                    Edit
                  </button>
                  {c.status === 'DRAFT' && (
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => void handleVoteAction(c.id, 'open')}
                      className="btn btn-primary min-h-[44px] sm:min-h-[38px] rounded-full px-3.5 text-xs cursor-pointer disabled:opacity-50"
                    >
                      Open voting
                    </button>
                  )}
                  {c.status === 'ACTIVE' && (
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => void handleVoteAction(c.id, 'close')}
                      className="btn btn-secondary min-h-[44px] sm:min-h-[38px] rounded-full px-3.5 text-xs cursor-pointer disabled:opacity-50"
                    >
                      Close voting
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={c.totalVotes > 0 || busyId === c.id}
                    title={c.totalVotes > 0 ? 'Votes with ballots cannot be deleted. Close instead.' : 'Delete vote'}
                    onClick={() => void handleVoteAction(c.id, 'delete')}
                    className="btn btn-secondary min-h-[44px] sm:min-h-[38px] rounded-full px-3.5 text-xs text-danger inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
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
