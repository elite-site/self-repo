import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Code2, Download, ExternalLink, Flame, RefreshCw, Search, Trophy, Users, X } from 'lucide-react';
import { apiClient } from '@/shared/api/client';
import { PersonalActivityHeatmap } from '@/features/analytics/components/PersonalActivityHeatmap';

interface LeetCodeLeaderboardRow {
  studentId: string;
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  totalSolved: number;
  contestRating: number | null;
  contestsAttended: number;
  totalActiveDays: number;
  currentStreak: number;
  longestStreak: number;
  lastSyncedAt: string | null;
  student: {
    rollNo: string;
    name: string;
    branch: string | null;
    year: number | null;
  };
}

interface StudentLeetCodeDetailResponse {
  connected: boolean;
  handle: string | null;
  profile: {
    username: string;
    realName: string | null;
    avatar: string | null;
    solved: { easy: number; medium: number; hard: number; total: number; totalQuestions: number };
    contest: { attended: number; rating: number | null; globalRanking: number | null; topPercentage: number | null };
    heatmap: {
      totalSubmissions: number;
      totalActiveDays: number;
      currentStreak: number;
      longestStreak: number;
      daily: Array<{ date: string; count: number }>;
    };
    recentAccepted: Array<{ title: string; titleSlug: string; timestamp: number; date: string }>;
  } | null;
}

const RESYNC_COOLDOWN_MS = 60_000;

export const AdminLeetCodePage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'solved' | 'rating' | 'streak' | 'contests'>('solved');
  const [hasContests, setHasContests] = useState(false);
  const [activeWindow, setActiveWindow] = useState<'' | '7d' | '30d'>('');
  const [selected, setSelected] = useState<LeetCodeLeaderboardRow | null>(null);
  const [cooldowns, setCooldowns] = useState<Record<string, number>>({});
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [notice, setNotice] = useState<string | null>(null);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [exportYear, setExportYear] = useState<string>('');
  const [exportSection, setExportSection] = useState<string>('');
  const [exportScope, setExportScope] = useState<'all' | 'filled' | 'unlinked'>('all');
  const [exporting, setExporting] = useState(false);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (exportYear) params.set('year', exportYear);
      if (exportSection.trim()) params.set('section', exportSection.trim());
      params.set('filledOnly', exportScope);
      const response = await apiClient.get(`/admin/api/leetcode/export?${params.toString()}`, {
        responseType: 'blob',
      });
      const blob = response.data instanceof Blob ? response.data : new Blob([response.data], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'leetcode_analysis.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice('LeetCode analysis CSV exported.');
    } catch {
      setNotice('Failed to export LeetCode CSV.');
    } finally {
      setExporting(false);
    }
  };

  const hasActiveCooldown = useMemo(
    () => Object.values(cooldowns).some((until) => until > nowMs),
    [cooldowns, nowMs],
  );

  useEffect(() => {
    if (!hasActiveCooldown) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasActiveCooldown]);

  const listQuery = useQuery({
    queryKey: ['admin-leetcode-leaderboard', page, limit, search, exportYear, exportSection, sortBy, hasContests, activeWindow],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortBy,
      });
      if (search.trim()) params.set('search', search.trim());
      if (exportYear) params.set('year', exportYear);
      if (exportSection.trim()) params.set('section', exportSection.trim());
      if (hasContests) params.set('hasContests', 'true');
      if (activeWindow) params.set('activeWindow', activeWindow);
      const res = await apiClient.get<{
        students: LeetCodeLeaderboardRow[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      }>(`/admin/api/leetcode/leaderboard?${params.toString()}`);
      return res.data;
    },
    staleTime: 60_000,
  });

  useEffect(() => {
    const rows = listQuery.data?.students;
    if (!rows?.length) return;
    const now = Date.now();
    setCooldowns((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const row of rows) {
        if (!row.lastSyncedAt) continue;
        const until = new Date(row.lastSyncedAt).getTime() + RESYNC_COOLDOWN_MS;
        if (until > now && (!next[row.studentId] || until > next[row.studentId])) {
          next[row.studentId] = until;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [listQuery.data]);

  const getCooldownSec = (studentId: string): number => {
    const until = cooldowns[studentId] ?? 0;
    const remaining = Math.ceil((until - nowMs) / 1000);
    return remaining > 0 ? remaining : 0;
  };

  const detailQuery = useQuery({
    queryKey: ['admin-leetcode-student', selected?.studentId],
    queryFn: async () => {
      const res = await apiClient.get<StudentLeetCodeDetailResponse>(
        `/admin/api/leetcode/students/${selected!.studentId}`,
      );
      return res.data;
    },
    enabled: Boolean(selected?.studentId),
  });

  const resyncMutation = useMutation({
    mutationFn: async (studentId: string) => {
      setSyncingId(studentId);
      setNotice(null);
      await apiClient.post(`/admin/api/leetcode/students/${studentId}/resync`);
    },
    onSuccess: (_data, studentId) => {
      const now = Date.now();
      setNowMs(now);
      setCooldowns((prev) => ({ ...prev, [studentId]: now + RESYNC_COOLDOWN_MS }));
      qc.invalidateQueries({ queryKey: ['admin-leetcode-leaderboard'] });
      qc.invalidateQueries({ queryKey: ['admin-leetcode-student', studentId] });
    },
    onError: (err: any, studentId) => {
      const retryAfterSec = Number(err?.response?.data?.retryAfterSec);
      if (err?.response?.status === 429 && Number.isFinite(retryAfterSec) && retryAfterSec > 0) {
        const now = Date.now();
        setNowMs(now);
        setCooldowns((prev) => ({ ...prev, [studentId]: now + retryAfterSec * 1000 }));
        setNotice(`Please wait ${retryAfterSec}s before resyncing again.`);
      } else {
        setNotice(err?.response?.data?.message || 'Failed to resync LeetCode profile.');
      }
    },
    onSettled: () => {
      setSyncingId(null);
    },
  });

  const students = useMemo(() => {
    const raw = listQuery.data?.students || [];
    const q = search.trim().toLowerCase();
    const filtered = q
      ? raw.filter(
          (r) =>
            r.handle.toLowerCase().includes(q) ||
            r.student.rollNo.toLowerCase().includes(q) ||
            r.student.name.toLowerCase().includes(q),
        )
      : raw;

    return [...filtered].sort((a, b) => {
      if (sortBy === 'rating') return (b.contestRating ?? 0) - (a.contestRating ?? 0);
      if (sortBy === 'streak') return b.currentStreak - a.currentStreak;
      return b.totalSolved - a.totalSolved;
    });
  }, [listQuery.data, search, sortBy]);

  const total = listQuery.data?.total ?? 0;
  const totalPages = listQuery.data?.totalPages ?? 1;

  const kpis = useMemo(() => {
    const all = listQuery.data?.students || [];
    const totalSolved = all.reduce((sum, r) => sum + r.totalSolved, 0);
    const rated = all.filter((r) => r.contestRating !== null);
    const avgRating = rated.length
      ? Math.round(rated.reduce((sum, r) => sum + (r.contestRating || 0), 0) / rated.length)
      : null;
    const topStreak = all.reduce((max, r) => Math.max(max, r.longestStreak), 0);
    return { count: total || all.length, totalSolved, avgRating, topStreak };
  }, [listQuery.data, total]);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-status-bg-pending text-status-pending">
            <Code2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-ink">LeetCode Activity</h1>
            <p className="text-xs text-ink-muted">
              Student solved stats, contest ratings, streaks, and 12-month heatmaps
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, roll no, handle"
              className="w-60 rounded-xl border border-edge bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>
          <select
            aria-label="Sort leaderboard"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as 'solved' | 'rating' | 'streak' | 'contests');
              setPage(1);
            }}
            className="rounded-xl border border-edge bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
          >
            <option value="solved">Sort: Total Solved</option>
            <option value="rating">Sort: Top Rating</option>
            <option value="contests">Sort: Most Contests</option>
            <option value="streak">Sort: Current Streak</option>
          </select>
          <select
            aria-label="Filter by contests"
            value={hasContests ? 'yes' : ''}
            onChange={(e) => {
              setHasContests(e.target.value === 'yes');
              setPage(1);
            }}
            className="rounded-xl border border-edge bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
          >
            <option value="">All (Contests)</option>
            <option value="yes">Only With Contests</option>
          </select>
          <select
            aria-label="Filter by recent activity"
            value={activeWindow}
            onChange={(e) => {
              setActiveWindow(e.target.value as '' | '7d' | '30d');
              setPage(1);
            }}
            className="rounded-xl border border-edge bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
          >
            <option value="">All Time</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
          <select
            aria-label="Filter by year"
            value={exportYear}
            onChange={(e) => {
              setExportYear(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-edge bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
          >
            <option value="">All Years</option>
            <option value="1">1st Year</option>
            <option value="2">2nd Year</option>
            <option value="3">3rd Year</option>
            <option value="4">4th Year</option>
          </select>
          <select
            aria-label="Filter by section"
            value={exportSection}
            onChange={(e) => {
              setExportSection(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-edge bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
          >
            <option value="">All Sections</option>
            <option value="A">Section A</option>
            <option value="B">Section B</option>
            <option value="C">Section C</option>
          </select>
          <div className="flex flex-wrap items-center gap-2 border-l border-edge pl-2">
            <select
              aria-label="Export scope"
              value={exportScope}
              onChange={(e) => setExportScope(e.target.value as 'all' | 'filled' | 'unlinked')}
              className="rounded-xl border border-edge bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            >
              <option value="all">Export: All</option>
              <option value="filled">Export: Linked</option>
              <option value="unlinked">Export: Unlinked</option>
            </select>
            <button
              type="button"
              onClick={() => void handleExportCsv()}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{exporting ? 'Exporting…' : 'Export CSV'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-edge bg-surface p-4">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Users className="h-4 w-4 text-brand" /> Connected Students
          </div>
          <p className="mt-1 text-2xl font-bold text-ink">{kpis.count}</p>
        </div>
        <div className="rounded-2xl border border-edge bg-surface p-4">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Code2 className="h-4 w-4 text-status-approved" /> Total Solved
          </div>
          <p className="mt-1 text-2xl font-bold text-ink">{kpis.totalSolved.toLocaleString()}</p>
        </div>
        <div className="rounded-2xl border border-edge bg-surface p-4">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Trophy className="h-4 w-4 text-status-pending" /> Avg Contest Rating
          </div>
          <p className="mt-1 text-2xl font-bold text-ink">{kpis.avgRating ?? '—'}</p>
        </div>
        <div className="rounded-2xl border border-edge bg-surface p-4">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Flame className="h-4 w-4 text-brand" /> Top Streak
          </div>
          <p className="mt-1 text-2xl font-bold text-ink">{kpis.topStreak}d</p>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-status-pending/30 bg-status-bg-pending px-4 py-2 text-xs text-status-pending">
          {notice}
        </div>
      )}

      {/* Leaderboard Table */}
      <div className="overflow-hidden rounded-2xl border border-edge bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-edge bg-surface-sunken/50 text-xs uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Handle</th>
                <th className="px-4 py-3">Solved (E / M / H)</th>
                <th className="px-4 py-3">Rating</th>
                <th className="px-4 py-3">Active Days</th>
                <th className="px-4 py-3">Streak</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {listQuery.isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-ink-muted">
                    Loading LeetCode activity…
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-ink-muted">
                    No matching students found.
                  </td>
                </tr>
              ) : (
                students.map((row) => (
                  <tr
                    key={row.studentId}
                    onClick={() => setSelected(row)}
                    className="cursor-pointer transition hover:bg-surface-sunken/40"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{row.student.name}</p>
                      <p className="text-xs text-ink-muted">{row.student.rollNo}</p>
                    </td>
                    <td className="px-4 py-3">
                      <a
                        href={`https://leetcode.com/u/${encodeURIComponent(row.handle)}/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-mono text-xs text-brand hover:underline"
                      >
                        @{row.handle} <ExternalLink className="h-3 w-3" />
                      </a>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <strong className="text-sm text-ink">{row.totalSolved}</strong>{' '}
                      <span className="text-ink-muted">
                        ({row.easySolved}/{row.mediumSolved}/{row.hardSolved})
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink">
                      {row.contestRating ?? '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink">{row.totalActiveDays}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <span className="text-status-approved">{row.currentStreak}d</span>
                      <span className="text-ink-muted"> / {row.longestStreak}d</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {(() => {
                        const waitSec = getCooldownSec(row.studentId);
                        const isSyncing = syncingId === row.studentId;
                        return (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              resyncMutation.mutate(row.studentId);
                            }}
                            disabled={isSyncing || waitSec > 0}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-edge px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-sunken disabled:opacity-50"
                          >
                            <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
                            {isSyncing ? 'Syncing…' : waitSec > 0 ? `Wait ${waitSec}s` : 'Resync'}
                          </button>
                        );
                      })()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination & per-page limiter (minimizes DB calls) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge px-4 py-3 text-xs text-ink-muted">
          <div className="flex items-center gap-2">
            <span>
              Page <strong className="text-ink">{page}</strong> of <strong className="text-ink">{totalPages}</strong>
              {total > 0 ? ` · ${total} total students` : ''}
            </span>
            <select
              aria-label="Rows per page"
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-edge bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-brand focus:outline-none"
            >
              <option value={10}>10 / page</option>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || listQuery.isFetching}
              className="min-h-[36px] rounded-lg border border-edge px-3 py-1.5 font-medium text-ink hover:bg-surface-sunken disabled:opacity-50 cursor-pointer"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || listQuery.isFetching}
              className="min-h-[36px] rounded-lg border border-edge px-3 py-1.5 font-medium text-ink hover:bg-surface-sunken disabled:opacity-50 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Student Activity Detail Modal (Full-Screen, Cached DB Data) */}
      {selected && (
        <div
          className="fixed inset-0 z-modal flex items-center justify-center bg-scrim p-0 sm:p-4 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${selected.student.name} LeetCode activity`}
            className="flex h-[100dvh] w-full flex-col overflow-hidden rounded-none border border-edge bg-surface shadow-modal sm:h-[94dvh] sm:w-[96vw] sm:max-w-[1440px] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between border-b border-edge px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-ink">{selected.student.name} — Full LeetCode Analysis</h2>
                <p className="text-xs text-ink-muted">
                  {selected.student.rollNo} · @{selected.handle} · Showing saved DB snapshot
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(() => {
                  const waitSec = getCooldownSec(selected.studentId);
                  const isSyncing = syncingId === selected.studentId;
                  return (
                    <button
                      type="button"
                      onClick={() => resyncMutation.mutate(selected.studentId)}
                      disabled={isSyncing || waitSec > 0}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-edge px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-sunken disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                      {isSyncing ? 'Syncing…' : waitSec > 0 ? `Wait ${waitSec}s` : 'Resync'}
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-lg p-2 text-ink-muted hover:bg-surface-sunken hover:text-ink"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">
            {detailQuery.isLoading ? (
              <p className="py-10 text-center text-sm text-ink-muted">Loading heatmap &amp; activity…</p>
            ) : detailQuery.data?.profile ? (
              <div className="space-y-5">
                <PersonalActivityHeatmap
                  title="LeetCode Submission Heatmap"
                  subtitle={`@${detailQuery.data.profile.username} activity over the last 12 months`}
                  heatmap={{
                    totalActions: detailQuery.data.profile.heatmap.totalSubmissions,
                    activeDays: detailQuery.data.profile.heatmap.totalActiveDays,
                    currentStreak: detailQuery.data.profile.heatmap.currentStreak,
                    longestStreak: detailQuery.data.profile.heatmap.longestStreak,
                    dailyContributions: detailQuery.data.profile.heatmap.daily,
                  }}
                />

                {detailQuery.data.profile.recentAccepted.length > 0 && (
                  <div className="rounded-2xl border border-edge bg-surface-sunken/30 p-4">
                    <h3 className="mb-2 text-sm font-semibold text-ink">Recent Accepted</h3>
                    <ul className="divide-y divide-edge text-sm">
                      {detailQuery.data.profile.recentAccepted.map((sub) => (
                        <li key={`${sub.titleSlug}-${sub.timestamp}`} className="flex justify-between py-1.5">
                          <a
                            href={`https://leetcode.com/problems/${encodeURIComponent(sub.titleSlug)}/`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-ink hover:text-brand"
                          >
                            {sub.title}
                          </a>
                          <span className="font-mono text-xs text-ink-muted">{sub.date}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="py-10 text-center text-sm text-ink-muted">No profile data available.</p>
            )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminLeetCodePage;
