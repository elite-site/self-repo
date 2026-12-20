import React from 'react';
import { RefreshCw, ShieldCheck, Unlink, ExternalLink } from 'lucide-react';
import type { CodeChefDetails } from '../types';
import { CountUpNumber, MorphActionButton } from '@/shared/motion';

interface AdminStudentCodeChefTabProps {
  studentId: string;
  details?: CodeChefDetails | null;
  loading: boolean;
  onResync: (id: string) => void;
  resyncing: boolean;
  onVerify: (id: string) => void;
  verifying: boolean;
  onUnlink: (id: string) => void;
  unlinking: boolean;
}

export const AdminStudentCodeChefTab: React.FC<AdminStudentCodeChefTabProps> = ({
  studentId,
  details,
  loading,
  onResync,
  resyncing,
  onVerify,
  verifying,
  onUnlink,
  unlinking,
}) => {
  if (loading) {
    return <div className="p-8 text-center text-sm text-ink-muted animate-pulse">Loading CodeChef details...</div>;
  }

  if (!details || !details.handle) {
    return (
      <div className="p-8 text-center text-sm text-ink-muted bg-surface rounded-xl border border-edge">
        This student has not connected a CodeChef account yet.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header and Admin Actions Card */}
      <div className="p-5 bg-surface-sunken rounded-xl border border-edge flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {details.profile.avatar ? (
            <img src={details.profile.avatar} alt={details.handle} className="w-12 h-12 rounded-full object-cover border border-edge" loading="lazy" decoding="async" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-brand-soft text-brand-soft-text border border-brand/25 flex items-center justify-center font-bold">
              {details.handle.charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-base text-ink">{details.profile.displayName || details.handle}</h3>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                  details.verified
                    ? 'bg-status-approved/10 text-status-approved border border-status-approved/20'
                    : 'bg-status-pending/10 text-status-pending border border-status-pending/20'
                }`}
              >
                {details.verified ? 'Verified' : 'Unverified'}
              </span>
            </div>
            <div className="text-xs text-ink-muted flex items-center gap-2 mt-0.5 font-mono">
              <span>@{details.handle}</span>
              <a
                href={`https://www.codechef.com/users/${encodeURIComponent(details.handle)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand hover:underline flex items-center gap-0.5"
              >
                CodeChef <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!details.verified && (
            <MorphActionButton
              status={verifying ? 'loading' : 'idle'}
              onClick={() => onVerify(studentId)}
              variant="primary"
              idleLabel="Mark Verified"
              loadingLabel="Verifying…"
              icon={<ShieldCheck className="w-3.5 h-3.5" />}
            />
          )}

          <MorphActionButton
            status={resyncing ? 'loading' : 'idle'}
            onClick={() => onResync(studentId)}
            variant="secondary"
            idleLabel="Force Re-sync"
            loadingLabel="Syncing…"
            icon={<RefreshCw className="w-3.5 h-3.5" />}
          />

          <MorphActionButton
            status={unlinking ? 'loading' : 'idle'}
            onClick={() => {
              if (window.confirm("Are you sure you want to unlink this student's CodeChef account?")) {
                onUnlink(studentId);
              }
            }}
            variant="danger"
            idleLabel="Unlink"
            loadingLabel="Unlinking…"
            icon={<Unlink className="w-3.5 h-3.5" />}
          />
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 bg-surface-sunken rounded-xl border border-edge text-center">
          <span className="text-xs text-ink-muted">Rating</span>
          <div className="text-xl font-mono tabular-nums font-bold text-ink mt-0.5">
            {details.summary.currentRating !== null && details.summary.currentRating !== undefined ? (
              <CountUpNumber value={details.summary.currentRating} />
            ) : (
              'Unrated'
            )}
            {details.summary.stars && (
              <span className="text-status-pending text-xs ml-1">({details.summary.stars}★)</span>
            )}
          </div>
        </div>
        <div className="p-3.5 bg-surface-sunken rounded-xl border border-edge text-center">
          <span className="text-xs text-ink-muted">Global Rank</span>
          <div className="text-xl font-mono tabular-nums font-bold text-ink mt-0.5">
            {details.summary.globalRanking ? (
              <CountUpNumber value={details.summary.globalRanking} prefix="#" />
            ) : (
              '—'
            )}
          </div>
        </div>
        <div className="p-3.5 bg-surface-sunken rounded-xl border border-edge text-center">
          <span className="text-xs text-ink-muted">Solved</span>
          <div className="text-xl font-mono tabular-nums font-bold text-ink mt-0.5">
            <CountUpNumber value={details.summary.totalSolved} />
          </div>
        </div>
        <div className="p-3.5 bg-surface-sunken rounded-xl border border-edge text-center">
          <span className="text-xs text-ink-muted">Contests</span>
          <div className="text-xl font-mono tabular-nums font-bold text-ink mt-0.5">
            <CountUpNumber value={details.summary.totalContests} />
          </div>
        </div>
      </div>
    </div>
  );
};
