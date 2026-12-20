import React, { useEffect, useState } from 'react';
import { Code2, ExternalLink, Search, Trophy, Flame, Award } from 'lucide-react';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { ErrorState } from '@/shared/ui/ErrorState';
import { useLeetCodeProfile, useMyLeetCodeProfile } from '../hooks/useLeetCode';
import { LeetCodeSolvedCard } from '../components/LeetCodeSolvedCard';
import { LeetCodeRatingChart } from '../components/LeetCodeRatingChart';
import { LeetCodeHeatmap } from '../components/LeetCodeHeatmap';

const STORAGE_KEY = 'elite_leetcode_username';

export const LeetCodePage: React.FC = () => {
  const [input, setInput] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [username, setUsername] = useState<string>(input);
  const myQuery = useMyLeetCodeProfile();
  const lookupQuery = useLeetCodeProfile(username);

  useEffect(() => {
    const autoHandle = myQuery.data?.handle;
    if (autoHandle && !username) {
      setInput(autoHandle);
      setUsername(autoHandle);
    }
  }, [myQuery.data?.handle, username]);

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
    const trimmed = input.trim();
    if (!trimmed) return;
    setUsername(trimmed);
    try {
      localStorage.setItem(STORAGE_KEY, trimmed);
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Code2 className="h-5 w-5" />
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
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter LeetCode username"
              className="w-full rounded-xl border border-edge bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-amber-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!input.trim() || isFetching}
            className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-amber-600 disabled:opacity-50"
          >
            {isFetching ? 'Loading…' : 'Lookup'}
          </button>
        </form>
      </div>

      {!username && (
        <div className="rounded-2xl border border-dashed border-edge bg-surface p-10 text-center">
          <Code2 className="mx-auto mb-3 h-8 w-8 text-amber-500" />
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
                    className="text-ink-muted hover:text-amber-500"
                    aria-label="Open LeetCode profile"
                  >
                    <ExternalLink className="h-4 w-4" />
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
                <Trophy className="h-4 w-4 text-amber-500" />
                <div>
                  <p className="text-[11px] text-ink-muted">Rating</p>
                  <p className="font-semibold text-ink">{data.contest.rating ?? '—'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-orange-500" />
                <div>
                  <p className="text-[11px] text-ink-muted">Contests</p>
                  <p className="font-semibold text-ink">{data.contest.attended}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-emerald-500" />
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
                      className="text-ink hover:text-amber-500"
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
