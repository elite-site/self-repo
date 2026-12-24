import { prisma } from '../../infrastructure/prisma';
import type { CodeChefStatus, CodeChefSyncTrigger, CodeChefSyncLogStatus, Prisma } from '@prisma/client';
import type { AdminCodeChefFilterParams } from './codechef.types';

export async function findAccountByStudentId(studentId: string) {
  return prisma.codeChefAccount.findUnique({
    where: { studentId },
    select: {
      id: true,
      studentId: true,
      handle: true,
      verified: true,
      verifiedAt: true,
      verifyCode: true,
      verifyCodeExpiresAt: true,
      status: true,
      lastSyncedAt: true,
      lastError: true,
      showPublic: true,
      displayName: true,
      avatarUrl: true,
      country: true,
      institution: true,
      currentRating: true,
      maxRating: true,
      stars: true,
      globalRank: true,
      topPercentage: true,
      totalSolved: true,
      totalContests: true,
      totalActiveDays: true,
      currentStreak: true,
      longestStreak: true,
      badgesCount: true,
      createdAt: true,
      updatedAt: true,
      student: {
        select: {
          rollNo: true,
          name: true,
          githubAccount: { select: { login: true } },
        },
      },
    },
  });
}

export async function findAccountByHandle(handle: string) {
  return prisma.codeChefAccount.findUnique({
    where: { handle },
    select: { id: true, studentId: true, handle: true, verified: true },
  });
}

export async function upsertAccount(studentId: string, handle: string, data: Prisma.CodeChefAccountCreateInput) {
  const run = async (db: typeof prisma | Prisma.TransactionClient) => {
    const existing = await db.codeChefAccount.findUnique({
      where: { studentId },
      select: { id: true, handle: true },
    });

    const handleChanged =
      Boolean(existing) && existing!.handle.toLowerCase() !== handle.toLowerCase();

    if (handleChanged && existing) {
      await db.codeChefProfileData.deleteMany({ where: { accountId: existing.id } });
    }

    return db.codeChefAccount.upsert({
      where: { studentId },
      create: data,
      update: {
        handle,
        status: data.status,
        verified: data.verified,
        verifyCode: data.verifyCode,
        verifyCodeExpiresAt: data.verifyCodeExpiresAt,
        lastSyncedAt: data.lastSyncedAt,
        lastError: data.lastError,
        ...(handleChanged
          ? {
              displayName: null,
              avatarUrl: null,
              country: null,
              institution: null,
              currentRating: null,
              maxRating: null,
              stars: null,
              globalRank: null,
              topPercentage: null,
              totalSolved: null,
              totalContests: null,
              totalActiveDays: null,
              currentStreak: null,
              longestStreak: null,
              badgesCount: null,
            }
          : {}),
      },
    });
  };

  return typeof prisma.$transaction === 'function'
    ? prisma.$transaction((tx) => run(tx))
    : run(prisma);
}

export async function updateAccount(id: string, data: Prisma.CodeChefAccountUpdateInput) {
  return prisma.codeChefAccount.update({ where: { id }, data });
}

export async function deleteAccountByStudentId(studentId: string) {
  return prisma.codeChefAccount.delete({ where: { studentId } });
}

export async function findProfileDataByAccountId(accountId: string) {
  return prisma.codeChefProfileData.findUnique({ where: { accountId } });
}

export async function findStudentWithProfile(studentId: string) {
  return prisma.student.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      rollNo: true,
      name: true,
      profile: {
        select: {
          id: true,
          codechefUrl: true,
        },
      },
      githubAccount: {
        select: {
          login: true,
        },
      },
    },
  });
}

export async function updateProfileCodeChefUrl(studentId: string, codechefUrl: string | null) {
  return prisma.studentProfile.upsert({
    where: { studentId },
    create: {
      studentId,
      codechefUrl,
      biography: '',
      specialQualities: '',
    },
    update: {
      codechefUrl,
    },
  });
}

export async function findUnlinkedProfilesWithCodeChef(take = 100) {
  return prisma.studentProfile.findMany({
    where: {
      codechefUrl: { not: null, notIn: [''] },
      student: { codechefAccount: null },
    },
    take: Math.min(Math.max(take, 1), 500),
    select: {
      studentId: true,
      codechefUrl: true,
    },
  });
}

export async function upsertProfileData(accountId: string, data: Prisma.CodeChefProfileDataCreateInput) {
  return prisma.codeChefProfileData.upsert({
    where: { accountId },
    create: data,
    update: {
      profile: data.profile,
      contests: data.contests,
      heatmap: data.heatmap,
      topics: data.topics,
      difficulty: data.difficulty,
      badges: data.badges,
      syncedAt: new Date(),
    },
  });
}

export async function createSyncLog(data: {
  accountId: string;
  trigger: CodeChefSyncTrigger;
  status: CodeChefSyncLogStatus;
  durationMs: number;
  apiCalls: number;
  error?: string | null;
}) {
  return prisma.codeChefSyncLog.create({ data });
}

export async function findStudentsWithCodeChef(params: AdminCodeChefFilterParams) {
  const page = params.page || 1;
  const limit = Math.min(params.limit || 20, 500);
  const skip = (page - 1) * limit;

  const where: Prisma.StudentWhereInput = {};
  const andConditions: Prisma.StudentWhereInput[] = [];
  if (params.year) where.year = params.year;
  if (params.section) {
    const sections = params.section.split(',').map((s) => s.trim()).filter(Boolean);
    if (sections.length === 1) {
      where.section = { equals: sections[0], mode: 'insensitive' };
    } else if (sections.length > 1) {
      andConditions.push({
        OR: sections.map((sec) => ({ section: { equals: sec, mode: 'insensitive' } })),
      });
    }
  }
  if (params.search) {
    andConditions.push({
      OR: [
        { name: { contains: params.search, mode: 'insensitive' } },
        { rollNo: { contains: params.search, mode: 'insensitive' } },
        { codechefAccount: { handle: { contains: params.search, mode: 'insensitive' } } },
        { profile: { codechefUrl: { contains: params.search, mode: 'insensitive' } } },
      ],
    });
  }
  if (params.connected === true) {
    andConditions.push({
      OR: [
        { codechefAccount: { isNot: null } },
        { profile: { codechefUrl: { not: null, notIn: [''] } } },
      ],
    });
  }
  if (params.connected === false) {
    andConditions.push(
      { codechefAccount: { is: null } },
      { OR: [{ profile: { is: null } }, { profile: { codechefUrl: null } }, { profile: { codechefUrl: '' } }] },
    );
  }
  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  const accountWhere: Prisma.CodeChefAccountWhereInput = {};
  if (params.minRating !== undefined) accountWhere.currentRating = { gte: params.minRating };
  if (params.hasContests === true) accountWhere.totalContests = { gt: 0 };
  if (params.activeWindow === '7d' || params.activeWindow === '30d') {
    const days = params.activeWindow === '7d' ? 7 : 30;
    accountWhere.lastSyncedAt = { gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) };
  }
  if (params.stars !== undefined) {
    accountWhere.stars = params.stars === 4 ? { gte: 4 } : params.stars;
  }
  if (params.status) {
    if (params.status === 'NOT_CONNECTED') {
      andConditions.push(
        { codechefAccount: { is: null } },
        { OR: [{ profile: { is: null } }, { profile: { codechefUrl: null } }, { profile: { codechefUrl: '' } }] },
      );
      where.AND = andConditions;
    } else if (params.status === 'UNVERIFIED') {
      accountWhere.verified = false;
    } else if (
      params.status === 'CONNECTED' ||
      params.status === 'STALE' ||
      params.status === 'ERROR'
    ) {
      accountWhere.status = params.status as CodeChefStatus;
    }
  }
  if (Object.keys(accountWhere).length > 0) {
    where.codechefAccount = { is: accountWhere };
  }

  let orderBy: Prisma.StudentOrderByWithRelationInput | Prisma.StudentOrderByWithRelationInput[] = { rollNo: 'asc' };
  if (params.sortBy === 'rating') {
    orderBy = [{ codechefAccount: { currentRating: 'desc' } }, { rollNo: 'asc' }];
  } else if (params.sortBy === 'solved') {
    orderBy = [{ codechefAccount: { totalSolved: 'desc' } }, { rollNo: 'asc' }];
  } else if (params.sortBy === 'contests') {
    orderBy = [{ codechefAccount: { totalContests: 'desc' } }, { rollNo: 'asc' }];
  } else if (params.sortBy === 'streak') {
    orderBy = [{ codechefAccount: { longestStreak: 'desc' } }, { rollNo: 'asc' }];
  }

  const [total, students] = await Promise.all([
    prisma.student.count({ where }),
    prisma.student.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      select: {
        id: true,
        name: true,
        rollNo: true,
        year: true,
        section: true,
        profile: {
          select: { codechefUrl: true },
        },
        codechefAccount: {
          select: {
            id: true,
            handle: true,
            verified: true,
            status: true,
            currentRating: true,
            stars: true,
            totalSolved: true,
            totalContests: true,
            lastSyncedAt: true,
          },
        },
      },
    }),
  ]);

  return { total, students, page, limit, totalPages: Math.ceil(total / limit) || 1 };
}

export async function findLeaderboard(year?: number, limit = 10) {
  const where: Prisma.CodeChefAccountWhereInput = {
    verified: true,
    currentRating: { not: null, gt: 0 },
  };
  if (year) where.student = { year };

  return prisma.codeChefAccount.findMany({
    where,
    take: Math.min(limit, 50),
    orderBy: [{ currentRating: 'desc' }, { totalSolved: 'desc' }, { handle: 'asc' }],
    select: {
      id: true,
      studentId: true,
      handle: true,
      currentRating: true,
      stars: true,
      totalSolved: true,
      totalContests: true,
      student: { select: { name: true, rollNo: true, year: true, section: true, branch: true } },
    },
  });
}

export async function findStatsAggregate() {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const staleThreshold = new Date(Date.now() - 4 * 60 * 60 * 1000);
  // Collapse 6 separate COUNT(*) roundtrips into one scalar SQL query + 1 groupBy.
  const [scalarRows, starGroups] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        totalStudents: number;
        connectedCount: number;
        verifiedCount: number;
        activeAccounts: number;
        staleCount: number;
        errorCount: number;
      }>
    >`
      SELECT
        (SELECT count(*)::int FROM "Student") AS "totalStudents",
        (SELECT count(*)::int FROM "CodeChefAccount") AS "connectedCount",
        (SELECT count(*)::int FROM "CodeChefAccount" WHERE "verified" = true) AS "verifiedCount",
        (SELECT count(*)::int FROM "CodeChefAccount" WHERE "lastSyncedAt" >= ${since}) AS "activeAccounts",
        (SELECT count(*)::int FROM "CodeChefAccount" WHERE "status" = 'STALE' OR "lastSyncedAt" IS NULL OR "lastSyncedAt" < ${staleThreshold}) AS "staleCount",
        (SELECT count(*)::int FROM "CodeChefAccount" WHERE "status" = 'ERROR') AS "errorCount"
    `,
    prisma.codeChefAccount.groupBy({
      by: ['stars'],
      _count: { stars: true },
      where: { stars: { not: null } },
    }),
  ]);

  const counts = scalarRows[0];
  const totalStudents = Number(counts?.totalStudents ?? 0);
  const connectedCount = Number(counts?.connectedCount ?? 0);
  const verifiedCount = Number(counts?.verifiedCount ?? 0);
  const activeAccounts = Number(counts?.activeAccounts ?? 0);
  const staleCount = Number(counts?.staleCount ?? 0);
  const errorCount = Number(counts?.errorCount ?? 0);

  const starsDistribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
  for (const group of starGroups) {
    if (group.stars && group.stars >= 1 && group.stars <= 7) {
      starsDistribution[group.stars] = group._count.stars;
    }
  }

  return {
    totalStudents,
    connectedCount,
    connectedPercentage: totalStudents > 0 ? parseFloat(((connectedCount / totalStudents) * 100).toFixed(1)) : 0,
    verifiedCount,
    activeThisMonthCount: activeAccounts,
    staleCount,
    errorCount,
    starsDistribution,
  };
}

export async function findStaleAccounts(limit = 10) {
  const threshold = new Date(Date.now() - 4 * 60 * 60 * 1000);
  return prisma.codeChefAccount.findMany({
    where: {
      OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: threshold } }],
    },
    take: limit,
    orderBy: { lastSyncedAt: { sort: 'asc', nulls: 'first' } },
    select: { id: true, studentId: true, handle: true, lastSyncedAt: true },
  });
}

export async function verifyAllUnverifiedAccounts() {
  return prisma.codeChefAccount.updateMany({
    where: { verified: false },
    data: {
      verified: true,
      verifiedAt: new Date(),
      verifyCode: null,
      verifyCodeExpiresAt: null,
    },
  });
}
