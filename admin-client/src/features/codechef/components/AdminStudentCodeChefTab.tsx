import React from 'react';
import { RefreshCw, ShieldCheck, Unlink, ExternalLink, Award, Trophy, Flame, CalendarDays } from 'lucide-react';
import type { CodeChefDetails } from '../types';
import { CountUpNumber, MorphActionButton } from '@/shared/motion';
import { PersonalActivityHeatmap } from '@/features/analytics/components/PersonalActivityHeatmap';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { safeUrl } from '@/shared/utils/safeUrl';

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
  const confirm = useConfirm();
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

  const avatarSrc = safeUrl(details.profile.avatar || '');
  const difficultyEntries = Object.entries(details.difficulty || {});
  const dailyContributions = details.heatmap?.dailyContributions || [];
  const contests = [...(details.contests || [])].reverse();
  const topics = details.topics || [];
  const badges = details.badges || [];

  return (
    <div className="space-y-6">
      {/* Header and Admin Actions Card */}
      <div className="p-5 bg-surface-sunken rounded-xl border border-edge flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt={details.handle}
              className="w-14 h-14 rounded-full object-cover border border-edge shrink-0"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-brand-soft text-brand-soft-text border border-brand/25 flex items-center justify-center font-bold text-lg shrink-0">
              {details.handle.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-lg text-ink truncate">{details.profile.displayName || details.handle}</h3>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                  details.verified
                    ? 'bg-status-approved/10 text-status-approved border border-status-approved/20'
                    : 'bg-status-pending/10 text-status-pending border border-status-pending/20'
                }`}
              >
                {details.verified ? 'Verified' : 'Unverified'}
              </span>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-surface border border-edge text-ink-secondary">
                {details.status}
              </span>
            </div>
            <div className="text-xs text-ink-muted flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 font-mono">
              <span>@{details.handle}</span>
              <a
                href={`https://www.codechef.com/users/${encodeURIComponent(details.handle)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand hover:underline inline-flex items-center gap-0.5"
              >
                CodeChef <ExternalLink className="w-3 h-3" />
              </a>
              {details.profile.country && <span>{details.profile.country}</span>}
              {details.profile.institution && <span className="font-sans">{details.profile.institution}</span>}
            </div>
            <div className="text-xs text-ink-muted mt-1">
              Last synced: {details.lastSyncedAt ? new Date(details.lastSyncedAt).toLocaleString() : 'Never'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
              void confirm({
                title: 'Unlink CodeChef account?',
                description: "This will disconnect the student's CodeChef account and remove its profile URL.",
                confirmLabel: 'Unlink',
                tone: 'danger',
              }).then((ok) => {
                if (ok) onUnlink(studentId);
              });
            }}
            variant="danger"
            idleLabel="Unlink"
            loadingLabel="Unlinking…"
            icon={<Unlink className="w-3.5 h-3.5" />}
          />
        </div>
      </div>

      {/* Full Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        <div className="p-3.5 bg-surface-sunken rounded-xl border border-edge text-center">
          <span className="text-xs text-ink-muted">Rating</span>
          <div className="text-lg font-mono tabular-nums font-bold text-ink mt-0.5">
            {details.summary.currentRating !== null && details.summary.currentRating !== undefined ? (
              <CountUpNumber value={details.summary.currentRating} />
            ) : (
              'Unrated'
            )}
            {details.summary.stars ? (
              <span className="text-status-pending text-xs ml-1">({details.summary.stars}★)</span>
            ) : null}
          </div>
        </div>
        <div className="p-3.5 bg-surface-sunken rounded-xl border border-edge text-center">
          <span className="text-xs text-ink-muted">Max Rating</span>
          <div className="text-lg font-mono tabular-nums font-bold text-ink mt-0.5">
            {details.summary.maxRating ?? '—'}
          </div>
        </div>
        <div className="p-3.5 bg-surface-sunken rounded-xl border border-edge text-center">
          <span className="text-xs text-ink-muted">Global Rank</span>
          <div className="text-lg font-mono tabular-nums font-bold text-ink mt-0.5">
            {details.summary.globalRanking ? (
              <CountUpNumber value={details.summary.globalRanking} prefix="#" />
            ) : (
              '—'
            )}
          </div>
        </div>
        <div className="p-3.5 bg-surface-sunken rounded-xl border border-edge text-center">
          <span className="text-xs text-ink-muted">Solved</span>
          <div className="text-lg font-mono tabular-nums font-bold text-ink mt-0.5">
            <CountUpNumber value={details.summary.totalSolved} />
          </div>
        </div>
        <div className="p-3.5 bg-surface-sunken rounded-xl border border-edge text-center">
          <span className="text-xs text-ink-muted">Contests</span>
          <div className="text-lg font-mono tabular-nums font-bold text-ink mt-0.5">
            <CountUpNumber value={details.summary.totalContests} />
          </div>
        </div>
        <div className="p-3.5 bg-surface-sunken rounded-xl border border-edge text-center">
          <span className="text-xs text-ink-muted inline-flex items-center gap-1">
            <CalendarDays className="w-3 h-3" /> Active Days
          </span>
          <div className="text-lg font-mono tabular-nums font-bold text-ink mt-0.5">
            <CountUpNumber value={details.summary.totalActiveDays || 0} />
          </div>
        </div>
        <div className="p-3.5 bg-surface-sunken rounded-xl border border-edge text-center">
          <span className="text-xs text-ink-muted inline-flex items-center gap-1">
            <Flame className="w-3 h-3" /> Streak / Best
          </span>
          <div className="text-lg font-mono tabular-nums font-bold text-ink mt-0.5">
            {details.summary.currentStreak || 0} / {details.summary.longestStreak || 0}
          </div>
        </div>
        <div className="p-3.5 bg-surface-sunken rounded-xl border border-edge text-center">
          <span className="text-xs text-ink-muted inline-flex items-center gap-1">
            <Award className="w-3 h-3" /> Badges
          </span>
          <div className="text-lg font-mono tabular-nums font-bold text-ink mt-0.5">
            <CountUpNumber value={details.summary.badgesCount || badges.length} />
          </div>
        </div>
      </div>

      {/* Full 12-month Activity Heatmap */}
      <PersonalActivityHeatmap
        title="CodeChef Submission Heatmap"
        subtitle={`Submissions & activity streak for @${details.handle}`}
        heatmap={{
          totalActions: details.heatmap?.totalSubmissions || 0,
          activeDays: details.summary.totalActiveDays || dailyContributions.filter((d) => d.count > 0).length,
          currentStreak: details.heatmap?.currentStreak ?? details.summary.currentStreak ?? 0,
          longestStreak: details.heatmap?.longestStreak ?? details.summary.longestStreak ?? 0,
          dailyContributions: dailyContributions.map((d) => ({ date: d.date, count: d.count })),
        }}
      />

      {/* Difficulty & Topics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 bg-surface rounded-xl border border-edge space-y-3">
          <h4 className="font-semibold text-sm text-ink">Difficulty Breakdown</h4>
          {difficultyEntries.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {difficultyEntries.map(([level, count]) => (
                <div key={level} className="rounded-lg bg-surface-sunken border border-edge p-3">
                  <div className="text-xs text-ink-muted capitalize">{level}</div>
                  <div className="font-mono text-base font-bold text-ink mt-0.5">{count}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-ink-muted">No difficulty breakdown scraped yet.</p>
          )}
        </div>

        <div className="p-5 bg-surface rounded-xl border border-edge space-y-3">
          <h4 className="font-semibold text-sm text-ink">Topic Analysis</h4>
          {topics.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {topics.map((t) => (
                <span
                  key={t.topic}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface-sunken border border-edge px-3 py-1 text-xs text-ink"
                >
                  <span>{t.topic}</span>
                  <span className="font-mono font-bold text-brand">{t.count}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-ink-muted">No topic analysis scraped yet.</p>
          )}
        </div>
      </div>

      {/* Contest History */}
      <div className="p-5 bg-surface rounded-xl border border-edge space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-status-pending" />
          <h4 className="font-semibold text-sm text-ink">Contest History ({contests.length})</h4>
        </div>
        {contests.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-edge text-ink-secondary">
                  <th className="py-2 pr-4 font-semibold">Contest</th>
                  <th className="py-2 pr-4 font-semibold">Date</th>
                  <th className="py-2 pr-4 text-right font-semibold">Rating</th>
                  <th className="py-2 pr-4 text-right font-semibold">Rank</th>
                  <th className="py-2 text-right font-semibold">Solved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge">
                {contests.map((c, idx) => (
                  <tr key={`${c.name}-${c.timestamp || idx}`}>
                    <td className="py-2.5 pr-4 font-medium text-ink">{c.name}</td>
                    <td className="py-2.5 pr-4 text-ink-muted font-mono">{c.date || '—'}</td>
                    <td className="py-2.5 pr-4 text-right font-mono font-semibold text-ink">{c.rating ?? '—'}</td>
                    <td className="py-2.5 pr-4 text-right font-mono text-ink-secondary">
                      {c.ranking ? `#${c.ranking.toLocaleString()}` : '—'}
                    </td>
                    <td className="py-2.5 text-right font-mono text-ink-secondary">
                      {c.problemsSolved ?? '—'}
                      {c.totalProblems ? ` / ${c.totalProblems}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-ink-muted">No contest history scraped yet.</p>
        )}
      </div>

      {/* Badges */}
      {badges.length > 0 && (
        <div className="p-5 bg-surface rounded-xl border border-edge space-y-3">
          <h4 className="font-semibold text-sm text-ink">Badges ({badges.length})</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {badges.map((b, idx) => {
              const iconUrl = safeUrl(b.icon || '');
              return (
                <div key={`${b.title || 'badge'}-${idx}`} className="flex items-start gap-3 rounded-lg bg-surface-sunken border border-edge p-3">
                  {iconUrl ? (
                    <img src={iconUrl} alt={b.title || 'Badge'} className="w-8 h-8 object-contain shrink-0" loading="lazy" />
                  ) : (
                    <Award className="w-6 h-6 text-status-pending shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink truncate">{b.title || 'CodeChef Badge'}</div>
                    {b.description && <p className="text-xs text-ink-muted mt-0.5 line-clamp-2">{b.description}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
