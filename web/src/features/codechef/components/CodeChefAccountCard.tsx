import React from 'react';
import { RefreshCw, ShieldCheck, Unlink, ExternalLink } from 'lucide-react';
import { Badge } from '@/shared/ui/Badge';
import { BentoCard, KineticHeading, MorphActionButton, type MorphButtonStatus } from '@/shared/motion';
import type { CodeChefStatus } from '../types';

interface CodeChefAccountCardProps {
  status: CodeChefStatus;
  cooldownText: string | null;
  canSync: boolean;
  syncing: boolean;
  syncStatus?: MorphButtonStatus;
  onSync: () => void;
  onTogglePublic: (val: boolean) => void;
  onDisconnect: () => void;
  disconnecting: boolean;
}

export const CodeChefAccountCard: React.FC<CodeChefAccountCardProps> = ({
  status,
  cooldownText,
  canSync,
  syncing,
  syncStatus,
  onSync,
  onTogglePublic,
  onDisconnect,
  disconnecting,
}) => {
  const getStatusBadge = () => {
    if (status.status === 'ERROR') {
      return <Badge variant="danger" label="Sync Error" />;
    }
    if (status.status === 'STALE') {
      return <Badge variant="neutral" label="Stale" />;
    }
    return <Badge variant="success" label="Connected" />;
  };

  const resolvedSyncStatus: MorphButtonStatus = syncStatus ?? (syncing ? 'loading' : 'idle');

  return (
    <BentoCard spotlight className="h-full p-6 sm:p-8 text-ink">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            {status.avatarUrl ? (
              <img
                src={status.avatarUrl}
                alt={status.handle || 'Avatar'}
                className="h-16 w-16 rounded-full border-2 border-edge bg-surface-sunken object-cover" loading="lazy" decoding="async"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft font-heading text-xl font-bold text-ink-brand">
                {status.handle?.charAt(0).toUpperCase()}
              </div>
            )}
            {status.verified && (
              <span
                className="absolute -bottom-1 -right-1 rounded-full bg-status-approved p-0.5 text-on-primary shadow-xs"
                title="Verified Account"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <KineticHeading
                as="h1"
                indexLabel="06"
                kicker="Competitive Programming"
                className="text-headline-md font-bold text-ink"
              >
                {status.displayName || status.handle}
              </KineticHeading>
              {getStatusBadge()}
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-sm text-ink-muted">
              <span>@{status.handle}</span>
              {status.institution && <span className="font-sans">• {status.institution}</span>}
              <a
                href={`https://www.codechef.com/users/${encodeURIComponent(status.handle || '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-1 inline-flex min-h-[44px] items-center gap-1 font-ui text-label-sm font-semibold text-ink-brand hover:underline"
              >
                CodeChef <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
            {status.lastSyncedAt && (
              <p className="font-mono text-xs text-ink-muted">
                Last synced: {new Date(status.lastSyncedAt).toLocaleString()}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <MorphActionButton
            variant="secondary"
            status={resolvedSyncStatus}
            label={cooldownText || 'Sync Now'}
            loadingLabel="Syncing…"
            successLabel="Synced"
            icon={<RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />}
            onClick={onSync}
            disabled={!canSync || syncing}
            title={cooldownText || 'Sync CodeChef Data'}
          />
          <button
            type="button"
            onClick={onDisconnect}
            disabled={disconnecting}
            title="Unlink account"
            aria-label="Unlink CodeChef account"
            className="btn btn-ghost inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-status-rejected hover:bg-status-bg-rejected"
          >
            <Unlink className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-edge pt-4 text-sm">
        <span className="text-ink-secondary">Show CodeChef stats on my public profile</span>
        <label className="relative inline-flex min-h-[44px] cursor-pointer items-center">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={status.showPublic}
            onChange={(e) => onTogglePublic(e.target.checked)}
            aria-label="Show CodeChef stats on my public profile"
          />
          <div className="peer relative h-6 w-11 rounded-full bg-edge transition-colors after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:bg-surface after:transition-transform after:content-[''] peer-checked:bg-brand peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-ring" />
        </label>
      </div>
    </BentoCard>
  );
};
