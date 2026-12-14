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
import type { OnboardingData, OnboardingLinks } from '../../types';
import { onboardingSfx } from '../../utils/soundEffects';

export interface ActConnectProfilesProps {
  integrations: OnboardingData['integrations'];
  links: OnboardingLinks;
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
    label: 'CodeChef Handle or URL',
    placeholder: 'e.g. aarav_cc or https://www.codechef.com/users/aarav_cc',
    helper: 'Validating your handle syncs your CodeChef star rating onto your card.',
  },
  {
    field: 'linkedinUrl',
    kind: 'linkedin',
    label: 'LinkedIn Profile',
    placeholder: 'e.g. linkedin.com/in/your-handle',
    helper: 'Paste your full URL or just your LinkedIn handle.',
  },
  {
    field: 'leetcodeUrl',
    kind: 'leetcode',
    label: 'LeetCode Handle or URL',
    placeholder: 'e.g. your-leetcode-handle',
    helper: 'Helps recruiters spot your problem-solving track record.',
  },
  {
    field: 'portfolioUrl',
    kind: 'portfolio',
    label: 'Personal Website / Portfolio',
    placeholder: 'e.g. https://yourname.dev',
    helper: 'Optional personal site, blog, or deployed project showcase.',
  },
];

export const ActConnectProfiles: React.FC<ActConnectProfilesProps> = ({
  integrations,
  links,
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

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div>
        <h2 className="font-heading text-headline-sm font-bold text-ink">
          Connect GitHub &amp; your coding handles
        </h2>
        <p className="mt-1 font-body text-sm text-ink-secondary">
          Zero blank canvas—connect GitHub once to auto-map verified skills and repositories onto your Live Card.
        </p>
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

      {/* Coding & Social Links Form */}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {LINK_FIELDS.map((cfg) => (
            <Input
              key={cfg.field}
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
          ))}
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
