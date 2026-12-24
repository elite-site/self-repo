import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Code2,
  GitBranch,
  Globe,
  Star,
} from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import { Skeleton } from '@/shared/ui/Skeleton';
import { normalizeSocialLink, type SocialLinkKind } from '@/shared/utils/socialLinks';
import type { OnboardingData, OnboardingLinks, OnboardingProjectSuggestion } from '../../types';
import { onboardingSfx } from '../../utils/soundEffects';

export interface ActConnectProfilesProps {
  integrations: OnboardingData['integrations'];
  links: OnboardingLinks;
  derivedLinks?: Partial<OnboardingLinks>;
  fieldHelpDescription?: string;
  projectSuggestions?: OnboardingProjectSuggestion[];
  projectHelpDescription?: string;
  featuredRepoIds: string[];
  isSyncingGithub: boolean;
  isConnectingGithub: boolean;
  isSaving: boolean;
  onConnectGithub: () => void;
  onToggleFeaturedRepo: (repoId: string) => void;
  onUpdateLinks: (patch: Partial<OnboardingLinks>) => void;
  onFieldFocus: (field: string | null) => void;
  onTyping: () => void;
  onValidationError: (message: string) => void;
  onClearValidationError: () => void;
  onBack: () => void;
  onSkip: () => void;
  onSaveAndContinue: (normalizedLinks: Partial<OnboardingLinks>) => Promise<void>;
}

const MAX_FEATURED_REPOS = 5;

const LINK_FIELDS: ReadonlyArray<{
  field: keyof OnboardingLinks;
  kind: SocialLinkKind;
  label: string;
  placeholder: string;
  helper: string;
}> = [
  {
    field: 'codechefUrl',
    kind: 'codechef',
    label: 'CodeChef',
    placeholder: 'username or https://www.codechef.com/users/username',
    helper: 'Paste your URL or type your username to sync your CodeChef star rating.',
  },
  {
    field: 'linkedinUrl',
    kind: 'linkedin',
    label: 'LinkedIn',
    placeholder: 'username or https://www.linkedin.com/in/username',
    helper: 'Paste your full URL or just your LinkedIn username.',
  },
  {
    field: 'leetcodeUrl',
    kind: 'leetcode',
    label: 'LeetCode',
    placeholder: 'username or https://leetcode.com/u/username',
    helper: 'Paste your URL or type your username so recruiters see your problem-solving track record.',
  },
  {
    field: 'portfolioUrl',
    kind: 'portfolio',
    label: 'Personal Website',
    placeholder: 'yourname.dev or https://yourname.dev',
    helper: 'Optional personal site, blog, or deployed project showcase.',
  },
];

export const ActConnectProfiles: React.FC<ActConnectProfilesProps> = ({
  integrations,
  links,
  derivedLinks,
  fieldHelpDescription,
  projectSuggestions,
  projectHelpDescription,
  featuredRepoIds,
  isSyncingGithub,
  isConnectingGithub,
  isSaving,
  onConnectGithub,
  onToggleFeaturedRepo,
  onUpdateLinks,
  onFieldFocus,
  onTyping,
  onValidationError,
  onClearValidationError,
  onBack,
  onSkip,
  onSaveAndContinue,
}) => {
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof OnboardingLinks, string>>>({});

  const topRepos = useMemo(() => {
    const list = [...(integrations.repos ?? [])];
    list.sort((a, b) => {
      if (a.isShowcased !== b.isShowcased) return a.isShowcased ? -1 : 1;
      return b.stars - a.stars;
    });
    return list.slice(0, 8);
  }, [integrations.repos]);

  const handleFieldChange = (field: keyof OnboardingLinks, value: string) => {
    onUpdateLinks({ [field]: value });
    onTyping();
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
      onClearValidationError();
    }
  };

  const handleFieldBlur = (field: keyof OnboardingLinks, kind: SocialLinkKind) => {
    onFieldFocus(null);
    const raw = links[field] ?? '';
    if (!raw.trim()) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
      return;
    }
    const res = normalizeSocialLink(kind, raw);
    if (!res.ok) {
      const message = res.error ?? 'Please enter a valid profile link or handle.';
      setFieldErrors((prev) => ({ ...prev, [field]: message }));
      onboardingSfx.gentleError();
      onValidationError(message);
    } else {
      onUpdateLinks({ [field]: res.value });
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<keyof OnboardingLinks, string>> = {};
    const normalizedPatch: Partial<OnboardingLinks> = {};

    for (const cfg of LINK_FIELDS) {
      const raw = links[cfg.field] ?? '';
      const res = normalizeSocialLink(cfg.kind, raw);
      if (!res.ok) {
        nextErrors[cfg.field] = res.error ?? 'Invalid URL or handle.';
      } else {
        normalizedPatch[cfg.field] = res.value;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      const firstError = Object.values(nextErrors).find(Boolean) ?? 'Check highlighted links.';
      onboardingSfx.gentleError();
      onValidationError(firstError);
      return;
    }

    onUpdateLinks(normalizedPatch);
    onClearValidationError();
    await onSaveAndContinue(normalizedPatch);
  };

  const suggestedFields = useMemo(() => {
    const out = new Set<keyof OnboardingLinks>();
    for (const cfg of LINK_FIELDS) {
      const derived = derivedLinks?.[cfg.field]?.trim() ?? '';
      const current = links[cfg.field]?.trim() ?? '';
      if (derived && current && derived === current) {
        out.add(cfg.field);
      }
    }
    return out;
  }, [derivedLinks, links]);

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div>
        <h2 className="font-heading text-headline-sm font-bold text-ink">
          Connect GitHub &amp; your coding handles
        </h2>
        <p className="mt-1 font-body text-sm text-ink-secondary">
          Zero blank canvas—connect GitHub once to auto-map verified skills and repositories onto your Live Card.
        </p>
        {fieldHelpDescription && (
          <p className="mt-2 font-body text-xs text-ink-muted">{fieldHelpDescription}</p>
        )}
        {suggestedFields.size > 0 && (
          <div className="mt-3 rounded-lg border border-brand-ring/40 bg-brand-soft/40 px-3 py-2">
            <p className="font-ui text-xs font-semibold text-ink-brand">Suggested from your connected profiles</p>
            <p className="mt-0.5 font-body text-xs text-ink-secondary">
              We pre-filled links we could derive (GitHub/CodeChef/resume). Please confirm or edit them before continuing.
            </p>
          </div>
        )}
      </div>

      {/* GitHub 1-Click OAuth Box */}
      <div className="rounded-xl border border-edge bg-surface-sunken/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-ink-brand">
              <GitBranch className="size-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-ui text-sm font-bold text-ink">GitHub Auto-Sync</h3>
                {integrations.githubConnected && !isSyncingGithub && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-status-bg-approved px-2.5 py-0.5 font-ui text-xs font-semibold text-status-approved">
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                    Connected ({integrations.githubRepoCount} repos)
                  </span>
                )}
              </div>
              <p className="font-body text-xs text-ink-secondary">
                {isSyncingGithub
                  ? 'Scanning your public repos & mapping verified skills…'
                  : 'Imports your languages, frameworks, and top repositories automatically.'}
              </p>
            </div>
          </div>

          <Button
            variant={integrations.githubConnected ? 'secondary' : 'primary'}
            size="md"
            loading={isConnectingGithub || isSyncingGithub}
            loadingLabel={isSyncingGithub ? 'Syncing…' : 'Connecting…'}
            icon={GitBranch}
            onClick={onConnectGithub}
            className="min-h-[44px]"
          >
            {integrations.githubConnected ? 'Reconnect GitHub' : 'Connect GitHub'}
          </Button>
        </div>

        {/* Syncing Skeleton Shimmer */}
        {isSyncingGithub && (
          <div className="mt-4 space-y-2 border-t border-edge pt-3" aria-busy="true">
            <span className="sr-only" role="status">
              Syncing your GitHub repositories and deriving skills
            </span>
            <Skeleton className="h-4 w-2/3" />
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-9 w-28 rounded-full" />
              <Skeleton className="h-9 w-32 rounded-full" />
              <Skeleton className="h-9 w-24 rounded-full" />
            </div>
          </div>
        )}

        {/* Featured Repo Toggle Chips */}
        {!isSyncingGithub && integrations.githubConnected && topRepos.length > 0 && (
          <div className="mt-4 border-t border-edge pt-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="font-ui text-xs font-semibold text-ink-secondary">
                Feature up to {MAX_FEATURED_REPOS} repos on your card
              </p>
              <span className="font-mono text-xs text-ink-muted">
                {featuredRepoIds.length}/{MAX_FEATURED_REPOS}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {topRepos.map((repo) => {
                const isSelected = featuredRepoIds.includes(repo.id);
                const atCap = !isSelected && featuredRepoIds.length >= MAX_FEATURED_REPOS;

                return (
                  <button
                    key={repo.id}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={atCap}
                    onClick={() => {
                      onboardingSfx.chipTap();
                      onToggleFeaturedRepo(repo.id);
                    }}
                    className={cn(
                      'inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 py-2 font-ui text-xs font-medium transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                      'disabled:cursor-not-allowed disabled:opacity-50',
                      isSelected
                        ? 'border-brand bg-brand text-on-primary'
                        : 'border-edge bg-surface text-ink hover:border-brand-ring',
                    )}
                  >
                    <span className="max-w-[160px] truncate">{repo.name}</span>
                    {repo.stars > 0 && (
                      <span className="inline-flex items-center gap-0.5 opacity-85">
                        <Star className="size-3" aria-hidden="true" />
                        {repo.stars}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Derived Project Suggestions (best-effort, confirm/edit in Resume Builder) */}
      {projectSuggestions && projectSuggestions.length > 0 && (
        <div className="rounded-xl border border-edge bg-surface-sunken/40 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-ui text-sm font-bold text-ink">Project details derived from GitHub (confirm / edit)</h3>
              <p className="mt-1 font-body text-xs text-ink-secondary">
                {projectHelpDescription || 'We pulled repo descriptions and README excerpts where available. You can edit project details later in Resume Builder.'}
              </p>
            </div>
            <span className="rounded-full bg-surface px-2.5 py-1 font-mono text-xs text-ink-muted">
              {projectSuggestions.length} suggestion{projectSuggestions.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="mt-3 space-y-2.5">
            {projectSuggestions.map((project) => (
              <div key={project.id} className="rounded-lg border border-edge bg-surface p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-ui text-sm font-semibold text-ink">{project.name}</p>
                  {project.language && (
                    <span className="rounded-full border border-edge bg-surface-sunken px-2 py-0.5 font-ui text-xs text-ink-secondary">
                      {project.language}
                    </span>
                  )}
                  {project.isShowcased && (
                    <span className="rounded-full bg-status-bg-approved px-2 py-0.5 font-ui text-xs font-semibold text-status-approved">
                      Featured
                    </span>
                  )}
                </div>
                <p className="mt-1 font-body text-xs text-ink-secondary">
                  {project.description || 'No repo description yet. Add one in GitHub or edit this project in Resume Builder.'}
                </p>
                {project.readmeExcerpt && (
                  <p className="mt-2 rounded-md bg-surface-sunken px-2.5 py-2 font-body text-xs leading-relaxed text-ink-muted">
                    <span className="font-ui font-semibold text-ink-secondary">README excerpt:</span> {project.readmeExcerpt}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Coding & Social Links Form */}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {LINK_FIELDS.map((cfg) => {
            const isSuggested = suggestedFields.has(cfg.field);
            return (
              <div key={cfg.field} className="space-y-1">
                <Input
                  label={cfg.label}
                  value={links[cfg.field] ?? ''}
                  placeholder={cfg.placeholder}
                  helper={cfg.helper}
                  error={fieldErrors[cfg.field]}
                  icon={
                    cfg.field === 'codechefUrl' ? (
                      <Code2 className="size-4" />
                    ) : (
                      <Globe className="size-4" />
                    )
                  }
                  inputClassName="min-h-[44px]"
                  onFocus={() => onFieldFocus(cfg.field)}
                  onBlur={() => handleFieldBlur(cfg.field, cfg.kind)}
                  onChange={(e) => handleFieldChange(cfg.field, e.target.value)}
                />
                {isSuggested && !fieldErrors[cfg.field] && (
                  <p className="px-1 font-ui text-xs text-ink-brand">
                    Suggested from your connected profile. Confirm or edit if needed.
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-4">
          <Button
            variant="ghost"
            size="md"
            icon={ArrowLeft}
            onClick={onBack}
            className="min-h-[44px]"
          >
            Back
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="md"
              onClick={onSkip}
              disabled={isSaving}
              className="min-h-[44px]"
            >
              Skip for now
            </Button>

            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={isSaving}
              loadingLabel="Saving…"
              icon={ArrowRight}
              iconPosition="end"
              className="min-h-[44px]"
            >
              Save &amp; Continue
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
};
