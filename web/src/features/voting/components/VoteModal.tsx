import React, { useId } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, ShieldCheck, X } from 'lucide-react';
import { resolveMediaUrl } from '@/shared/api';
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

  return createPortal(
    <AnimatePresence>
      {campaign ? (
        <motion.div
          key="vote-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={shouldReduce ? transitionReduced : transitionNormal}
          className="fixed inset-0 z-modal flex items-end sm:items-center justify-center p-0 sm:p-4 bg-scrim backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="voting-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submittingVote) onClose();
          }}
        >
          <motion.div
            key="vote-modal-panel"
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
            transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
            className="surface bg-surface text-ink max-w-2xl w-full max-h-[90dvh] overflow-y-auto p-6 shadow-modal border border-edge text-left rounded-t-[28px] sm:rounded-2xl sm:my-auto pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-edge sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between pb-3 border-b border-edge gap-3">
              <div>
                <h3 id="voting-modal-title" className="text-body-md font-bold text-ink font-heading">
                  {campaign.title}
                </h3>
                <p className="text-label-sm text-ink-secondary">
                  Select one candidate to cast your secure democratic ballot
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-ink-muted hover:text-ink rounded-lg cursor-pointer transition-colors"
                aria-label="Close voting modal"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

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
                  className="space-y-4 pt-4"
                >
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
                        const isSelected = selectedCandidateId === cand.id;
                        const studentName = cand.student?.name || cand.name || 'Candidate';
                        const rollNo = cand.student?.rollNo || cand.rollNo || '';
                        const candPhoto = cand.photoUrl || cand.student?.profile?.photoUrl;
                        return (
                          <div
                            key={cand.id}
                            onClick={() => onSelectCandidate(cand.id)}
                            role="radio"
                            aria-checked={isSelected}
                            aria-label={`${studentName}${rollNo ? `, ${rollNo}` : ''}${cand.bio ? `, ${cand.bio}` : ''}`}
                            className={cn(
                              'relative p-4 rounded-2xl border transition-colors cursor-pointer flex items-center justify-between gap-3 min-h-[68px]',
                              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
                              isSelected
                                ? 'border-brand bg-brand-soft/60 shadow-card'
                                : 'border-edge hover:border-brand-hover bg-surface',
                            )}
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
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

                  <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-edge">
                    <span className="text-label-sm text-ink-muted">
                      Ballots are final and cannot be modified once cast.
                    </span>
                    <div className="flex items-center justify-end gap-3">
                      <button type="button" onClick={onClose} className="btn btn-ghost min-h-[44px]">
                        Cancel
                      </button>
                      <MorphActionButton
                        type="button"
                        status={submittingVote ? 'loading' : voteSuccess ? 'success' : 'idle'}
                        disabled={submittingVote || !selectedCandidateId}
                        onClick={onCastVote}
                        label="Cast Ballot"
                        loadingLabel="Casting"
                        successLabel="Ballot Cast"
                        icon={<ShieldCheck className="w-4 h-4" aria-hidden="true" />}
                        aria-pressed={submittingVote}
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
};
