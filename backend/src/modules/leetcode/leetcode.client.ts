import { logger } from '../../utils/logger';
import type {
  LeetCodeHeatmapDay,
  LeetCodeProfileDto,
} from './leetcode.types';

const LEETCODE_GRAPHQL_URL = 'https://leetcode.com/graphql';
const REQUEST_TIMEOUT_MS = 10_000;
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const MAX_CACHE_ENTRIES = 200;

const cache = new Map<string, { data: LeetCodeProfileDto; expiresAt: number }>();

const PROFILE_QUERY = `
  query getLeetCodeProfile($username: String!) {
    allQuestionsCount {
      difficulty
      count
    }
    matchedUser(username: $username) {
      username
      githubUrl
      profile {
        realName
        userAvatar
        ranking
        reputation
        countryName
        company
        school
        aboutMe
      }
      badges {
        id
        displayName
        icon
      }
      userCalendar {
        activeYears
        streak
        totalActiveDays
        submissionCalendar
      }
      submitStatsGlobal {
        acSubmissionNum {
          difficulty
          count
        }
      }
    }
    userContestRanking(username: $username) {
      attendedContestsCount
      rating
      globalRanking
      topPercentage
      badge {
        name
      }
    }
    userContestRankingHistory(username: $username) {
      attended
      rating
      ranking
      problemsSolved
      totalProblems
      contest {
        title
        startTime
      }
    }
    recentAcSubmissionList(username: $username, limit: 10) {
      title
      titleSlug
      timestamp
    }
  }
`;

function toLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

function buildHeatmap(rawCalendar: string | null | undefined, serverStreak: number, serverActiveDays: number) {
  let map: Record<string, number> = {};
  if (rawCalendar) {
    try {
      map = JSON.parse(rawCalendar) as Record<string, number>;
    } catch {
      map = {};
    }
  }

  const byDate = new Map<string, number>();
  let totalSubmissions = 0;
  for (const [ts, count] of Object.entries(map)) {
    const sec = Number(ts);
    const n = Number(count);
    if (!Number.isFinite(sec) || !Number.isFinite(n) || n <= 0) continue;
    const date = new Date(sec * 1000).toISOString().slice(0, 10);
    byDate.set(date, (byDate.get(date) || 0) + n);
    totalSubmissions += n;
  }

  const daily: LeetCodeHeatmapDay[] = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  let longestStreak = 0;
  let running = 0;

  // Last 365 days ending today
  for (let i = 364; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const count = byDate.get(iso) || 0;
    daily.push({ date: iso, count, level: toLevel(count) });
    if (count > 0) {
      running++;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  return {
    totalSubmissions,
    totalActiveDays: serverActiveDays || byDate.size,
    currentStreak: serverStreak || 0,
    longestStreak,
    daily,
  };
}

function pruneCache() {
  if (cache.size < MAX_CACHE_ENTRIES) return;
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) cache.delete(key);
  }
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
}

export class LeetCodeError extends Error {
  constructor(
    public readonly code: 'NOT_FOUND' | 'UPSTREAM_ERROR',
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'LeetCodeError';
  }
}

export async function fetchLeetCodeProfile(rawUsername: string): Promise<LeetCodeProfileDto> {
  const username = rawUsername.trim();
  const key = username.toLowerCase();
  const now = Date.now();

  const cached = cache.get(key);
  if (cached && cached.expiresAt > now) {
    return { ...cached.data, cached: true };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let json: any;
  try {
    const res = await fetch(LEETCODE_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Referer': `https://leetcode.com/u/${encodeURIComponent(username)}/`,
        'User-Agent': 'Mozilla/5.0 (compatible; SelfIntroPortal/1.0)',
      },
      body: JSON.stringify({
        query: PROFILE_QUERY,
        variables: { username },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new LeetCodeError(
        'UPSTREAM_ERROR',
        502,
        `LeetCode API returned HTTP ${res.status}`,
      );
    }

    json = await res.json();
  } catch (err) {
    if (err instanceof LeetCodeError) throw err;
    logger.warn('[LeetCode] GraphQL request failed', { username, error: String(err) });
    throw new LeetCodeError(
      'UPSTREAM_ERROR',
      502,
      'LeetCode is temporarily unreachable. Please try again in a moment.',
    );
  } finally {
    clearTimeout(timer);
  }

  const user = json?.data?.matchedUser;
  if (!user) {
    throw new LeetCodeError('NOT_FOUND', 404, `LeetCode user "${username}" was not found`);
  }

  const acCounts = new Map<string, number>();
  for (const row of json?.data?.matchedUser?.submitStatsGlobal?.acSubmissionNum ?? []) {
    acCounts.set(String(row.difficulty), Number(row.count) || 0);
  }

  const totalCounts = new Map<string, number>();
  for (const row of json?.data?.allQuestionsCount ?? []) {
    totalCounts.set(String(row.difficulty), Number(row.count) || 0);
  }

  const contestMeta = json?.data?.userContestRanking;
  const rawHistory: any[] = Array.isArray(json?.data?.userContestRankingHistory)
    ? json.data.userContestRankingHistory
    : [];

  const history = rawHistory
    .filter((entry) => entry?.attended && entry?.contest?.startTime)
    .map((entry) => {
      const ts = Number(entry.contest.startTime);
      return {
        title: String(entry.contest.title || 'Contest'),
        timestamp: ts,
        date: new Date(ts * 1000).toISOString().slice(0, 10),
        rating: Math.round(Number(entry.rating) || 0),
        ranking: Number(entry.ranking) || 0,
        problemsSolved: Number(entry.problemsSolved) || 0,
        totalProblems: Number(entry.totalProblems) || 0,
      };
    });

  const badges = (Array.isArray(user.badges) ? user.badges : []).map((b: any) => ({
    id: String(b.id || b.displayName || ''),
    displayName: String(b.displayName || 'Badge'),
    icon: typeof b.icon === 'string' && b.icon.startsWith('http')
      ? b.icon
      : typeof b.icon === 'string' && b.icon.startsWith('/')
      ? `https://leetcode.com${b.icon}`
      : null,
  }));

  const recentAccepted = (
    Array.isArray(json?.data?.recentAcSubmissionList) ? json.data.recentAcSubmissionList : []
  ).map((sub: any) => {
    const ts = Number(sub.timestamp) || 0;
    return {
      title: String(sub.title || ''),
      titleSlug: String(sub.titleSlug || ''),
      timestamp: ts,
      date: ts ? new Date(ts * 1000).toISOString().slice(0, 10) : '',
    };
  });

  const dto: LeetCodeProfileDto = {
    username: String(user.username || username),
    realName: user.profile?.realName || null,
    avatar: user.profile?.userAvatar || null,
    ranking: Number.isFinite(user.profile?.ranking) ? Number(user.profile.ranking) : null,
    reputation: Number.isFinite(user.profile?.reputation) ? Number(user.profile.reputation) : null,
    country: user.profile?.countryName || null,
    company: user.profile?.company || null,
    school: user.profile?.school || null,
    aboutMe: user.profile?.aboutMe || null,
    githubUrl: user.githubUrl || null,
    solved: {
      easy: acCounts.get('Easy') ?? 0,
      medium: acCounts.get('Medium') ?? 0,
      hard: acCounts.get('Hard') ?? 0,
      total: acCounts.get('All') ?? 0,
      totalEasy: totalCounts.get('Easy') ?? 0,
      totalMedium: totalCounts.get('Medium') ?? 0,
      totalHard: totalCounts.get('Hard') ?? 0,
      totalQuestions: totalCounts.get('All') ?? 0,
    },
    contest: {
      attended: Number(contestMeta?.attendedContestsCount) || 0,
      rating: Number.isFinite(contestMeta?.rating) ? Math.round(Number(contestMeta.rating)) : null,
      globalRanking: Number.isFinite(contestMeta?.globalRanking) ? Number(contestMeta.globalRanking) : null,
      topPercentage: Number.isFinite(contestMeta?.topPercentage)
        ? Math.round(Number(contestMeta.topPercentage) * 100) / 100
        : null,
      badge: contestMeta?.badge?.name || null,
      history,
    },
    heatmap: buildHeatmap(
      user.userCalendar?.submissionCalendar,
      Number(user.userCalendar?.streak) || 0,
      Number(user.userCalendar?.totalActiveDays) || 0,
    ),
    badges,
    recentAccepted,
    fetchedAt: new Date().toISOString(),
    cached: false,
  };

  pruneCache();
  cache.set(key, { data: dto, expiresAt: now + CACHE_TTL_MS });

  return dto;
}

export function clearLeetCodeCache(): void {
  cache.clear();
}
