import React, { useState } from 'react';
import {
  CheckCircle2,
  Code2,
  ExternalLink,
  Github,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiClient } from '@/shared/api/client';
import { safeUrl } from '@/shared/utils/safeUrl';

export interface CodingProfilesTabProps {
  student: any;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

function fmtDate(val?: string | Date | null): string {
  if (!val) return 'Never';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? 'Never' : d.toLocaleString();
}

export const CodingProfilesTab: React.FC<CodingProfilesTabProps> = ({
  student,
  onRefresh,
  onNotify,
}) => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const gh = student?.githubAccount || null;
  const ghRepos: any[] = Array.isArray(student?.githubRepos) ? student.githubRepos : [];
  const ghSkills: any[] = Array.isArray(student?.githubSkills) ? student.githubSkills : [];
  const cc = student?.codechefAccount || null;
  const ccLogs: any[] = Array.isArray(cc?.syncLogs) ? cc.syncLogs : [];
  const lc = student?.leetcodeAccount || null;
  const profile = student?.profile || {};

  const runAction = async (key: string, fn: () => Promise<void>, successMsg: string) => {
    setBusyKey(key);
    try {
      await fn();
      onNotify(successMsg);
      await onRefresh();
    } catch (err: any) {
      onNotify(err?.response?.data?.message || err?.message || 'Action failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const ghUrl = safeUrl(profile.githubUrl || (gh?.login ? `https://github.com/${gh.login}` : ''));
  const ccUrl = safeUrl(profile.codechefUrl || (cc?.handle ? `https://www.codechef.com/users/${cc.handle}` : ''));
  const lcUrl = safeUrl(profile.leetcodeUrl || (lc?.handle ? `https://leetcode.com/u/${lc.handle}/` : ''));

  return (
    <div className="space-y-5 text-left">
      {/* GitHub */}
      <section className="rounded-2xl border border-edge bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Github className="h-5 w-5 text-ink" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-ink">GitHub</h3>
              <p className="text-xs text-ink-muted">
                {gh ? `@${gh.login} · Status: ${gh.syncStatus}` : 'Not connected via OAuth'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ghUrl && (
              <a
                href={ghUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-edge px-3 text-xs font-medium text-ink-secondary hover:bg-surface-sunken"
              >
                Open <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            {gh && (
              <button
                type="button"
                disabled={busyKey === 'gh-sync'}
                onClick={() =>
                  void runAction(
                    'gh-sync',
                    async () => {
                      await apiClient.post(`/admin/api/portal/github/resync/${encodeURIComponent(student.id)}`);
                    },
                    'GitHub resync queued.',
                  )
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-semibold text-on-primary disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busyKey === 'gh-sync' ? 'animate-spin' : ''}`} aria-hidden="true" />
                Resync
              </button>
            )}
          </div>
        </div>

        {gh ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-xl bg-surface-sunken p-3">
              <div className="text-ink-muted">Repositories</div>
              <div className="mt-1 font-mono text-base font-bold text-ink">{ghRepos.length}</div>
            </div>
            <div className="rounded-xl bg-surface-sunken p-3">
              <div className="text-ink-muted">Showcased</div>
              <div className="mt-1 font-mono text-base font-bold text-ink">
                {ghRepos.filter((r) => r.isShowcased).length}
              </div>
            </div>
            <div className="rounded-xl bg-surface-sunken p-3">
              <div className="text-ink-muted">Detected Skills</div>
              <div className="mt-1 font-mono text-base font-bold text-ink">{ghSkills.length}</div>
            </div>
            <div className="rounded-xl bg-surface-sunken p-3">
              <div className="text-ink-muted">Last Synced</div>
              <div className="mt-1 font-medium text-ink">{fmtDate(gh.lastSyncedAt)}</div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-ink-muted">
            {ghUrl ? 'Profile link is saved, but student has not connected GitHub OAuth yet.' : 'No GitHub account or URL linked.'}
          </p>
        )}
        {gh?.syncError && (
          <p className="rounded-lg border border-status-rejected/30 bg-status-bg-rejected px-3 py-2 text-xs text-status-rejected">
            Last sync error: {gh.syncError}
          </p>
        )}
      </section>

      {/* CodeChef */}
      <section className="rounded-2xl border border-edge bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Terminal className="h-5 w-5 text-brand" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-ink">CodeChef</h3>
              <p className="text-xs text-ink-muted">
                {cc
                  ? `@${cc.handle} · ${cc.verified ? 'Verified' : 'Unverified'} · ${cc.status}`
                  : 'Not connected'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ccUrl && (
              <a
                href={ccUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-edge px-3 text-xs font-medium text-ink-secondary hover:bg-surface-sunken"
              >
                Open <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            {cc && (
              <>
                <button
                  type="button"
                  disabled={busyKey === 'cc-sync'}
                  onClick={() =>
                    void runAction(
                      'cc-sync',
                      async () => {
                        await apiClient.post(`/admin/api/codechef/students/${encodeURIComponent(student.id)}/resync`);
                      },
                      'CodeChef resync triggered.',
                    )
                  }
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-semibold text-on-primary disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${busyKey === 'cc-sync' ? 'animate-spin' : ''}`} aria-hidden="true" />
                  Resync
                </button>
                {!cc.verified && (
                  <button
                    type="button"
                    disabled={busyKey === 'cc-verify'}
                    onClick={() =>
                      void runAction(
                        'cc-verify',
                        async () => {
                          await apiClient.post(`/admin/api/codechef/students/${encodeURIComponent(student.id)}/verify`);
                        },
                        'CodeChef account verified.',
                      )
                    }
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-status-approved/40 bg-status-bg-approved px-3 text-xs font-semibold text-status-approved disabled:opacity-60 cursor-pointer"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Verify
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyKey === 'cc-unlink'}
                  onClick={() =>
                    void runAction(
                      'cc-unlink',
                      async () => {
                        await apiClient.delete(`/admin/api/codechef/students/${encodeURIComponent(student.id)}`);
                      },
                      'CodeChef account unlinked.',
                    )
                  }
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-status-rejected/40 px-3 text-xs font-semibold text-status-rejected hover:bg-status-bg-rejected disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Unlink
                </button>
              </>
            )}
          </div>
        </div>

        {cc ? (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 text-xs">
              <div className="rounded-xl bg-surface-sunken p-3">
                <div className="text-ink-muted">Rating</div>
                <div className="mt-1 font-mono text-base font-bold text-ink">{cc.currentRating ?? '—'}</div>
              </div>
              <div className="rounded-xl bg-surface-sunken p-3">
                <div className="text-ink-muted">Max Rating</div>
                <div className="mt-1 font-mono text-base font-bold text-ink">{cc.maxRating ?? '—'}</div>
              </div>
              <div className="rounded-xl bg-surface-sunken p-3">
                <div className="text-ink-muted">Stars</div>
                <div className="mt-1 font-mono text-base font-bold text-ink">{cc.stars ?? '—'}</div>
              </div>
              <div className="rounded-xl bg-surface-sunken p-3">
                <div className="text-ink-muted">Total Solved</div>
                <div className="mt-1 font-mono text-base font-bold text-ink">{cc.totalSolved ?? '—'}</div>
              </div>
              <div className="rounded-xl bg-surface-sunken p-3">
                <div className="text-ink-muted">Contests</div>
                <div className="mt-1 font-mono text-base font-bold text-ink">{cc.totalContests ?? '—'}</div>
              </div>
              <div className="rounded-xl bg-surface-sunken p-3">
                <div className="text-ink-muted">Best Streak</div>
                <div className="mt-1 font-mono text-base font-bold text-ink">{cc.longestStreak ?? '—'}</div>
              </div>
            </div>
            <div className="text-xs text-ink-muted flex flex-wrap gap-x-4 gap-y-1">
              <span>Global Rank: <strong className="text-ink">{cc.globalRank ?? '—'}</strong></span>
              <span>Active Days: <strong className="text-ink">{cc.totalActiveDays ?? '—'}</strong></span>
              <span>Badges: <strong className="text-ink">{cc.badgesCount ?? '—'}</strong></span>
              <span>Last Synced: <strong className="text-ink">{fmtDate(cc.lastSyncedAt)}</strong></span>
            </div>
            {cc.lastError && (
              <p className="rounded-lg border border-status-rejected/30 bg-status-bg-rejected px-3 py-2 text-xs text-status-rejected">
                Last sync error: {cc.lastError}
              </p>
            )}
            {isSuperAdmin && ccLogs.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className="text-xs font-semibold text-ink-secondary">Recent Sync Logs</div>
                <div className="divide-y divide-edge rounded-xl border border-edge bg-surface-sunken/40 text-xs">
                  {ccLogs.map((log: any) => (
                    <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <span className="font-mono text-ink">{log.trigger} · {log.status}</span>
                      <span className="text-ink-muted">{fmtDate(log.startedAt)} ({log.durationMs}ms)</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="text-xs text-ink-muted">No CodeChef account linked.</p>
        )}
      </section>

      {/* LeetCode */}
      <section className="rounded-2xl border border-edge bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Code2 className="h-5 w-5 text-status-pending" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-ink">LeetCode</h3>
              <p className="text-xs text-ink-muted">
                {lc ? `@${lc.handle}` : 'Not linked'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {lcUrl && (
              <a
                href={lcUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-edge px-3 text-xs font-medium text-ink-secondary hover:bg-surface-sunken"
              >
                Open <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            {(lc || lcUrl) && (
              <button
                type="button"
                disabled={busyKey === 'lc-sync'}
                onClick={() =>
                  void runAction(
                    'lc-sync',
                    async () => {
                      await apiClient.post(`/admin/api/leetcode/students/${encodeURIComponent(student.id)}/resync`);
                    },
                    'LeetCode profile resynced.',
                  )
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-semibold text-on-primary disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busyKey === 'lc-sync' ? 'animate-spin' : ''}`} aria-hidden="true" />
                Resync
              </button>
            )}
          </div>
        </div>

        {lc ? (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 text-xs">
              <div className="rounded-xl bg-surface-sunken p-3">
                <div className="text-ink-muted">Total Solved</div>
                <div className="mt-1 font-mono text-base font-bold text-ink">{lc.totalSolved}</div>
              </div>
              <div className="rounded-xl bg-surface-sunken p-3">
                <div className="text-ink-muted">Easy / Med / Hard</div>
                <div className="mt-1 font-mono text-sm font-bold text-ink">
                  {lc.easySolved} / {lc.mediumSolved} / {lc.hardSolved}
                </div>
              </div>
              <div className="rounded-xl bg-surface-sunken p-3">
                <div className="text-ink-muted">Contest Rating</div>
                <div className="mt-1 font-mono text-base font-bold text-ink">{lc.contestRating ?? '—'}</div>
              </div>
              <div className="rounded-xl bg-surface-sunken p-3">
                <div className="text-ink-muted">Contests</div>
                <div className="mt-1 font-mono text-base font-bold text-ink">{lc.contestsAttended}</div>
              </div>
              <div className="rounded-xl bg-surface-sunken p-3">
                <div className="text-ink-muted">Current Streak</div>
                <div className="mt-1 font-mono text-base font-bold text-ink">{lc.currentStreak}</div>
              </div>
              <div className="rounded-xl bg-surface-sunken p-3">
                <div className="text-ink-muted">Best Streak</div>
                <div className="mt-1 font-mono text-base font-bold text-ink">{lc.longestStreak}</div>
              </div>
            </div>
            <div className="text-xs text-ink-muted flex flex-wrap gap-x-4 gap-y-1">
              <span>Global Rank: <strong className="text-ink">{lc.globalRanking ?? '—'}</strong></span>
              <span>Submissions: <strong className="text-ink">{lc.totalSubmissions}</strong></span>
              <span>Active Days: <strong className="text-ink">{lc.totalActiveDays}</strong></span>
              <span>Badges: <strong className="text-ink">{lc.badgesCount}</strong></span>
              <span>Last Synced: <strong className="text-ink">{fmtDate(lc.lastSyncedAt)}</strong></span>
            </div>
            {lc.lastError && (
              <p className="rounded-lg border border-status-rejected/30 bg-status-bg-rejected px-3 py-2 text-xs text-status-rejected">
                Last sync error: {lc.lastError}
              </p>
            )}
          </>
        ) : (
          <p className="text-xs text-ink-muted">
            {lcUrl ? 'Profile URL is saved. Click Resync to scrape stats.' : 'No LeetCode account linked.'}
          </p>
        )}
        {cc?.verified && (
          <span className="sr-only">
            <CheckCircle2 />
          </span>
        )}
      </section>
    </div>
  );
};

export default CodingProfilesTab;
