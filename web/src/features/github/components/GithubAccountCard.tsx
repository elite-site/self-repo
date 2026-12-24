import React from 'react';
import {
  Github,
  RefreshCw,
  ExternalLink,
  Unlink,
  Star,
  Loader2,
} from 'lucide-react';
import { BentoCard, CountUpNumber, KineticHeading, MorphActionButton, type MorphButtonStatus } from '@/shared/motion';
import { GithubInstructions } from './GithubInstructions';
import { GithubAccountInfo, GithubSkillItem } from '../types';

interface GithubAccountCardProps {
  account?: GithubAccountInfo | null;
  skills?: GithubSkillItem[];
  syncing: boolean;
  isSyncActive: boolean;
  isCooldown: boolean;
  cooldownText: string;
  disconnecting: boolean;
  syncStatus?: MorphButtonStatus;
  onSync: () => void;
  onDisconnect: () => void;
}

function formatRelativeTime(dateStr?: string | null): string {
  if (!dateStr) return 'Never';
  const time = new Date(dateStr).getTime();
  if (Number.isNaN(time)) return 'Never';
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

export const GithubAccountCard: React.FC<GithubAccountCardProps> = ({
  account,
  syncing,
  isSyncActive,
  isCooldown,
  cooldownText,
  disconnecting,
  syncStatus,
  onSync,
  onDisconnect,
}) => {
  const resolvedStatus: MorphButtonStatus =
    syncStatus ?? (isSyncActive || syncing ? 'loading' : 'idle');

  return (
    <BentoCard spotlight className="h-full p-6 sm:p-8">
      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-4 sm:items-center">
          {account?.avatarUrl ? (
            <img
              src={account.avatarUrl}
              alt={account.login}
              className="size-16 shrink-0 rounded-full border-2 border-edge bg-surface-sunken object-cover sm:size-20" loading="lazy" decoding="async"
            />
          ) : (
            <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-brand-soft text-2xl font-bold text-brand-soft-text sm:size-20">
              <Github size={32} aria-hidden="true" />
            </div>
          )}

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <KineticHeading
                as="h1"
                indexLabel="05"
                kicker="Code Proof"
                className="font-heading text-headline-md font-bold text-ink"
              >
                @{account?.login}
              </KineticHeading>
              <a
                href={`https://github.com/${encodeURIComponent(account?.login || '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-1 text-ink-muted transition-colors hover:text-ink"
                title="Open GitHub profile"
                aria-label="Open GitHub profile"
              >
                <ExternalLink size={16} aria-hidden="true" />
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-body-sm text-ink-secondary">
              <span>
                <CountUpNumber value={account?.publicReposCount ?? 0} /> public repos
              </span>
              <span aria-hidden="true">•</span>
              <span className="flex items-center gap-1">
                <Star size={13} className="fill-award-gold text-award-gold" aria-hidden="true" />
                <CountUpNumber value={account?.totalStarsCount ?? 0} /> stars
              </span>
              <span aria-hidden="true">•</span>
              <span>Last synced {formatRelativeTime(account?.lastSyncedAt)}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <GithubInstructions />

          <MorphActionButton
            variant="secondary"
            status={resolvedStatus}
            label={isCooldown && cooldownText ? cooldownText : 'Sync Now'}
            loadingLabel="Syncing…"
            successLabel="Synced"
            icon={<RefreshCw size={16} className={isSyncActive || syncing ? 'animate-spin' : ''} aria-hidden="true" />}
            disabled={syncing || isSyncActive || isCooldown}
            title={cooldownText || undefined}
            onClick={onSync}
          />

          <button
            type="button"
            onClick={onDisconnect}
            disabled={disconnecting}
            className="btn btn-ghost inline-flex min-h-[44px] items-center gap-1.5 text-status-rejected hover:bg-status-bg-rejected"
          >
            {disconnecting ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Unlink size={16} aria-hidden="true" />}
            <span>Disconnect</span>
          </button>
        </div>
      </div>
    </BentoCard>
  );
};
