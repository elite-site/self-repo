import React, { useEffect, useRef, useState } from 'react';
import { Star, RefreshCw, Trophy, CheckSquare, Flame } from 'lucide-react';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { ErrorState } from '@/shared/ui/ErrorState';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryLayout';
import {
  BentoCard,
  CountUpNumber,
  MorphActionButton,
  type MorphButtonStatus,
} from '@/shared/motion';
import { useCodeChef } from '../hooks/useCodeChef';
import {
  CodeChefAccountCard,
  CodeChefConnectCard,
  CodeChefSummaryGrid,
  CodeChefRatingChart,
  CodeChefContestTable,
  CodeChefHeatmap,
  CodeChefTopicsDifficulty,
  CodeChefBadges,
} from '../components';

export const CodeChefPage: React.FC = () => {
  const {
    status,
    details,
    loading,
    detailsLoading,
    initialSyncPending,
    syncTimedOut,
    error,
    actionError,
    cooldownText,
    canSync,
    connect,
    connecting,
    sync,
    syncing,
    setVisibility,
    disconnect,
    disconnecting,
    refetch,
  } = useCodeChef();

  const [syncMorphStatus, setSyncMorphStatus] = useState<MorphButtonStatus>('idle');
  const wasSyncingRef = useRef(false);

  useEffect(() => {
    if (syncing) {
      wasSyncingRef.current = true;
      setSyncMorphStatus('loading');
      return undefined;
    }
    if (wasSyncingRef.current) {
      wasSyncingRef.current = false;
      const failed = Boolean(actionError) || status?.status === 'ERROR';
      setSyncMorphStatus(failed ? 'error' : 'success');
      const timer = setTimeout(() => setSyncMorphStatus('idle'), 1800);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [syncing, actionError, status?.status]);

  if (loading) {
    return <SkeletonPage label="Loading CodeChef integration" />;
  }

  if (error && !status) {
    return (
      <div className="py-12">
        <ErrorState title="Unable to load CodeChef details" message={error} onRetry={refetch} />
      </div>
    );
  }

  if (!status?.connected) {
    return (
      <div className="mx-auto max-w-4xl py-4">
        <CodeChefConnectCard onConnect={connect} connecting={connecting} error={actionError} />
      </div>
    );
  }

  const totalSolved = details?.summary?.totalSolved ?? 0;
  const maxRating = details?.summary?.maxRating ?? status.currentRating ?? 0;
  const streak = details?.summary?.currentStreak ?? 0;

  return (
    <div className="mx-auto max-w-6xl space-y-8 text-left">
      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-status-rejected/30 bg-status-bg-rejected px-4 py-3 text-sm font-medium text-status-rejected"
        >
          {actionError}
        </div>
      )}
      {/* 1. ASYMMETRICAL RATING & BADGES HEADER */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <CodeChefAccountCard
            status={status}
            cooldownText={cooldownText}
            canSync={canSync}
            syncing={syncing}
            syncStatus={syncMorphStatus}
            onSync={sync}
            onTogglePublic={setVisibility}
            onDisconnect={disconnect}
            disconnecting={disconnecting}
          />
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex h-full flex-col justify-between shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-heading text-headline-sm font-bold text-ink">
                  <Star size={16} className="shrink-0 fill-award-gold text-award-gold" aria-hidden="true" />
                  <span>CodeChef Sync</span>
                </h2>
                <span className="badge badge-approved text-xs">Connected</span>
              </div>
              <p className="text-body-xs leading-relaxed text-ink-secondary">
                Competitive programming rating, contest rank, and badges are highlighted on your student profile.
              </p>
              <div className="space-y-1 pt-1 font-mono text-label-xs tabular-nums text-ink-secondary">
                <div>
                  Handle: <span className="font-bold text-ink">{status.handle}</span>
                </div>
                {status.currentRating !== null && status.currentRating !== undefined && (
                  <div>
                    Rating: <span className="font-bold text-ink">{status.currentRating} ({status.stars || 1}★)</span>
                  </div>
                )}
                <div>
                  Visibility: <span className="text-ink">{status.showPublic ? 'Public' : 'Private'}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-brand/20 pt-3">
              <MorphActionButton
                status={syncMorphStatus}
                label={cooldownText || 'Sync CodeChef'}
                loadingLabel="Syncing…"
                successLabel="Synced"
                icon={<RefreshCw size={13} className={syncing ? 'animate-spin' : ''} aria-hidden="true" />}
                disabled={!canSync || syncing}
                onClick={sync}
              />
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 1B. BENTO KPI TELEMETRY STRIP */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <BentoCard spotlight className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-ui text-label-xs font-semibold uppercase tracking-wider">Current Rating</span>
            <Star size={16} className="fill-award-gold text-award-gold" aria-hidden="true" />
          </div>
          <p className="mt-2 text-headline-md font-bold text-ink">
            {status.currentRating !== null && status.currentRating !== undefined ? (
              <CountUpNumber value={status.currentRating} />
            ) : (
              <span className="font-mono text-headline-sm">Unrated</span>
            )}
          </p>
        </BentoCard>

        <BentoCard spotlight className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-ui text-label-xs font-semibold uppercase tracking-wider">Peak Rating</span>
            <Trophy size={16} className="text-ink-brand" aria-hidden="true" />
          </div>
          <p className="mt-2 text-headline-md font-bold text-ink">
            <CountUpNumber value={maxRating} />
          </p>
        </BentoCard>

        <BentoCard spotlight className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-ui text-label-xs font-semibold uppercase tracking-wider">Problems Solved</span>
            <CheckSquare size={16} className="text-status-approved" aria-hidden="true" />
          </div>
          <p className="mt-2 text-headline-md font-bold text-ink">
            <CountUpNumber value={totalSolved} />
          </p>
        </BentoCard>

        <BentoCard spotlight className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-ui text-label-xs font-semibold uppercase tracking-wider">Active Streak</span>
            <Flame size={16} className="text-brand" aria-hidden="true" />
          </div>
          <p className="mt-2 text-headline-md font-bold text-ink">
            <CountUpNumber value={streak} suffix=" days" />
          </p>
        </BentoCard>
      </div>

      {syncTimedOut && (
        <ErrorState
          bare
          message="CodeChef sync is taking longer than expected."
          onRetry={refetch}
        />
      )}

      {(detailsLoading || (initialSyncPending && !syncTimedOut)) && (
        <div className="surface flex items-center justify-center gap-3 rounded-2xl border border-edge p-8 text-center text-sm text-ink-muted">
          <RefreshCw className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
          <span>Syncing your CodeChef rating, contest history, and solved stats…</span>
        </div>
      )}

      {status.status === 'ERROR' && status.lastError && (
        <div className="rounded-2xl border border-status-rejected/30 bg-status-bg-rejected px-4 py-3 text-body-sm text-status-rejected">
          CodeChef sync failed: {status.lastError}
        </div>
      )}

      {/* 2. MASONRY SUMMARY, CONTESTS & PERFORMANCE BOARDS */}
      {details && (
        <MasonryGrid cols={2}>
          {details.summary && (
            <MasonryItem>
              <CodeChefSummaryGrid summary={details.summary} />
            </MasonryItem>
          )}

          {details.contests && details.contests.length > 0 && (
            <>
              <MasonryItem>
                <CodeChefRatingChart contests={details.contests} />
              </MasonryItem>

              <MasonryItem>
                <CodeChefContestTable contests={details.contests} />
              </MasonryItem>
            </>
          )}

          {details.difficulty && (
            <MasonryItem>
              <CodeChefTopicsDifficulty difficulty={details.difficulty} topics={details.topics || []} />
            </MasonryItem>
          )}

          {details.heatmap && (
            <MasonryItem>
              <CodeChefHeatmap heatmap={details.heatmap} />
            </MasonryItem>
          )}

          {details.badges && details.badges.length > 0 && (
            <MasonryItem>
              <CodeChefBadges badges={details.badges} />
            </MasonryItem>
          )}
        </MasonryGrid>
      )}
    </div>
  );
};

export default CodeChefPage;
