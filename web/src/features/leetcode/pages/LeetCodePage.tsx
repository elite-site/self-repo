import React, { useEffect, useState } from 'react';
import { Code2, ExternalLink, Search, Trophy, Flame, Award } from 'lucide-react';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { ErrorState } from '@/shared/ui/ErrorState';
import { normalizeSocialLink } from '@/shared/utils/socialLinks';
import { useLeetCodeProfile, useMyLeetCodeProfile } from '../hooks/useLeetCode';
import { LeetCodeSolvedCard } from '../components/LeetCodeSolvedCard';
import { LeetCodeRatingChart } from '../components/LeetCodeRatingChart';
import { LeetCodeHeatmap } from '../components/LeetCodeHeatmap';

const STORAGE_KEY = 'elite_leetcode_username';

export const LeetCodePage: React.FC = () => {
  const [input, setInput] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [manualOverride, setManualOverride] = useState<boolean>(false);
  const myQuery = useMyLeetCodeProfile();
  const lookupQuery = useLeetCodeProfile(username);

  useEffect(() => {
    document.title = 'LeetCode Profile · ELITE Portal';
  }, []);

  useEffect(() => {
    const autoHandle = myQuery.data?.handle;
    if (autoHandle && !manualOverride) {
      setInput(autoHandle);
      setUsername(autoHandle);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
    } else if (!autoHandle && !manualOverride && !username) {
      try {
        const cached = localStorage.getItem(STORAGE_KEY) || '';
        if (cached) {
          setInput(cached);
          setUsername(cached);
        }
      } catch {
        // ignore storage errors
      }
    }
  }, [myQuery.data?.handle, manualOverride, username]);

  const data =
    lookupQuery.data ??
    (myQuery.data?.handle &&
    myQuery.data.handle.toLowerCase() === username.trim().toLowerCase()
      ? myQuery.data.profile
      : undefined);
  const isLoading = (!username && myQuery.isLoading) || (!!username && lookupQuery.isLoading && !data);
  const isFetching = myQuery.isFetching || lookupQuery.isFetching;
  const error = lookupQuery.error ?? (!username ? myQuery.error : null);
  const refetch = () => (username ? lookupQuery.refetch() : myQuery.refetch());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = input.trim();
    if (!raw) return;
    const normalized = normalizeSocialLink('leetcode', raw);
    const match = normalized.ok && normalized.value
      ? normalized.value.match(/leetcode\.com\/u\/([^/?#]+)/i)
      : null;
    const extracted = match?.[1] || raw;
    setManualOverride(true);
    setInput(extracted);
    setUsername(extracted);
    try {
      localStorage.setItem(STORAGE_KEY, extracted);
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-status-bg-pending text-status-pending">
            <Code2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-ink">LeetCode Profile</h1>
            <p className="text-xs text-ink-muted">
              Live stats, contest rating history, and submission heatmap
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex w-full max-w-sm items-center gap-2">
          <div className="relative flex-1">
            <label htmlFor="leetcode-username" className="sr-only">
              LeetCode username
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
            <input
              id="leetcode-username"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter LeetCode username"
              aria-label="LeetCode username"
              className="input min-h-[44px] w-full pl-9 pr-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={!input.trim() || isFetching}
            className="btn btn-primary min-h-[44px] px-4"
          >
            {isFetching ? 'Loading…' : 'Lookup'}
          </button>
        </form>
      </div>

      {!username && myQuery.error && (
        <ErrorState
          title="Unable to load linked LeetCode handle"
          message={(myQuery.error as Error).message || 'Please enter your username manually or try again.'}
          onRetry={() => void myQuery.refetch()}
        />
      )}

      {!username && !myQuery.error && (
        <div className="rounded-2xl border border-dashed border-edge bg-surface p-10 text-center">
          <Code2 className="mx-auto mb-3 h-8 w-8 text-status-pending" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink">Connect a LeetCode handle</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Enter your LeetCode username above to view solved breakdown, contest ratings, and streaks.
          </p>
        </div>
      )}

      {username && isLoading && <SkeletonPage label="Loading LeetCode profile" />}

      {username && error && (
        <ErrorState
          title="Unable to load LeetCode profile"
          message={(error as Error).message || 'Please check the username and try again.'}
          onRetry={() => refetch()}
        />
      )}

      {data && (
        <div className="space-y-5">
          {/* Header card */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-edge bg-surface p-5">
            <div className="flex items-center gap-4">
              {data.avatar && (
                <img
                  src={data.avatar}
                  alt={data.username}
                  className="h-14 w-14 rounded-full border border-edge object-cover"
                />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-ink">{data.realName || data.username}</h2>
                  <a
                    href={`https://leetcode.com/u/${encodeURIComponent(data.username)}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-ink-muted transition-colors hover:text-status-pending"
                    aria-label="Open LeetCode profile"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
                <p className="text-xs text-ink-muted">
                  @{data.username}
                  {data.ranking ? ` · Global Rank #${data.ranking.toLocaleString()}` : ''}
                  {data.cached ? ' · cached' : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 text-sm">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-status-pending" aria-hidden="true" />
                <div>
                  <p className="text-[11px] text-ink-muted">Rating</p>
                  <p className="font-semibold text-ink">{data.contest.rating ?? '—'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-status-changes" aria-hidden="true" />
                <div>
                  <p className="text-[11px] text-ink-muted">Contests</p>
                  <p className="font-semibold text-ink">{data.contest.attended}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-status-approved" aria-hidden="true" />
                <div>
                  <p className="text-[11px] text-ink-muted">Badges</p>
                  <p className="font-semibold text-ink">{data.badges.length}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <LeetCodeSolvedCard solved={data.solved} />
            <LeetCodeRatingChart
              history={data.contest.history}
              currentRating={data.contest.rating}
            />
          </div>

          <LeetCodeHeatmap
            daily={data.heatmap.daily}
            totalSubmissions={data.heatmap.totalSubmissions}
            totalActiveDays={data.heatmap.totalActiveDays}
            currentStreak={data.heatmap.currentStreak}
            longestStreak={data.heatmap.longestStreak}
          />

          {data.recentAccepted.length > 0 && (
            <div className="rounded-2xl border border-edge bg-surface p-5">
              <h3 className="mb-3 text-sm font-semibold text-ink">Recent Accepted</h3>
              <ul className="divide-y divide-edge">
                {data.recentAccepted.map((sub) => (
                  <li key={`${sub.titleSlug}-${sub.timestamp}`} className="flex items-center justify-between py-2 text-sm">
                    <a
                      href={`https://leetcode.com/problems/${encodeURIComponent(sub.titleSlug)}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-ink transition-colors hover:text-status-pending"
                    >
                      {sub.title}
                    </a>
                    <span className="text-xs text-ink-muted">{sub.date}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default LeetCodePage;
