import React from 'react';
import { Cloud, Eye, HardDrive, Trash2 } from 'lucide-react';
import { StorageStatsResponse } from '../types';
import { BentoCard, CountUpNumber, MorphActionButton } from '@/shared/motion';

interface DriveConnectorCardProps {
  drive: StorageStatsResponse['drive'];
  system: StorageStatsResponse['system'];
  syncingPermissions: boolean;
  clearingCache: boolean;
  onSyncPermissions: () => void;
  onClearCache: () => void;
}

const formatUptime = (seconds?: number) => {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return '—';
  const d = Math.floor(seconds / (3600 * 24));
  const h = Math.floor((seconds % (3600 * 24)) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${seconds % 60}s`;
};

const formatQuotaBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 GB';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1024) {
    return `${(gb / 1024).toFixed(2)} TB`;
  }
  if (gb >= 1) {
    return `${gb.toFixed(2)} GB`;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
};

export const DriveConnectorCard: React.FC<DriveConnectorCardProps> = ({
  drive,
  system,
  syncingPermissions,
  clearingCache,
  onSyncPermissions,
  onClearCache,
}) => {
  const uptimeSeconds = system.uptimeSeconds ?? system.uptimeSec;
  const quota = drive.quota && drive.quota.limitBytes > 0 ? drive.quota : null;
  const quotaRatio = quota ? Math.min(1, Math.max(0, quota.usageBytes / quota.limitBytes)) : 0;
  const quotaPercent = Math.round(quotaRatio * 100);
  const quotaScale = quota && quota.usageBytes > 0 ? Math.max(0.02, quotaRatio) : 0;
  const availableBytes = quota
    ? quota.availableBytes ?? Math.max(0, quota.limitBytes - quota.usageBytes)
    : 0;

  return (
    <BentoCard spotlight={false} hoverLift={false} className="p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-edge">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-status-bg-approved text-status-approved flex items-center justify-center shrink-0">
            <Cloud className="w-7 h-7" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-ui text-headline-sm font-bold text-ink">
                Google Drive API Connector
              </h2>
              <span className="badge badge-approved border border-edge">
                <span className="w-2 h-2 rounded-full bg-status-approved" aria-hidden="true" />
                {drive.status}
              </span>
            </div>
            <p className="text-xs text-ink-muted mt-1">
              Connected via {drive.mode} • Account: <code className="font-mono text-ink font-semibold">{drive.account}</code>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MorphActionButton
            status={syncingPermissions ? 'loading' : 'idle'}
            idleLabel="Sync Viewer Access"
            loadingLabel="Syncing…"
            variant="secondary"
            icon={<Eye className="w-3.5 h-3.5" aria-hidden="true" />}
            onClick={onSyncPermissions}
            title="Grant reader/viewer permissions across all files and folders on Drive"
            className="text-status-approved bg-status-bg-approved"
          />
          <MorphActionButton
            status={clearingCache ? 'loading' : 'idle'}
            idleLabel="Purge Folder Cache"
            loadingLabel="Purging…"
            variant="secondary"
            icon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
            onClick={onClearCache}
            className="text-status-rejected bg-status-bg-rejected"
          />
        </div>
      </div>

      {/* Drive Info Sub-Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6">
        <div className="p-4 rounded-lg bg-surface-sunken border border-edge/60">
          <span className="text-xs font-semibold text-ink-muted block mb-1">
            Root Directory Anchor
          </span>
          <span className="text-sm font-mono font-bold text-ink truncate block">
            {drive.rootFolder}
          </span>
          <span className="text-xs text-ink-muted mt-1 block">
            Departmental workspace base folder
          </span>
        </div>

        <div className="p-4 rounded-lg bg-surface-sunken border border-edge/60">
          <span className="text-xs font-semibold text-ink-muted block mb-1">
            Folder Cache Depth
          </span>
          <div className="flex items-baseline gap-2">
            <CountUpNumber
              value={drive.cacheEntriesCount}
              className="text-2xl font-semibold text-ink"
            />
            <span className="text-xs text-ink-muted">cached nodes</span>
          </div>
          <span className="text-xs text-ink-muted mt-1 block">
            Reduces Drive API rate limits by ~94%
          </span>
        </div>

        <div className="p-4 rounded-lg bg-surface-sunken border border-edge/60">
          <span className="text-xs font-semibold text-ink-muted block mb-1">
            Backend Uptime
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono tabular-nums font-semibold text-ink">
              {formatUptime(uptimeSeconds)}
            </span>
          </div>
          <span className="text-xs font-mono tabular-nums text-ink-muted mt-1 block">
            Node.js memory RSS: {typeof system?.memoryUsedMb === 'number' && Number.isFinite(system.memoryUsedMb) ? `${system.memoryUsedMb} MB` : '—'}
          </span>
        </div>
      </div>

      {/* Google Drive Account Quota (shown when live Drive quota is available) */}
      {quota && (
        <div className="mt-4 p-4 rounded-lg bg-surface-sunken border border-edge/60 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
              Google Drive Account Quota
            </span>
            <span className="font-mono tabular-nums text-ink-secondary">
              <strong className="text-ink">{formatQuotaBytes(quota.usageBytes)}</strong> /{' '}
              {formatQuotaBytes(quota.limitBytes)} ({quotaPercent}%)
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={quotaPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Google Drive storage quota usage"
            className="w-full bg-surface h-2 rounded-full overflow-hidden border border-edge"
          >
            <div
              className={`h-full w-full rounded-full origin-left progress-bar-fill ${
                quotaPercent > 90
                  ? 'bg-status-rejected'
                  : quotaPercent > 80
                    ? 'bg-status-pending'
                    : 'bg-brand'
              }`}
              style={{ transform: `scaleX(${quotaScale})` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-ink-muted">
            <span>Drive files: {formatQuotaBytes(quota.usageInDriveBytes)}</span>
            <span>Available: {formatQuotaBytes(availableBytes)}</span>
          </div>
        </div>
      )}
    </BentoCard>
  );
};
