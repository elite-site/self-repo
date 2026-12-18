import React, { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';
import { resolveMediaUrl } from '@/shared/api';
import { Modal } from '@/shared/ui/Modal';
import { MorphActionButton } from '@/shared/motion';
import { SparkMascot } from '@/shared/mascot';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionNormal, transitionReduced } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/cn';
import { VotingCampaign } from '../types';

interface VoteModalProps {
  campaign: VotingCampaign | null;
  selectedCandidateId: string | null;
  submittingVote: boolean;
  voteSuccess: boolean;
  voteError: string | null;
  onSelectCandidate: (id: string) => void;
  onClose: () => void;
  onCastVote: () => void;
}

export const VoteModal: React.FC<VoteModalProps> = ({
  campaign,
  selectedCandidateId,
  submittingVote,
  voteSuccess,
  voteError,
  onSelectCandidate,
  onClose,
  onCastVote,
}) => {
  const shouldReduce = useReducedMotion();
  const ringId = useId();
  const [confirmingVote, setConfirmingVote] = useState(false);

  useEffect(() => {
    setConfirmingVote(false);
  }, [campaign?.id, selectedCandidateId, voteSuccess, voteError]);

  const hasVoted = Boolean(campaign?.hasVoted);
  const isClosed = Boolean(
    campaign &&
      (campaign.computedStatus === 'CLOSED' ||
        campaign.status === 'CLOSED' ||
        campaign.status === 'FINALIZED'),
  );
  const isReadOnly = hasVoted || isClosed;

  const selectedCandidate = campaign?.candidates?.find(
    (c) => c.id === selectedCandidateId,
  );
  const selectedCandidateName =
    selectedCandidate?.student?.name || selectedCandidate?.name || 'selected candidate';

  const totalVotes =
    typeof campaign?.totalVotes === 'number'
      ? campaign.totalVotes
      : (campaign?.candidates ?? []).reduce(
          (sum, c) => sum + (typeof c.voteCount === 'number' ? c.voteCount : 0),
          0,
        );

  return (
    <Modal
      open={Boolean(campaign)}
      onClose={onClose}
      title={campaign?.title ?? ''}
      description={
        hasVoted
          ? 'Your ballot has been recorded in the department ledger'
          : 'Select one candidate to cast your secure democratic ballot'
      }
      size="lg"
      disableClose={submittingVote}
    >
      {campaign && (
        <AnimatePresence mode="wait" initial={false}>
          {voteSuccess ? (
            <motion.div
              key="vote-success"
              initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
              transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
              className="py-8 text-center space-y-3"
              role="status"
              aria-live="polite"
            >
              <div className="flex justify-center">
                <SparkMascot mood="celebrating" compact className="size-16" />
              </div>
              <CheckCircle2 className="w-10 h-10 text-status-approved mx-auto" aria-hidden="true" />
              <h4 className="text-body-md font-bold text-ink font-heading">Your ballot has been cast</h4>
              <p className="text-body-sm text-ink-secondary max-w-sm mx-auto">
                Your vote is securely recorded in the department ledger.
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="vote-ballot"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={shouldReduce ? transitionReduced : transitionNormal}
              className="space-y-4"
            >
              {hasVoted && (
                <div
                  className="p-3 bg-status-bg-approved border border-edge-strong rounded-xl text-body-sm text-status-approved flex items-center gap-2"
                  role="status"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>You have already voted in this election. Ballots are final.</span>
                </div>
              )}

              {voteError && (
                <div className="p-3 bg-status-bg-rejected border border-edge-strong rounded-xl text-body-sm text-status-rejected flex items-center gap-2" role="alert">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{voteError}</span>
                </div>
              )}

              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[44dvh] overflow-y-auto p-1"
                role="radiogroup"
                aria-label="Candidates"
              >
                {!campaign.candidates || campaign.candidates.length === 0 ? (
                  <div className="sm:col-span-2 text-center py-6 text-body-sm text-ink-muted">
                    No candidates registered for this ballot yet.
                  </div>
                ) : (
                  campaign.candidates.map((cand) => {
                    const isVotedCandidate =
                      hasVoted && campaign.votedCandidateId === cand.id;
                    const isSelected =
                      isVotedCandidate || selectedCandidateId === cand.id;
                    const studentName = cand.student?.name || cand.name || 'Candidate';
                    const rollNo = cand.student?.rollNo || cand.rollNo || '';
                    const candPhoto = cand.photoUrl || cand.student?.profile?.photoUrl;
                    const hasVoteCount = typeof cand.voteCount === 'number';
                    const pct =
                      hasVoteCount && totalVotes > 0
                        ? Math.round(((cand.voteCount ?? 0) / totalVotes) * 100)
                        : null;

                    return (
                      <div
                        key={cand.id}
                        onClick={() => {
                          if (!isReadOnly && !submittingVote) onSelectCandidate(cand.id);
                        }}
                        role="radio"
                        aria-checked={isSelected}
                        aria-disabled={isReadOnly}
                        aria-label={`${studentName}${rollNo ? `, ${rollNo}` : ''}${cand.bio ? `, ${cand.bio}` : ''}`}
                        className={cn(
                          'relative p-4 rounded-2xl border transition-colors flex items-center justify-between gap-3 min-h-[68px]',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
                          isReadOnly ? 'cursor-default' : 'cursor-pointer',
                          isSelected
                            ? 'border-brand bg-brand-soft/60 shadow-card'
                            : 'border-edge hover:border-brand-hover bg-surface',
                        )}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (!isReadOnly && !submittingVote && (e.key === 'Enter' || e.key === ' ')) {
                            e.preventDefault();
                            onSelectCandidate(cand.id);
                          }
                        }}
                      >
                        {isSelected &&
                          (shouldReduce ? (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-brand shadow-brand"
                            />
                          ) : (
                            <motion.span
                              layoutId={`nominee-ring-${ringId}`}
                              aria-hidden="true"
                              transition={MOTION_SPRINGS.spring}
                              className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-brand shadow-brand"
                            />
                          ))}

                        <div className="relative z-10 flex items-center gap-3 min-w-0">
                          <div className="relative w-11 h-11 rounded-full bg-brand text-ink-inverse flex items-center justify-center font-bold text-label-sm shrink-0 font-heading overflow-hidden border border-edge">
                            <span>{studentName.charAt(0)}</span>
                            {candPhoto && (
                              <img
                                src={resolveMediaUrl(candPhoto)}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                className="absolute inset-0 w-full h-full object-cover"
                                onError={(e) => {
                                  (e.currentTarget as HTMLElement).style.display = 'none';
                                }}
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-body-sm text-ink truncate">{studentName}</div>
                            <div className="font-mono text-label-xs text-ink-secondary tabular-nums truncate">
                              {rollNo} {cand.student?.section ? `· Sec ${cand.student.section}` : ''}
                            </div>
                            {cand.bio && (
                              <p className="text-label-sm text-ink-secondary line-clamp-1 mt-0.5">{cand.bio}</p>
                            )}
                            {hasVoteCount && (
                              <p className="font-mono text-label-xs text-ink-brand tabular-nums mt-0.5">
                                {cand.voteCount} votes{pct !== null ? ` (${pct}%)` : ''}
                              </p>
                            )}
                          </div>
                        </div>

                        <div
                          className={cn(
                            'relative z-10 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0',
                            isSelected ? 'border-brand bg-brand' : 'border-edge',
                          )}
                          aria-hidden="true"
                        >
                          {isSelected && <div className="w-2 h-2 rounded-full bg-ink-inverse" />}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {confirmingVote && !isReadOnly && (
                <div
                  className="p-3.5 rounded-xl border border-status-rejected/30 bg-status-bg-rejected text-body-sm text-ink space-y-1"
                  role="alertdialog"
                  aria-label="Confirm final ballot"
                >
                  <p className="font-bold text-status-rejected">Submit final ballot?</p>
                  <p className="text-ink-secondary">
                    Your vote for <span className="font-semibold text-ink">{selectedCandidateName}</span>{' '}
                    cannot be changed after submission.
                  </p>
                </div>
              )}

              <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-edge">
                <span className="text-label-sm text-ink-muted">
                  Ballots are final and cannot be modified once cast.
                </span>
                <div className="flex items-center justify-end gap-3">
                  {confirmingVote && !isReadOnly ? (
                    <>
                      <button
                        type="button"
                        disabled={submittingVote}
                        onClick={() => setConfirmingVote(false)}
                        className="btn btn-secondary min-h-[44px]"
                      >
                        Go Back
                      </button>
                      <MorphActionButton
                        type="button"
                        variant="primary"
                        status={submittingVote ? 'loading' : voteSuccess ? 'success' : 'idle'}
                        disabled={submittingVote || !selectedCandidateId}
                        onClick={onCastVote}
                        label="Confirm Vote"
                        loadingLabel="Casting"
                        successLabel="Ballot Cast"
                        icon={<ShieldCheck className="w-4 h-4" aria-hidden="true" />}
                        className="bg-status-rejected text-on-primary hover:bg-status-rejected/90"
                        aria-pressed={submittingVote}
                      />
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={submittingVote}
                        onClick={onClose}
                        className="btn btn-ghost min-h-[44px]"
                      >
                        {isReadOnly ? 'Close' : 'Cancel'}
                      </button>
                      {!isReadOnly && (
                        <MorphActionButton
                          type="button"
                          status={submittingVote ? 'loading' : voteSuccess ? 'success' : 'idle'}
                          disabled={submittingVote || !selectedCandidateId}
                          onClick={() => setConfirmingVote(true)}
                          label="Cast Ballot"
                          loadingLabel="Casting"
                          successLabel="Ballot Cast"
                          icon={<ShieldCheck className="w-4 h-4" aria-hidden="true" />}
                          aria-pressed={submittingVote}
                        />
                      )}
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </Modal>
  );
};
