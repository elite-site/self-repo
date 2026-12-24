import crypto from 'crypto';
import { prisma } from '../../infrastructure/prisma';
import { TtlCache } from '../../utils/ttlCache';
import { onPrismaModelMutation } from '../../infrastructure/prismaMutationHook';
import { fetchLeetCodeProfile, LeetCodeError } from './leetcode.client';
import type { LeetCodeHeatmapDay, LeetCodeProfileDto } from './leetcode.types';

export const STALE_AFTER_MS = 4 * 60 * 60 * 1000; // 4 hours
export const RESYNC_COOLDOWN_MS = 60 * 1000; // 1 minute

// Short-TTL leaderboard cache (auto-invalidated on LeetCodeAccount mutations)
const leetCodeLeaderboardCache = new TtlCache<unknown[]>(60_000, 10);
const adminLeetCodeLeaderboardCache = new TtlCache<unknown>(60_000, 30);
// Negative lookup cache so invalid/missing LeetCode handles do not hammer leetcode.com on every GET /me
const missingHandleCache = new TtlCache<{ code: 'NOT_FOUND' | 'UPSTREAM_ERROR'; message: string }>(10 * 60_000, 500);

if (typeof onPrismaModelMutation === 'function') {
  onPrismaModelMutation(['LeetCodeAccount'], () => {
    leetCodeLeaderboardCache.clear();
    adminLeetCodeLeaderboardCache.clear();
  });
}

export function extractLeetCodeUsername(raw?: string | null): string | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;
  const match = s.match(/leetcode\.com\/(?:u\/)?([a-zA-Z0-9_-]+)/i);
  if (match?.[1]) return match[1];
  if (/^[a-zA-Z0-9_-]+$/.test(s)) return s;
  return null;
}

/**
 * Syncs a student's LeetCode profile into Postgres using:
 * - Hot/cold split (`LeetCodeAccount` scalars vs `LeetCodeProfileData` JSON)
 * - Sparse heatmap JSON (stores ONLY days with count > 0)
 * - SHA-256 `payloadHash` skip (avoids redundant JSONB writes & WAL bloat)
 */
export async function syncStudentLeetCode(
  studentId: string,
  rawHandle: string,
): Promise<{ profile: LeetCodeProfileDto; updatedData: boolean }> {
  const handle = rawHandle.trim().toLowerCase();
  const profile = await fetchLeetCodeProfile(rawHandle.trim());
  missingHandleCache.delete(handle);

  // Sparse heatmap: only keep non-zero days (~70–85% smaller than 365 full entries)
  const sparseHeatmap = profile.heatmap.daily.filter((d) => d.count > 0);

  const coldPayload = {
    heatmap: sparseHeatmap,
    contestHistory: profile.contest.history,
    badges: profile.badges,
    recentAccepted: profile.recentAccepted,
  };

  const payloadHash = crypto
    .createHash('sha256')
    .update(JSON.stringify({ solved: profile.solved, contest: profile.contest, ...coldPayload }))
    .digest('hex');

  const existing = await prisma.leetCodeAccount.findUnique({
    where: { studentId },
    select: { id: true, payloadHash: true },
  });

  const now = new Date();
  const scalarData = {
    handle,
    displayName: profile.realName,
    avatarUrl: profile.avatar,
    easySolved: profile.solved.easy,
    mediumSolved: profile.solved.medium,
    hardSolved: profile.solved.hard,
    totalSolved: profile.solved.total,
    totalEasy: profile.solved.totalEasy,
    totalMedium: profile.solved.totalMedium,
    totalHard: profile.solved.totalHard,
    totalQuestions: profile.solved.totalQuestions,
    contestRating: profile.contest.rating,
    globalRanking: profile.contest.globalRanking,
    topPercentage: profile.contest.topPercentage,
    contestBadge: profile.contest.badge,
    contestsAttended: profile.contest.attended,
    totalSubmissions: profile.heatmap.totalSubmissions,
    totalActiveDays: profile.heatmap.totalActiveDays,
    currentStreak: profile.heatmap.currentStreak,
    longestStreak: profile.heatmap.longestStreak,
    badgesCount: profile.badges.length,
    payloadHash,
    lastSyncedAt: now,
    lastError: null,
  };

  const account = existing
    ? await prisma.leetCodeAccount.update({
        where: { id: existing.id },
        data: scalarData,
        select: { id: true },
      })
    : await prisma.leetCodeAccount.create({
        data: { studentId, ...scalarData },
        select: { id: true },
      });

  const updatedData = !existing || existing.payloadHash !== payloadHash;
  if (updatedData) {
    await prisma.leetCodeProfileData.upsert({
      where: { accountId: account.id },
      create: {
        accountId: account.id,
        heatmap: coldPayload.heatmap as unknown as object,
        contestHistory: coldPayload.contestHistory as unknown as object,
        badges: coldPayload.badges as unknown as object,
        recentAccepted: coldPayload.recentAccepted as unknown as object,
        syncedAt: now,
      },
      update: {
        heatmap: coldPayload.heatmap as unknown as object,
        contestHistory: coldPayload.contestHistory as unknown as object,
        badges: coldPayload.badges as unknown as object,
        recentAccepted: coldPayload.recentAccepted as unknown as object,
        syncedAt: now,
      },
    });
  }

  return { profile, updatedData };
}

/**
 * Returns the student's LeetCode profile from Postgres when fresh (< 6h old),
 * otherwise refreshes via GraphQL and updates the DB.
 */
export async function getStudentLeetCodeProfile(
  studentId: string,
): Promise<{ connected: boolean; handle: string | null; profile: LeetCodeProfileDto | null }> {
  const [account, profileRow] = await Promise.all([
    prisma.leetCodeAccount.findUnique({
      where: { studentId },
      include: { profileData: true },
    }),
    prisma.studentProfile.findUnique({
      where: { studentId },
      select: { leetcodeUrl: true },
    }),
  ]);

  const profileHandle = extractLeetCodeUsername(profileRow?.leetcodeUrl);
  const handle = profileHandle || account?.handle || null;

  if (
    account?.profileData &&
    account.lastSyncedAt &&
    handle &&
    account.handle.toLowerCase() === handle.toLowerCase()
  ) {
    const isFresh = Date.now() - account.lastSyncedAt.getTime() < STALE_AFTER_MS;
    if (isFresh) {
      const dto: LeetCodeProfileDto = {
        username: account.handle,
        realName: account.displayName,
        avatar: account.avatarUrl,
        ranking: account.globalRanking,
        reputation: null,
        country: null,
        company: null,
        school: null,
        aboutMe: null,
        githubUrl: null,
        solved: {
          easy: account.easySolved,
          medium: account.mediumSolved,
          hard: account.hardSolved,
          total: account.totalSolved,
          totalEasy: account.totalEasy,
          totalMedium: account.totalMedium,
          totalHard: account.totalHard,
          totalQuestions: account.totalQuestions,
        },
        contest: {
          attended: account.contestsAttended,
          rating: account.contestRating,
          globalRanking: account.globalRanking,
          topPercentage: account.topPercentage,
          badge: account.contestBadge,
          history: (account.profileData.contestHistory as unknown as LeetCodeProfileDto['contest']['history']) ?? [],
        },
        heatmap: {
          totalSubmissions: account.totalSubmissions,
          totalActiveDays: account.totalActiveDays,
          currentStreak: account.currentStreak,
          longestStreak: account.longestStreak,
          daily: (account.profileData.heatmap as unknown as LeetCodeHeatmapDay[]) ?? [],
        },
        badges: (account.profileData.badges as unknown as LeetCodeProfileDto['badges']) ?? [],
        recentAccepted: (account.profileData.recentAccepted as unknown as LeetCodeProfileDto['recentAccepted']) ?? [],
        fetchedAt: account.lastSyncedAt.toISOString(),
        cached: true,
      };
      return { connected: true, handle: account.handle, profile: dto };
    }
  }

  if (!handle) {
    return { connected: false, handle: null, profile: null };
  }

  const normalizedHandle = handle.toLowerCase();
  const cachedMissing = missingHandleCache.get(normalizedHandle);
  if (cachedMissing) {
    throw new LeetCodeError(cachedMissing.code, 404, cachedMissing.message);
  }

  try {
    const { profile } = await syncStudentLeetCode(studentId, handle);
    return { connected: true, handle: profile.username, profile };
  } catch (err) {
    if (err instanceof LeetCodeError && err.status === 404) {
      missingHandleCache.set(normalizedHandle, { code: err.code, message: err.message });
    }
    throw err;
  }
}

/**
 * Hot-table-only leaderboard query: explicit `select`, NEVER joins `LeetCodeProfileData`.
 * Cached briefly in memory to avoid repeating the same query under burst traffic.
 */
export async function getLeetCodeLeaderboard(limit = 50) {
  const capped = Math.min(Math.max(limit, 1), 100);
  return leetCodeLeaderboardCache.wrap(`leaderboard:${capped}`, () =>
    prisma.leetCodeAccount.findMany({
      take: capped,
      orderBy: [{ totalSolved: 'desc' }, { contestRating: 'desc' }, { handle: 'asc' }],
      select: {
        studentId: true,
        handle: true,
        displayName: true,
        avatarUrl: true,
        easySolved: true,
        mediumSolved: true,
        hardSolved: true,
        totalSolved: true,
        contestRating: true,
        contestsAttended: true,
        totalActiveDays: true,
        currentStreak: true,
        longestStreak: true,
        lastSyncedAt: true,
        student: {
          select: { rollNo: true, name: true, branch: true, year: true, section: true },
        },
      },
    }),
  );
}

/**
 * Returns the student's previously scraped LeetCode profile strictly from Postgres DB
 * (never triggers a live GraphQL scrape).
 */
export async function getStudentLeetCodeCachedProfile(
  studentId: string,
): Promise<{ connected: boolean; handle: string | null; profile: LeetCodeProfileDto | null }> {
  const account = await prisma.leetCodeAccount.findUnique({
    where: { studentId },
    include: { profileData: true },
  });
  if (!account) {
    return { connected: false, handle: null, profile: null };
  }
  const dto: LeetCodeProfileDto = {
    username: account.handle,
    realName: account.displayName,
    avatar: account.avatarUrl,
    ranking: account.globalRanking,
    reputation: null,
    country: null,
    company: null,
    school: null,
    aboutMe: null,
    githubUrl: null,
    solved: {
      easy: account.easySolved,
      medium: account.mediumSolved,
      hard: account.hardSolved,
      total: account.totalSolved,
      totalEasy: account.totalEasy,
      totalMedium: account.totalMedium,
      totalHard: account.totalHard,
      totalQuestions: account.totalQuestions,
    },
    contest: {
      attended: account.contestsAttended,
      rating: account.contestRating,
      globalRanking: account.globalRanking,
      topPercentage: account.topPercentage,
      badge: account.contestBadge,
      history: (account.profileData?.contestHistory as unknown as LeetCodeProfileDto['contest']['history']) ?? [],
    },
    heatmap: {
      totalSubmissions: account.totalSubmissions,
      totalActiveDays: account.totalActiveDays,
      currentStreak: account.currentStreak,
      longestStreak: account.longestStreak,
      daily: (account.profileData?.heatmap as unknown as LeetCodeHeatmapDay[]) ?? [],
    },
    badges: (account.profileData?.badges as unknown as LeetCodeProfileDto['badges']) ?? [],
    recentAccepted: (account.profileData?.recentAccepted as unknown as LeetCodeProfileDto['recentAccepted']) ?? [],
    fetchedAt: (account.lastSyncedAt ?? account.updatedAt).toISOString(),
    cached: true,
  };
  return { connected: true, handle: account.handle, profile: dto };
}

/**
 * Paginated hot-table-only admin leaderboard query to minimize DB transfer per page.
 */
export interface AdminLeetCodeLeaderboardFilters {
  search?: string;
  year?: number;
  section?: string;
  sortBy?: 'solved' | 'rating' | 'streak' | 'contests';
  hasContests?: boolean;
  activeWindow?: '7d' | '30d';
}

export async function getAdminLeetCodeLeaderboard(
  page = 1,
  limit = 10,
  filters: AdminLeetCodeLeaderboardFilters = {},
) {
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const safePage = Math.max(page, 1);
  const skip = (safePage - 1) * safeLimit;
  const search = (filters.search || '').trim();
  const year = filters.year && filters.year >= 1 && filters.year <= 4 ? filters.year : undefined;
  const section = (filters.section || '').trim();
  const sortBy = filters.sortBy || 'solved';
  const hasContests = Boolean(filters.hasContests);
  const activeWindow = filters.activeWindow;
  const cacheKey = `admin-leaderboard:${safePage}:${safeLimit}:${search}:${year ?? ''}:${section}:${sortBy}:${hasContests ? '1' : '0'}:${activeWindow ?? ''}`;

  return adminLeetCodeLeaderboardCache.wrap(cacheKey, async () => {
    const where: Record<string, unknown> = {};
    const studentWhere: Record<string, unknown> = {};
    if (year) studentWhere.year = year;
    if (section) studentWhere.section = { equals: section, mode: 'insensitive' };
    if (Object.keys(studentWhere).length > 0) where.student = studentWhere;

    if (search) {
      where.OR = [
        { handle: { contains: search, mode: 'insensitive' } },
        { student: { name: { contains: search, mode: 'insensitive' } } },
        { student: { rollNo: { contains: search, mode: 'insensitive' } } },
      ];
    }
    if (hasContests) where.contestsAttended = { gt: 0 };
    if (activeWindow === '7d' || activeWindow === '30d') {
      const days = activeWindow === '7d' ? 7 : 30;
      where.lastSyncedAt = { gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) };
    }

    const orderBy =
      sortBy === 'rating'
        ? [{ contestRating: 'desc' as const }, { totalSolved: 'desc' as const }, { handle: 'asc' as const }]
        : sortBy === 'streak'
          ? [{ currentStreak: 'desc' as const }, { totalSolved: 'desc' as const }, { handle: 'asc' as const }]
          : sortBy === 'contests'
            ? [{ contestsAttended: 'desc' as const }, { contestRating: 'desc' as const }, { handle: 'asc' as const }]
            : [{ totalSolved: 'desc' as const }, { contestRating: 'desc' as const }, { handle: 'asc' as const }];

    const [total, students] = await Promise.all([
      prisma.leetCodeAccount.count({ where: where as any }),
      prisma.leetCodeAccount.findMany({
        where: where as any,
        skip,
        take: safeLimit,
        orderBy,
        select: {
          studentId: true,
          handle: true,
          displayName: true,
          avatarUrl: true,
          easySolved: true,
          mediumSolved: true,
          hardSolved: true,
          totalSolved: true,
          contestRating: true,
          contestsAttended: true,
          totalActiveDays: true,
          currentStreak: true,
          longestStreak: true,
          lastSyncedAt: true,
          student: {
            select: { rollNo: true, name: true, branch: true, year: true, section: true },
          },
        },
      }),
    ]);
    return {
      students,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    };
  });
}

/**
 * Syncs a batch of stale or never-synced LeetCode accounts (> 4h old).
 */
export async function syncScheduledLeetCodeBatch(
  limit = 10,
): Promise<{ processed: number; succeeded: number; failed: number }> {
  const threshold = new Date(Date.now() - STALE_AFTER_MS);
  const staleAccounts = await prisma.leetCodeAccount.findMany({
    where: {
      OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: threshold } }],
    },
    take: limit,
    orderBy: { lastSyncedAt: { sort: 'asc', nulls: 'first' } },
    select: { studentId: true, handle: true },
  });

  let succeeded = 0;
  let failed = 0;
  for (const acc of staleAccounts) {
    try {
      await syncStudentLeetCode(acc.studentId, acc.handle);
      succeeded++;
    } catch (err) {
      failed++;
      const message = err instanceof Error ? err.message.slice(0, 300) : 'Sync failed';
      await prisma.leetCodeAccount
        .updateMany({
          where: { studentId: acc.studentId },
          data: { lastSyncedAt: new Date(), lastError: message },
        })
        .catch(() => undefined);
    }
  }
  return { processed: staleAccounts.length, succeeded, failed };
}
