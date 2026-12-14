import React from 'react';
import { Star, RefreshCw } from 'lucide-react';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { ErrorState } from '@/shared/ui/ErrorState';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryLayout';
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
      <div className="py-10 px-4 max-w-4xl mx-auto">
        <CodeChefConnectCard onConnect={connect} connecting={connecting} error={actionError} />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12 page-enter max-w-6xl mx-auto text-left">
      {/* 1. ASYMMETRICAL RATING & BADGES HEADER */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <CodeChefAccountCard
            status={status}
            cooldownText={cooldownText}
            canSync={canSync}
            syncing={syncing}
            onSync={sync}
            onTogglePublic={setVisibility}
            onDisconnect={disconnect}
            disconnecting={disconnecting}
          />
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex flex-col justify-between h-full shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-headline-sm font-bold text-ink flex items-center gap-2">
                  <Star size={16} className="text-award-gold fill-award-gold shrink-0" aria-hidden="true" />
                  <span>CodeChef Sync</span>
                </h2>
                <span className="badge badge-approved text-[11px]">Connected</span>
              </div>
              <p className="text-body-xs text-ink-secondary leading-relaxed">
                Competitive programming rating, contest rank, and badges are highlighted on your student profile.
              </p>
              <div className="space-y-1 pt-1 text-label-xs font-mono text-ink-secondary tabular-nums">
                <div>Handle: <span className="font-bold text-ink">{status.handle}</span></div>
                {status.currentRating !== null && status.currentRating !== undefined && (
                  <div>Rating: <span className="font-bold text-ink">{status.currentRating} ({status.stars || 1}★)</span></div>
                )}
                <div>Visibility: <span className="text-ink">{status.showPublic ? 'Public' : 'Private'}</span></div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-brand/20">
              <button
                type="button"
                onClick={sync}
                disabled={!canSync || syncing}
                className="btn btn-primary text-xs px-4 py-2 min-h-[44px] rounded-full inline-flex items-center gap-1.5 transition-all duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)]"
              >
                <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} aria-hidden="true" />
                <span>{cooldownText || (syncing ? 'Syncing...' : 'Sync CodeChef')}</span>
              </button>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {detailsLoading && !details && (
        <div className="p-8 text-center text-sm text-ink-muted surface rounded-2xl border border-edge">
          Loading rich CodeChef profile details...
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
