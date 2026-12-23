import React, { useEffect, useRef, useState } from 'react';
import { Search, Save, Code2, GitBranch, RefreshCw, Star, Layers, FolderGit2 } from 'lucide-react';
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
import { useGithub } from '../hooks/useGithub';
import { GithubNotConnected, GithubAccountCard, GithubRepoRow, GithubSkillsSection } from '../components';
import { GithubContributionsHeatmap } from '../components/GithubContributionsHeatmap';

type RepoSortBy = 'pushed' | 'stars' | 'name';

export const GithubPage: React.FC = () => {
  const {
    loading,
    error,
    statusData,
    connecting,
    syncing,
    disconnecting,
    savingShowcase,
    showcaseIds,
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    includeForks,
    setIncludeForks,
    isSyncActive,
    syncTimedOut,
    isCooldown,
    cooldownText,
    isShowcaseDirty,
    filteredRepos,
    fetchStatus,
    handleConnect,
    handleSync,
    handleDisconnect,
    toggleShowcase,
    moveShowcase,
    handleSaveShowcase,
    editingSkills,
    setEditingSkills,
    savingSkills,
    selectedSkillIds,
    toggleSkillShowcase,
    selectAllSkills,
    clearAllSkills,
    isSkillsDirty,
    handleSaveSkills,
    handleCancelEditSkills,
  } = useGithub();

  const [syncMorphStatus, setSyncMorphStatus] = useState<MorphButtonStatus>('idle');
  const [saveShowcaseStatus, setSaveShowcaseStatus] = useState<MorphButtonStatus>('idle');
  const wasSyncingRef = useRef(false);
  const wasSavingRef = useRef(false);

  useEffect(() => {
    const busy = syncing || isSyncActive;
    if (busy) {
      wasSyncingRef.current = true;
      setSyncMorphStatus('loading');
      return undefined;
    }
    if (wasSyncingRef.current) {
      wasSyncingRef.current = false;
      const failed = statusData?.account?.syncStatus === 'FAILED' || Boolean(error);
      setSyncMorphStatus(failed ? 'error' : 'success');
      const timer = setTimeout(() => setSyncMorphStatus('idle'), 1800);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [syncing, isSyncActive, statusData?.account?.syncStatus, error]);

  useEffect(() => {
    if (savingShowcase) {
      wasSavingRef.current = true;
      setSaveShowcaseStatus('loading');
      return undefined;
    }
    if (wasSavingRef.current) {
      wasSavingRef.current = false;
      setSaveShowcaseStatus(error ? 'error' : 'success');
      const timer = setTimeout(() => setSaveShowcaseStatus('idle'), 1800);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [savingShowcase, error]);

  if (loading) {
    return <SkeletonPage label="Loading GitHub integration" />;
  }

  if (error && !statusData) {
    return (
      <div className="py-12">
        <ErrorState
          title="Unable to load GitHub details"
          message={error}
          onRetry={() => fetchStatus()}
        />
      </div>
    );
  }

  const isConnected = Boolean(statusData?.connected && statusData?.account);

  if (!isConnected) {
    return <GithubNotConnected connecting={connecting} onConnect={handleConnect} />;
  }

  const skills = statusData?.skills || [];
  const account = statusData?.account;

  return (
    <div className="mx-auto max-w-6xl space-y-8 text-left">
      {/* 1. ASYMMETRICAL STATS HEADER */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <GithubAccountCard
            account={account}
            skills={skills}
            syncing={syncing}
            isSyncActive={isSyncActive}
            isCooldown={isCooldown}
            cooldownText={cooldownText}
            disconnecting={disconnecting}
            syncStatus={syncMorphStatus}
            onSync={handleSync}
            onDisconnect={handleDisconnect}
          />
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex h-full flex-col justify-between shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-heading text-headline-sm font-bold text-ink">
                  <GitBranch size={16} className="shrink-0 text-brand" aria-hidden="true" />
                  <span>GitHub Sync</span>
                </h2>
                <span className="badge badge-brand text-xs">
                  {isSyncActive ? 'Syncing…' : 'Active'}
                </span>
              </div>
              <p className="text-body-xs leading-relaxed text-ink-secondary">
                Featured repositories power your public portfolio and verified skill tags. Showcase up to 30 projects.
              </p>
              <div className="space-y-1 pt-1 font-mono text-label-xs tabular-nums text-ink-secondary">
                <div>
                  Selected: <span className="font-bold text-ink">{showcaseIds.length}</span> / 30
                </div>
                <div>
                  Public Repos: <span className="text-ink">{filteredRepos.length}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-brand/20 pt-3">
              <MorphActionButton
                status={syncMorphStatus}
                label={isCooldown && cooldownText ? cooldownText : 'Sync Repos'}
                loadingLabel="Syncing…"
                successLabel="Synced"
                icon={<RefreshCw size={13} className={syncing || isSyncActive ? 'animate-spin' : ''} aria-hidden="true" />}
                disabled={syncing || isSyncActive || isCooldown}
                onClick={handleSync}
              />
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 1B. BENTO KPI TELEMETRY STRIP */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <BentoCard spotlight className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-ui text-label-xs font-semibold uppercase tracking-wider">Public Repos</span>
            <FolderGit2 size={16} className="text-ink-brand" aria-hidden="true" />
          </div>
          <p className="mt-2 text-headline-md font-bold text-ink">
            <CountUpNumber value={account?.publicReposCount ?? 0} />
          </p>
        </BentoCard>

        <BentoCard spotlight className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-ui text-label-xs font-semibold uppercase tracking-wider">Total Stars</span>
            <Star size={16} className="fill-award-gold text-award-gold" aria-hidden="true" />
          </div>
          <p className="mt-2 text-headline-md font-bold text-ink">
            <CountUpNumber value={account?.totalStarsCount ?? 0} />
          </p>
        </BentoCard>

        <BentoCard spotlight className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-ui text-label-xs font-semibold uppercase tracking-wider">Showcased</span>
            <GitBranch size={16} className="text-status-approved" aria-hidden="true" />
          </div>
          <p className="mt-2 text-headline-md font-bold text-ink">
            <CountUpNumber value={showcaseIds.length} suffix=" / 30" />
          </p>
        </BentoCard>

        <BentoCard spotlight className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-ui text-label-xs font-semibold uppercase tracking-wider">Skills Detected</span>
            <Layers size={16} className="text-ink-brand" aria-hidden="true" />
          </div>
          <p className="mt-2 text-headline-md font-bold text-ink">
            <CountUpNumber value={skills.length} />
          </p>
        </BentoCard>
      </div>

      {/* CONTRIBUTION HEATMAP */}
      <GithubContributionsHeatmap />

      {/* SKILLS TAGS SECTION */}
      <GithubSkillsSection
        skills={skills}
        selectedSkillIds={selectedSkillIds}
        editingSkills={editingSkills}
        savingSkills={savingSkills}
        isSkillsDirty={isSkillsDirty}
        onStartEdit={() => setEditingSkills(true)}
        onCancelEdit={handleCancelEditSkills}
        onSaveSkills={handleSaveSkills}
        onToggleSkill={toggleSkillShowcase}
        onSelectAll={selectAllSkills}
        onClearAll={clearAllSkills}
      />

      {/* 2. REPOSITORY SHOWCASE WITH MASONRY LAYOUT */}
      <div className="space-y-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-heading text-headline-sm font-bold tabular-nums text-ink">
              Showcase Repositories ({showcaseIds.length}/30)
            </h2>
            <p className="text-body-sm text-ink-secondary">
              Select and order the repositories to feature prominently on your student profile.
            </p>
          </div>

          {(isShowcaseDirty || saveShowcaseStatus === 'success') && (
            <MorphActionButton
              status={saveShowcaseStatus}
              label="Save Showcase"
              loadingLabel="Saving…"
              successLabel="Saved"
              icon={<Save size={16} aria-hidden="true" />}
              disabled={savingShowcase}
              onClick={handleSaveShowcase}
              className="self-start sm:self-auto"
            />
          )}
        </div>

        <div className="flex flex-col gap-3 pt-2 sm:flex-row">
          <div className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter repositories by name, language or keyword…"
              aria-label="Filter repositories"
              className="input min-h-[44px] pl-10"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as RepoSortBy)}
              aria-label="Sort repositories"
              className="select min-h-[44px] text-xs"
            >
              <option value="pushed">Recently pushed</option>
              <option value="stars">Most stars</option>
              <option value="name">Repository name</option>
            </select>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap pl-2 text-label-sm text-ink-secondary">
              <input
                type="checkbox"
                checked={includeForks}
                onChange={(e) => setIncludeForks(e.target.checked)}
                className="checkbox"
              />
              <span>Forks</span>
            </label>
          </div>
        </div>

        <div className="pt-2">
          {account?.syncStatus === 'FAILED' && account.syncError && (
            <div className="mb-4 rounded-xl border border-status-rejected/30 bg-status-bg-rejected px-4 py-3 text-body-sm text-status-rejected">
              GitHub sync failed: {account.syncError}
            </div>
          )}
          {syncTimedOut && (
            <div className="mb-4">
              <ErrorState
                bare
                message="GitHub sync is taking longer than expected."
                onRetry={() => void fetchStatus()}
              />
            </div>
          )}
          {filteredRepos.length === 0 ? (
            <div className="surface rounded-2xl border border-edge px-4 py-12 text-center">
              {isSyncActive && !syncTimedOut && (statusData?.repos?.length ?? 0) === 0 ? (
                <>
                  <RefreshCw className="mx-auto mb-2 h-8 w-8 animate-spin text-brand" aria-hidden="true" />
                  <p className="font-heading text-body-md font-semibold text-ink">
                    Syncing your GitHub repositories &amp; skills…
                  </p>
                  <p className="mt-1 text-body-xs text-ink-muted">
                    Fetching public repos, languages, and stars from GitHub. This usually takes a few seconds.
                  </p>
                </>
              ) : (statusData?.repos?.length ?? 0) === 0 ? (
                <div className="space-y-3">
                  <FolderGit2 className="mx-auto h-10 w-10 text-ink-muted" aria-hidden="true" />
                  <p className="text-body-sm font-medium text-ink">No repositories synced yet</p>
                  <p className="text-body-xs text-ink-muted">
                    Sync your GitHub account to import your public repositories.
                  </p>
                  <button
                    type="button"
                    onClick={handleSync}
                    disabled={syncing || isCooldown}
                    className="btn btn-secondary min-h-[44px] text-xs"
                  >
                    <RefreshCw size={14} aria-hidden="true" />
                    <span>Sync Repos</span>
                  </button>
                </div>
              ) : (
                <>
                  <Code2 className="mx-auto mb-2 h-10 w-10 text-ink-muted" aria-hidden="true" />
                  <p className="text-body-sm text-ink-secondary">No repositories match your filter.</p>
                </>
              )}
            </div>
          ) : (
            <MasonryGrid cols={2}>
              {filteredRepos.map((r) => {
                const idx = showcaseIds.indexOf(r.id);
                const isShowcased = idx !== -1;
                return (
                  <MasonryItem key={r.id}>
                    <GithubRepoRow
                      repo={r}
                      isShowcased={isShowcased}
                      showcaseRank={idx}
                      onToggleShowcase={toggleShowcase}
                      onMoveUp={() => moveShowcase(idx, 'up')}
                      onMoveDown={() => moveShowcase(idx, 'down')}
                      canMoveUp={idx > 0}
                      canMoveDown={idx < showcaseIds.length - 1}
                    />
                  </MasonryItem>
                );
              })}
            </MasonryGrid>
          )}
        </div>
      </div>
    </div>
  );
};

export default GithubPage;
