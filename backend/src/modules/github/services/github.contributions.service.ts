import { env } from '../../../config/env';
import { prisma } from '../../../infrastructure/prisma';
import { logger } from '../../../utils/logger';

export interface GithubContributionDay {
  date: string;
  count: number;
}

export interface GithubContributionsDto {
  username: string;
  totalContributions: number;
  activeDays: number;
  currentStreak: number;
  longestStreak: number;
  dailyContributions: GithubContributionDay[];
  cached: boolean;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8_000;
const cache = new Map<string, { data: GithubContributionsDto; expiresAt: number }>();

function computeStreaks(days: GithubContributionDay[]) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let activeDays = 0;
  let longestStreak = 0;
  let running = 0;

  for (const d of sorted) {
    if (d.count > 0) {
      activeDays++;
      running++;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  let currentStreak = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i].count > 0) {
      currentStreak++;
    } else if (i === sorted.length - 1) {
      // Allow today to be 0 without breaking yesterday's active streak
      continue;
    } else {
      break;
    }
  }

  return { activeDays, currentStreak, longestStreak };
}

async function fetchFromGraphQL(username: string, token: string): Promise<GithubContributionDay[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const query = `
      query($login: String!) {
        user(login: $login) {
          contributionsCollection {
            contributionCalendar {
              weeks {
                contributionDays {
                  date
                  contributionCount
                }
              }
            }
          }
        }
      }
    `;
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'User-Agent': 'SelfIntroPortal/1.0',
      },
      body: JSON.stringify({ query, variables: { login: username } }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`GitHub GraphQL HTTP ${res.status}`);
    const json = (await res.json()) as any;
    const weeks: any[] = json?.data?.user?.contributionsCollection?.contributionCalendar?.weeks ?? [];
    const days: GithubContributionDay[] = [];
    for (const w of weeks) {
      for (const d of w?.contributionDays ?? []) {
        days.push({ date: String(d.date), count: Number(d.contributionCount) || 0 });
      }
    }
    return days;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromPublicCalendar(username: string): Promise<GithubContributionDay[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(
      `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`,
      { signal: controller.signal, headers: { 'User-Agent': 'SelfIntroPortal/1.0' } },
    );
    if (!res.ok) throw new Error(`Public calendar HTTP ${res.status}`);
    const json = (await res.json()) as any;
    const list: any[] = Array.isArray(json?.contributions) ? json.contributions : [];
    return list.map((d) => ({
      date: String(d.date),
      count: Number(d.count) || 0,
    }));
  } finally {
    clearTimeout(timer);
  }
}

export async function getStudentGithubContributions(
  studentId: string,
): Promise<GithubContributionsDto | null> {
  const account = await prisma.githubAccount.findUnique({
    where: { studentId },
    select: { login: true },
  });
  if (!account?.login) return null;

  const username = account.login;
  const key = username.toLowerCase();
  const now = Date.now();
  const cached = cache.get(key);
  if (cached && cached.expiresAt > now) {
    return { ...cached.data, cached: true };
  }

  let dailyContributions: GithubContributionDay[] = [];
  const token = env.GITHUB_API_TOKEN;

  try {
    dailyContributions = token
      ? await fetchFromGraphQL(username, token)
      : await fetchFromPublicCalendar(username);
  } catch (err) {
    logger.warn('[GitHub] Failed to fetch contribution calendar', { username, error: String(err) });
    if (token) {
      try {
        dailyContributions = await fetchFromPublicCalendar(username);
      } catch (fallbackErr) {
        logger.warn('[GitHub] Fallback calendar also failed', { username, error: String(fallbackErr) });
      }
    }
  }

  const totalContributions = dailyContributions.reduce((acc, d) => acc + d.count, 0);
  const { activeDays, currentStreak, longestStreak } = computeStreaks(dailyContributions);

  const dto: GithubContributionsDto = {
    username,
    totalContributions,
    activeDays,
    currentStreak,
    longestStreak,
    dailyContributions,
    cached: false,
  };

  if (dailyContributions.length > 0) {
    cache.set(key, { data: dto, expiresAt: now + CACHE_TTL_MS });
  }

  return dto;
}
