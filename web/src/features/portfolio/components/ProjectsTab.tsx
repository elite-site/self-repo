import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Github,
  ExternalLink,
  Loader2,
  FolderGit2,
  Star,
  GitFork,
  ChevronRight,
  RefreshCw,
  Eye,
} from 'lucide-react';
import { portfolioApi } from '../api';
import { GithubRepoItem, StudentPortfolioResponse } from '@/shared/types';
import { EmptyState } from '@/shared/ui/EmptyState';
import { ErrorState } from '@/shared/ui/ErrorState';
import { ReadmeExcerptView } from '@/shared/ui/ReadmeExcerptView';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryLayout';
import {
  BentoCard,
  CountUpNumber,
  KineticHeading,
  MorphFilterBar,
  ViewModeMorph,
  type ViewMode,
} from '@/shared/motion';
import { cn } from '@/shared/lib/cn';
import { PortfolioPreviewModal } from './PortfolioPreviewModal';

const LANG_COLORS: Record<string, string> = {
  TypeScript: 'bg-blue-500',
  JavaScript: 'bg-amber-400',
  Python: 'bg-emerald-500',
  Java: 'bg-amber-700',
  'C++': 'bg-pink-500',
  C: 'bg-neutral-500',
  HTML: 'bg-orange-500',
  CSS: 'bg-indigo-500',
  Go: 'bg-cyan-500',
  Rust: 'bg-orange-600',
  PHP: 'bg-purple-500',
  Ruby: 'bg-red-500',
  Shell: 'bg-lime-500',
};
const FALLBACK_LANG_COLORS = ['bg-brand', 'bg-blue-500', 'bg-emerald-500', 'bg-purple-500', 'bg-amber-500'];

function getLanguageColor(name: string, index: number): string {
  return LANG_COLORS[name] || FALLBACK_LANG_COLORS[index % FALLBACK_LANG_COLORS.length];
}

function formatRelativeTime(dateStr?: string | null): string {
  if (!dateStr) return 'Recently';
  const time = new Date(dateStr).getTime();
  if (Number.isNaN(time)) return 'Recently';
  const diffSec = Math.round((Date.now() - time) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.round(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(dateStr).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

type RepoFilter = 'all' | 'original' | 'forked';

export const ProjectsTab: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [portfolioData, setPortfolioData] = useState<StudentPortfolioResponse | null>(null);
  const [filter, setFilter] = useState<RepoFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [previewRepo, setPreviewRepo] = useState<GithubRepoItem | null>(null);

  const pollAttemptsRef = useRef(0);

  const loadData = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await portfolioApi.getStudentPortfolio();
      setPortfolioData(data);
    } catch {
      if (!opts?.silent) {
        setError('We could not load your portfolio. Check your connection and try again.');
      }
    } finally {
      if (!opts?.silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const isGithubConnected = Boolean(portfolioData?.connected);
  const showcasedRepos = useMemo(
    () => portfolioData?.showcasedRepos || portfolioData?.showcased || [],
    [portfolioData],
  );
  const hasShowcasedRepos = isGithubConnected && showcasedRepos.length > 0;
  const syncStatus = portfolioData?.githubAccount?.syncStatus;
  const lastSynced = portfolioData?.githubAccount?.lastSyncedAt || portfolioData?.account?.lastSyncedAt;
  const isSyncing =
    syncStatus === 'QUEUED' ||
    syncStatus === 'RUNNING' ||
    (isGithubConnected && !lastSynced && showcasedRepos.length === 0 && syncStatus !== 'FAILED');

  useEffect(() => {
    if (!isSyncing) {
      pollAttemptsRef.current = 0;
      return undefined;
    }

    const interval = setInterval(() => {
      if (pollAttemptsRef.current >= 20) {
        clearInterval(interval);
        return;
      }
      pollAttemptsRef.current += 1;
      void loadData({ silent: true });
    }, 3000);

    return () => clearInterval(interval);
  }, [isSyncing, loadData]);

  const originalCount = useMemo(() => showcasedRepos.filter((r) => !r.isFork).length, [showcasedRepos]);
  const forkCount = useMemo(() => showcasedRepos.filter((r) => r.isFork).length, [showcasedRepos]);
  const totalStars = useMemo(
    () => showcasedRepos.reduce((sum, r) => sum + (r.stars || 0), 0),
    [showcasedRepos],
  );

  const filteredRepos = useMemo(() => {
    if (filter === 'original') return showcasedRepos.filter((r) => !r.isFork);
    if (filter === 'forked') return showcasedRepos.filter((r) => r.isFork);
    return showcasedRepos;
  }, [showcasedRepos, filter]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center" role="status" aria-label="Loading portfolio projects">
        <Loader2 className="h-8 w-8 animate-spin text-ink-muted" aria-hidden="true" />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadData} />;
  }

  const filterItems = [
    { value: 'all' as const, label: 'All Builds', count: showcasedRepos.length },
    { value: 'original' as const, label: 'Original', count: originalCount },
    ...(forkCount > 0 ? [{ value: 'forked' as const, label: 'Forked', count: forkCount }] : []),
  ];

  const renderRepoCard = (repo: GithubRepoItem, idx: number) => {
    const languages = repo.languages || {};
    const totalBytes = Object.values(languages).reduce((sum, b) => sum + (Number(b) || 0), 0);
    const languageList = Object.entries(languages)
      .map(([name, bytes]) => ({
        name,
        bytes: Number(bytes),
        percent: totalBytes > 0 ? (Number(bytes) / totalBytes) * 100 : 0,
      }))
      .sort((a, b) => b.bytes - a.bytes);

    const rank = repo.showcaseRank ?? idx + 1;

    return (
      <BentoCard
        interactive
        spotlight
        className={cn(
          'flex h-full flex-col justify-between gap-4 p-5 sm:p-6',
          rank === 1 ? 'border-brand/40 ring-1 ring-brand/20' : 'border-edge',
        )}
      >
        <div className="space-y-3">
          {/* Header: Rank + Title + Stars */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-label-xs font-bold tabular-nums',
                  rank === 1 ? 'bg-brand text-on-primary shadow-brand' : 'border border-edge bg-surface-sunken text-ink',
                )}
              >
                #{rank}
              </span>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={repo.htmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="group inline-flex items-center gap-1.5 font-heading text-headline-xs font-bold text-ink transition-colors hover:text-ink-brand sm:text-headline-sm"
                  >
                    <span className="truncate">{repo.name}</span>
                    <ExternalLink size={14} className="shrink-0 text-ink-muted group-hover:text-ink-brand" />
                  </a>

                  {repo.isFork && (
                    <span className="badge badge-draft inline-flex items-center gap-1 px-1.5 py-0 text-xs">
                      <GitFork size={11} aria-hidden="true" />
                      <span>Fork</span>
                    </span>
                  )}
                </div>

                <div className="mt-1">
                  <ReadmeExcerptView
                    repoId={repo.id}
                    excerpt={repo.readmeExcerpt}
                    fallbackDescription={repo.description}
                  />
                </div>
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-edge bg-surface-sunken px-2.5 py-1 font-mono text-label-xs text-ink-secondary">
              <Star size={12} className="fill-award-gold text-award-gold" aria-hidden="true" />
              <CountUpNumber value={repo.stars || 0} />
            </span>
          </div>

          {/* Languages Breakdown Bar */}
          {totalBytes > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
                {languageList.map((lang, lIdx) => (
                  <div
                    key={lang.name}
                    style={{ width: `${lang.percent}%` }}
                    className={getLanguageColor(lang.name, lIdx)}
                    title={`${lang.name}: ${lang.percent.toFixed(1)}%`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-2 text-label-xs text-ink-muted">
                {languageList.slice(0, 4).map((lang, lIdx) => (
                  <span key={lang.name} className="flex items-center gap-1">
                    <span className={cn('size-2 rounded-full', getLanguageColor(lang.name, lIdx))} />
                    <span className="font-medium text-ink">{lang.name}</span>
                    <span className="font-mono tabular-nums">{lang.percent.toFixed(0)}%</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Topics */}
          {repo.topics && repo.topics.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {repo.topics.map((topic) => (
                <span
                  key={topic}
                  className="rounded-md border border-edge bg-surface-sunken px-2 py-0.5 font-mono text-label-xs text-ink-secondary"
                >
                  #{topic}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Footer metadata + preview trigger */}
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-edge pt-3 text-body-xs text-ink-muted">
          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span>
              {repo.commitCount ? `${repo.commitCount} commits` : 'Repository synced'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Pushed {formatRelativeTime(repo.pushedAt)}</span>
          </div>

          <button
            type="button"
            onClick={() => setPreviewRepo(repo)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-edge bg-surface-sunken px-3 py-1.5 font-ui text-label-xs font-semibold text-ink transition-colors hover:border-brand-ring hover:text-ink-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
          >
            <Eye size={13} aria-hidden="true" />
            <span>Quick Preview</span>
          </button>
        </div>
      </BentoCard>
    );
  };

  return (
    <div className="space-y-6">
      {hasShowcasedRepos ? (
        <div className="space-y-6">
          {/* Header Bar + Telemetry */}
          <div className="flex flex-col justify-between gap-4 border-b border-edge pb-4 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-brand inline-flex items-center gap-1.5 font-bold">
                  <Github size={13} aria-hidden="true" />
                  <span>Synced from GitHub</span>
                </span>
                {lastSynced && (
                  <span className="font-mono text-label-xs text-ink-muted">
                    Updated {formatRelativeTime(lastSynced)}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full border border-edge bg-surface-sunken px-2.5 py-0.5 font-mono text-label-xs text-ink-secondary">
                  <Star size={11} className="fill-award-gold text-award-gold" aria-hidden="true" />
                  <CountUpNumber value={totalStars} /> total stars
                </span>
              </div>

              <KineticHeading as="h2" kicker="Pinned Showcase" className="font-heading text-headline-sm text-ink">
                Showcased Repositories
              </KineticHeading>
            </div>

            <Link
              to="/github"
              className="btn btn-secondary inline-flex min-h-[44px] shrink-0 items-center gap-1.5 self-start text-xs font-bold sm:self-center"
            >
              <span>Manage GitHub Showcase</span>
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {/* Filter Bar & ViewModeMorph */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <MorphFilterBar
              items={filterItems}
              value={filter}
              onChange={setFilter}
              layoutId="portfolio-projects-filter"
              ariaLabel="Filter repositories"
            />
            <ViewModeMorph
              value={viewMode}
              onChange={setViewMode}
              modes={['grid', 'list']}
              layoutId="portfolio-projects-view"
              ariaLabel="Repository layout"
            />
          </div>

          {viewMode === 'grid' ? (
            <MasonryGrid cols={2}>
              {filteredRepos.map((repo, idx) => (
                <MasonryItem key={repo.id}>{renderRepoCard(repo, idx)}</MasonryItem>
              ))}
            </MasonryGrid>
          ) : (
            <div className="space-y-4">
              {filteredRepos.map((repo, idx) => (
                <div key={repo.id}>{renderRepoCard(repo, idx)}</div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {isGithubConnected ? (
            isSyncing ? (
              <BentoCard spotlight className="flex flex-col justify-between gap-3 border-brand/25 bg-brand-soft/25 p-4 sm:flex-row sm:items-center sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface text-ink shadow-sm">
                    <RefreshCw size={18} className="animate-spin text-ink-brand" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-heading text-label-md font-bold text-ink">
                      Syncing your GitHub repositories...
                    </p>
                    <p className="text-body-sm text-ink-secondary">
                      Your repositories are being imported in the background. Check back in a moment.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="btn btn-secondary inline-flex min-h-[44px] shrink-0 items-center gap-1.5 self-start text-xs font-bold sm:self-center"
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  <span>Refresh</span>
                </button>
              </BentoCard>
            ) : (
              <EmptyState
                icon={FolderGit2}
                title="No repositories showcased yet"
                description="Select repositories from your connected GitHub account to display them here."
                action={
                  <Link to="/github" className="btn btn-primary min-h-[44px]">
                    <Github size={16} aria-hidden="true" />
                    <span>Choose Repositories</span>
                  </Link>
                }
              />
            )
          ) : (
            <EmptyState
              icon={FolderGit2}
              title="Showcase your GitHub repositories"
              description="Connect your GitHub account to showcase your top repositories on your portfolio."
              action={
                <Link to="/github" className="btn btn-primary min-h-[44px]">
                  <Github size={16} aria-hidden="true" />
                  <span>Connect GitHub</span>
                </Link>
              }
            />
          )}
        </div>
      )}

      <PortfolioPreviewModal
        open={Boolean(previewRepo)}
        onClose={() => setPreviewRepo(null)}
        title={previewRepo?.name ?? ''}
        subtitle={previewRepo?.fullName}
        badge={
          previewRepo ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-0.5 font-mono text-label-xs font-semibold text-ink-brand">
              <Star size={12} className="fill-award-gold text-award-gold" aria-hidden="true" />
              {previewRepo.stars || 0} stars · {previewRepo.commitCount || 0} commits
            </span>
          ) : null
        }
        footer={
          previewRepo ? (
            <>
              <button
                type="button"
                onClick={() => setPreviewRepo(null)}
                className="btn btn-secondary min-h-[44px]"
              >
                Close
              </button>
              <a
                href={previewRepo.htmlUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary inline-flex min-h-[44px] items-center gap-1.5"
              >
                <span>Open on GitHub</span>
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            </>
          ) : null
        }
      >
        {previewRepo && (
          <div className="space-y-4">
            <ReadmeExcerptView
              repoId={previewRepo.id}
              excerpt={previewRepo.readmeExcerpt}
              fallbackDescription={previewRepo.description}
            />

            {previewRepo.topics && previewRepo.topics.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {previewRepo.topics.map((topic) => (
                  <span
                    key={topic}
                    className="rounded-md border border-edge bg-surface-sunken px-2.5 py-1 font-mono text-label-xs text-ink-secondary"
                  >
                    #{topic}
                  </span>
                ))}
              </div>
            )}

            <div className="rounded-xl border border-edge bg-surface-sunken/60 p-3.5 font-mono text-label-xs text-ink-secondary">
              Last pushed {formatRelativeTime(previewRepo.pushedAt)}
            </div>
          </div>
        )}
      </PortfolioPreviewModal>
    </div>
  );
};

export default ProjectsTab;
