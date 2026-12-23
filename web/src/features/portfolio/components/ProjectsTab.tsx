import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Github,
  ExternalLink,
  FolderGit2,
  Star,
  GitFork,
  ChevronRight,
  RefreshCw,
  Eye,
  Plus,
  Users,
  Pencil,
  Trash2,
  Globe,
  Lock,
} from 'lucide-react';
import { portfolioApi } from '../api';
import { teamsApi } from '@/features/teams/api';
import { Team } from '@/features/teams/types';
import { GithubRepoItem, Project, StudentPortfolioResponse } from '@/shared/types';
import { EmptyState } from '@/shared/ui/EmptyState';
import { ErrorState } from '@/shared/ui/ErrorState';
import { ReadmeExcerptView } from '@/shared/ui/ReadmeExcerptView';
import { useToast } from '@/shared/ui/Toast';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { safeUrl } from '@/shared/utils/safeUrl';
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
import { ProjectFormModal } from './ProjectFormModal';

const LANG_COLORS: Record<string, string> = {
  TypeScript: 'bg-status-solid-review',
  JavaScript: 'bg-status-solid-pending',
  Python: 'bg-status-solid-approved',
  Java: 'bg-status-solid-changes',
  'C++': 'bg-brand',
  C: 'bg-status-solid-draft',
  HTML: 'bg-status-solid-changes',
  CSS: 'bg-status-solid-review',
  Go: 'bg-info',
  Rust: 'bg-status-solid-rejected',
  PHP: 'bg-accent',
  Ruby: 'bg-status-solid-rejected',
  Shell: 'bg-status-solid-approved',
};
const FALLBACK_LANG_COLORS = [
  'bg-brand',
  'bg-status-solid-review',
  'bg-status-solid-approved',
  'bg-status-solid-changes',
  'bg-status-solid-pending',
];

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
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [portfolioData, setPortfolioData] = useState<StudentPortfolioResponse | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [filter, setFilter] = useState<RepoFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [previewRepo, setPreviewRepo] = useState<GithubRepoItem | null>(null);

  // Project create/edit modal
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [defaultTeamId, setDefaultTeamId] = useState('');
  const [savingProject, setSavingProject] = useState(false);
  const [projectFormError, setProjectFormError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const pollAttemptsRef = useRef(0);
  const loadControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  const loadData = useCallback(async (opts?: { silent?: boolean }) => {
    loadControllerRef.current?.abort();
    const controller = new AbortController();
    loadControllerRef.current = controller;

    if (!opts?.silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const [data, myTeams] = await Promise.all([
        portfolioApi.getStudentPortfolio(controller.signal),
        teamsApi.getMyTeams().catch(() => []),
      ]);
      if (controller.signal.aborted || !isMountedRef.current) return;
      setPortfolioData(data);
      setTeams(Array.isArray(myTeams) ? myTeams : []);
    } catch {
      if (controller.signal.aborted || !isMountedRef.current) return;
      if (!opts?.silent) {
        setError('We could not load your portfolio. Check your connection and try again.');
      }
    } finally {
      if (!controller.signal.aborted && isMountedRef.current && !opts?.silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    void loadData();
    return () => {
      isMountedRef.current = false;
      loadControllerRef.current?.abort();
      loadControllerRef.current = null;
    };
  }, [loadData]);

  // If navigated from TeamCard (?teamId=...), open Add Project modal pre-linked to that team
  useEffect(() => {
    const queryTeamId = searchParams.get('teamId');
    if (queryTeamId && !loading) {
      setEditingProject(null);
      setDefaultTeamId(queryTeamId);
      setProjectFormError(null);
      setProjectModalOpen(true);
      searchParams.delete('teamId');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, loading]);

  const isGithubConnected = Boolean(portfolioData?.connected);
  const showcasedRepos = useMemo(
    () => portfolioData?.showcasedRepos || portfolioData?.showcased || [],
    [portfolioData],
  );
  const customProjects = useMemo(
    () => portfolioData?.projects || [],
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

  const openCreateModal = () => {
    setEditingProject(null);
    setDefaultTeamId('');
    setProjectFormError(null);
    setProjectModalOpen(true);
  };

  const openEditModal = (project: Project) => {
    setEditingProject(project);
    setDefaultTeamId('');
    setProjectFormError(null);
    setProjectModalOpen(true);
  };

  const handleSaveProject = async (payload: {
    title: string;
    description: string;
    technologies: string[];
    githubUrl: string;
    videoUrl: string;
    teamId: string | null;
    githubRepoId?: string | null;
  }) => {
    setSavingProject(true);
    setProjectFormError(null);
    try {
      if (editingProject) {
        await portfolioApi.updateProject(editingProject.id, payload);
        showToast('Project updated and submitted for review.');
      } else {
        await portfolioApi.createProject(payload);
        showToast('Project created and submitted for review.');
      }
      setProjectModalOpen(false);
      await loadData({ silent: true });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setProjectFormError(msg || 'Failed to save project.');
    } finally {
      setSavingProject(false);
    }
  };

  const handleDeleteProject = async (project: Project) => {
    const confirmed = await confirm({
      title: `Delete "${project.title}"?`,
      description: 'This will remove the project from your portfolio.',
      confirmLabel: 'Delete project',
      tone: 'danger',
    });
    if (!confirmed) return;
    try {
      await portfolioApi.deleteProject(project.id);
      showToast('Project deleted.');
      await loadData({ silent: true });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showToast(msg || 'Failed to delete project.', 'error');
    }
  };

  const handleToggleVisibility = async (project: Project) => {
    setTogglingId(project.id);
    try {
      const res = await portfolioApi.setPortfolioPublic('projects', project.id, !project.isPublic);
      showToast(res.message || 'Visibility updated.');
      await loadData({ silent: true });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showToast(msg || 'Could not update project visibility.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6" role="status" aria-busy="true" aria-label="Loading portfolio projects">
        <span className="sr-only">Loading portfolio projects</span>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <BentoCard key={i} className="space-y-3 p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="skeleton h-5 w-24 rounded-full" />
                <div className="skeleton h-6 w-16 rounded-md" />
              </div>
              <div className="skeleton h-5 w-2/3 rounded-md" />
              <div className="skeleton h-4 w-full rounded-md" />
              <div className="skeleton h-4 w-4/5 rounded-md" />
            </BentoCard>
          ))}
        </div>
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

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return 'badge badge-approved';
      case 'REJECTED':
        return 'badge badge-rejected';
      case 'CHANGES_REQUESTED':
        return 'badge badge-review';
      default:
        return 'badge badge-pending';
    }
  };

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

              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {(() => {
                    const safeRepoHref = safeUrl(repo.htmlUrl, { allowRelative: false, allowMailto: false });
                    return safeRepoHref ? (
                      <a
                        href={safeRepoHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex min-w-0 max-w-full items-center gap-1.5 font-heading text-headline-xs font-bold text-ink transition-colors hover:text-ink-brand sm:text-headline-sm"
                      >
                        <span className="min-w-0 truncate">{repo.name}</span>
                        <ExternalLink size={14} className="shrink-0 text-ink-muted group-hover:text-ink-brand" />
                      </a>
                    ) : (
                      <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-heading text-headline-xs font-bold text-ink sm:text-headline-sm truncate">
                        {repo.name}
                      </span>
                    );
                  })()}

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
    <div className="space-y-10">
      {/* 1. TEAM & CUSTOM PROJECTS */}
      <section className="space-y-5" aria-label="Team and portfolio projects">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-edge pb-4">
          <div className="space-y-1">
            <KineticHeading as="h2" kicker="Portfolio & Squad Builds" className="font-heading text-headline-sm text-ink">
              Projects & Team Builds
            </KineticHeading>
            <p className="text-body-xs text-ink-secondary">
              Add custom or team-linked projects for faculty review and public showcase.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="btn btn-primary inline-flex min-h-[44px] items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Project</span>
          </button>
        </div>

        {customProjects.length === 0 ? (
          <div className="surface rounded-2xl border border-dashed border-edge p-8 text-center space-y-3">
            <FolderGit2 className="w-10 h-10 text-ink-muted mx-auto" aria-hidden="true" />
            <div>
              <h3 className="text-body-sm font-bold text-ink">No custom or team projects yet</h3>
              <p className="text-body-xs text-ink-muted max-w-md mx-auto mt-1">
                Create a project and optionally link it to one of your squads so all teammates share credit on their portfolios.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="btn btn-secondary inline-flex items-center gap-1.5 min-h-[44px]"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Create First Project</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {customProjects.map((p) => {
              const stack = p.techStack || p.technologies || [];
              const canManage = p.canManage !== false;
              const safeGit = safeUrl(p.githubUrl || undefined);
              const safeDemo = safeUrl(p.videoUrl || p.driveVideoUrl || undefined);

              return (
                <div key={p.id}>
                  <BentoCard interactive className="flex h-full flex-col justify-between gap-4 p-5 border-edge">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={getStatusBadgeClass(p.status)}>{p.status}</span>
                          {p.team && (
                            <Link
                              to="/teams"
                              className="badge badge-brand inline-flex items-center gap-1 hover:underline"
                            >
                              <Users className="w-3 h-3" aria-hidden="true" />
                              <span>{p.team.name}</span>
                            </Link>
                          )}
                          {p.isPublic && (
                            <span className="badge badge-approved inline-flex items-center gap-1">
                              <Globe className="w-3 h-3" aria-hidden="true" /> Public
                            </span>
                          )}
                        </div>

                        {canManage && (
                          <div className="flex items-center gap-1 shrink-0">
                            {p.status === 'APPROVED' && (
                              <button
                                type="button"
                                onClick={() => void handleToggleVisibility(p)}
                                disabled={togglingId === p.id}
                                title={p.isPublic ? 'Hide from public profile' : 'Show on public profile'}
                                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-edge bg-surface-sunken text-ink-secondary hover:text-ink-brand cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                                aria-label={p.isPublic ? `Hide ${p.title}` : `Publish ${p.title}`}
                              >
                                {p.isPublic ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-edge bg-surface-sunken text-ink-secondary hover:text-ink-brand cursor-pointer transition-colors"
                              aria-label={`Edit ${p.title}`}
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteProject(p)}
                              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-edge bg-surface-sunken text-ink-muted hover:text-status-rejected cursor-pointer transition-colors"
                              aria-label={`Delete ${p.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="min-w-0">
                        <h3 className="min-w-0 max-w-full truncate font-heading text-headline-xs font-bold text-ink">
                          {p.title}
                        </h3>
                        {p.description && (
                          <p className="mt-1 text-body-sm text-ink-secondary line-clamp-3">{p.description}</p>
                        )}
                      </div>

                      {p.reviewNote && (
                        <div className="p-2.5 rounded-lg bg-status-bg-review border border-edge text-label-xs text-ink">
                          <span className="font-bold">Review note:</span> {p.reviewNote}
                        </div>
                      )}

                      {stack.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {stack.map((tech) => (
                            <span
                              key={tech}
                              className="rounded-md border border-edge bg-surface-sunken px-2 py-0.5 font-mono text-label-xs text-ink-secondary"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}

                      {p.team?.members && p.team.members.length > 0 && (
                        <div className="pt-1 flex flex-wrap items-center gap-1.5 text-label-xs text-ink-muted">
                          <span className="font-semibold">Team:</span>
                          {p.team.members.map((m, i) => (
                            <span key={m.student?.id || i} className="rounded-full bg-surface-sunken border border-edge px-2 py-0.5">
                              {m.student?.name} ({m.student?.rollNo})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {(safeGit || safeDemo) && (
                      <div className="flex items-center gap-4 border-t border-edge pt-3 text-label-xs font-semibold">
                        {safeGit && (
                          <a
                            href={safeGit}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-ink-secondary hover:text-ink"
                          >
                            <Github className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Source</span>
                          </a>
                        )}
                        {safeDemo && (
                          <a
                            href={safeDemo}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-ink-brand hover:underline"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Live Demo</span>
                          </a>
                        )}
                      </div>
                    )}
                  </BentoCard>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. GITHUB SHOWCASED REPOSITORIES */}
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredRepos.map((repo, idx) => (
                <div key={repo.id}>{renderRepoCard(repo, idx)}</div>
              ))}
            </div>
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

      <ProjectFormModal
        isOpen={projectModalOpen}
        editingProject={editingProject}
        teams={teams}
        githubRepos={showcasedRepos}
        defaultTeamId={defaultTeamId}
        submitting={savingProject}
        error={projectFormError}
        onClose={() => setProjectModalOpen(false)}
        onSubmit={handleSaveProject}
      />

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
              {(() => {
                const safePreviewRepoHref = safeUrl(previewRepo.htmlUrl, { allowRelative: false, allowMailto: false });
                return safePreviewRepoHref ? (
                  <a
                    href={safePreviewRepoHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary inline-flex min-h-[44px] items-center gap-1.5"
                  >
                    <span>Open on GitHub</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                ) : null;
              })()}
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
