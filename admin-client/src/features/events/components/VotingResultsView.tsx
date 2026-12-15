import React from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Trophy, Users, CheckCircle } from 'lucide-react';
import { CampaignResult } from '../types';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';
import { BentoCard, CountUpNumber, MorphActionButton } from '@/shared/motion';

export interface VotingResultsViewProps {
  result: CampaignResult;
  onShowFinalizeConfirm: () => void;
}

export const VotingResultsView: React.FC<VotingResultsViewProps> = ({
  result,
  onShowFinalizeConfirm,
}) => {
  const shouldReduce = useReducedMotion();
  const candidates = result?.candidates || [];
  const maxVotes = Math.max(...candidates.map((c) => c.votes), 1);

  return (
    <>
      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <BentoCard className="p-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-status-bg-rejected text-status-rejected flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <CountUpNumber
                value={result.totalVotes ?? 0}
                className="text-2xl font-semibold text-ink block"
              />
              <div className="text-xs text-ink-muted">Total Votes Cast</div>
            </div>
          </div>
        </BentoCard>
        <BentoCard className="p-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <CountUpNumber
                value={result.totalEligible ?? 0}
                className="text-2xl font-semibold text-ink block"
              />
              <div className="text-xs text-ink-muted">Eligible Voters</div>
            </div>
          </div>
        </BentoCard>
        <BentoCard className="p-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-status-bg-approved text-status-approved flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <CountUpNumber
                value={Math.round(result.participationRate ?? 0)}
                suffix="%"
                className="text-2xl font-semibold text-ink block"
              />
              <div className="text-xs text-ink-muted">Participation Rate</div>
            </div>
          </div>
        </BentoCard>
      </div>

      {/* Results bars */}
      <BentoCard spotlight={false} hoverLift={false} className="p-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-display font-bold text-ink">Candidate Results</h3>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                result.status === 'FINALIZED'
                  ? 'bg-status-bg-approved text-status-approved'
                  : result.status === 'ACTIVE'
                  ? 'bg-status-bg-approved text-status-approved'
                  : 'bg-status-bg-pending text-status-pending'
              }`}
            >
              {result.status === 'FINALIZED' ? '✓ Finalized' : result.status === 'ACTIVE' ? '● Live' : result.status}
            </span>
          </div>
          {candidates.length === 0 ? (
            <div className="p-8 text-center bg-surface-sunken rounded-lg border border-edge">
              <Trophy className="w-8 h-8 text-ink-muted mx-auto mb-2" />
              <p className="text-sm font-semibold text-ink">No candidates registered</p>
              <p className="text-xs text-ink-muted mt-1">This voting campaign does not have any candidates listed yet.</p>
            </div>
          ) : (
            [...candidates]
              .sort((a, b) => b.votes - a.votes)
              .map((c, i) => {
                const ratio = maxVotes > 0 ? Math.min(1, Math.max(0, c.votes / maxVotes)) : 0;
                return (
                  <div key={c.id} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono font-bold tabular-nums ${
                            i === 0
                              ? 'bg-award-gold text-on-primary'
                              : i === 1
                              ? 'bg-surface-inset text-ink'
                              : i === 2
                              ? 'bg-award-bronze text-on-primary'
                              : 'bg-surface-sunken text-ink-muted'
                          }`}
                        >
                          {i + 1}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-ink">{c.name}</div>
                          <div className="text-xs font-mono text-ink-muted tabular-nums">
                            {c.rollNo} · Year {c.year} {c.section}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <CountUpNumber
                          value={c.votes}
                          className="text-sm font-semibold text-ink block"
                        />
                        <div className="text-xs font-mono tabular-nums text-ink-muted">
                          {c.percentage.toFixed(1)}%
                        </div>
                      </div>
                    </div>
                    <div className="h-2.5 bg-surface-sunken rounded-full overflow-hidden">
                      <motion.div
                        className={`h-full w-full rounded-full origin-left ${
                          i === 0 ? 'bg-status-solid-rejected' : 'bg-brand/75'
                        }`}
                        initial={shouldReduce ? false : { scaleX: 0 }}
                        animate={{ scaleX: ratio }}
                        transition={
                          shouldReduce
                            ? { duration: 0 }
                            : {
                                duration: MOTION_DURATIONS.slow,
                                delay: i * 0.04,
                                ease: MOTION_EASINGS.snappy,
                              }
                        }
                      />
                    </div>
                  </div>
                );
              })
          )}
        </div>
      </BentoCard>

      {/* Finalize button */}
      {result.status === 'CLOSED' && (
        <div className="bg-status-bg-pending border border-edge rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-ink">Campaign closed. Ready to finalize?</p>
            <p className="text-xs text-status-pending mt-0.5">Finalizing will permanently lock and publish the results.</p>
          </div>
          <MorphActionButton
            status="idle"
            idleLabel="Finalize Results"
            icon={<CheckCircle className="w-4 h-4" />}
            onClick={onShowFinalizeConfirm}
          />
        </div>
      )}
      {result.status === 'FINALIZED' && (
        <div className="bg-status-bg-approved border border-edge rounded-xl p-4 flex items-center gap-3">
          <CheckCircle className="w-5 h-5 text-status-approved" />
          <p className="text-sm font-semibold text-ink">Results have been finalized and are now official.</p>
        </div>
      )}
    </>
  );
};
