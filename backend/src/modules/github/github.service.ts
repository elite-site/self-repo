import * as repo from './github.repository';
import { githubSyncService } from './services/github.sync.service';
import { GithubSyncTrigger } from '@prisma/client';
import { AppError } from '../../utils/appError';
import { TtlCache } from '../../utils/ttlCache';
import { onPrismaModelMutation } from '../../infrastructure/prismaMutationHook';

export * from './services/student.github.service';
export * from './services/github.account.service';
export * from './services/github.sync.service';
export * from './services/github.api.service';

export const adminGithubProjectsCache = new TtlCache<unknown>(60_000, 40);
export const adminGithubOverviewCache = new TtlCache<unknown>(60_000, 40);

export function clearAdminGithubCaches(): void {
  adminGithubProjectsCache.clear();
  adminGithubOverviewCache.clear();
}

if (typeof onPrismaModelMutation === 'function') {
  onPrismaModelMutation(
    ['GithubAccount', 'GithubRepo', 'GithubSyncLog', 'Student'],
    clearAdminGithubCaches,
  );
}

export async function getAdminGithubOverview(params: {
  page?: number;
  limit?: number;
  search?: string;
  year?: number;
  section?: string;
  syncStatus?: string;
  language?: string;
}) {
  const p = Math.max(1, params.page || 1);
  const l = Math.max(1, Math.min(100, params.limit || 25));
  const search = (params.search || '').trim();
  const year = params.year && params.year >= 1 && params.year <= 4 ? params.year : undefined;
  const section = (params.section || '').trim();
  const syncStatus = (params.syncStatus || '').trim().toUpperCase();
  const language = (params.language || '').trim();
  const cacheKey = `${p}:${l}:${search}:${year ?? ''}:${section}:${syncStatus}:${language}`;

  return adminGithubOverviewCache.wrap(cacheKey, async () => {
    const skip = (p - 1) * l;

    const studentWhere: any = {};
    if (search) {
      studentWhere.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { rollNo: { contains: search, mode: 'insensitive' } },
        { githubAccount: { login: { contains: search, mode: 'insensitive' } } },
      ];
    }
    if (year) studentWhere.year = year;
    if (section) studentWhere.section = { equals: section, mode: 'insensitive' };
    if (language) {
      studentWhere.githubRepos = {
        some: {
          removedFromGithub: false,
          primaryLanguage: { equals: language, mode: 'insensitive' },
        },
      };
    }

    const where: any = {};
    if (Object.keys(studentWhere).length > 0) {
      where.student = studentWhere;
    }
    if (syncStatus === 'SYNCED') {
      where.syncStatus = 'IDLE';
      where.lastSyncedAt = { not: null };
    } else if (syncStatus === 'NEVER') {
      where.lastSyncedAt = null;
      where.syncStatus = 'IDLE';
    } else if (syncStatus === 'IN_PROGRESS') {
      where.syncStatus = { in: ['QUEUED', 'RUNNING'] };
    } else if (syncStatus === 'FAILED') {
      where.syncStatus = 'FAILED';
    }

    const [totalConnected, total, accounts] = await Promise.all([
      repo.countTotalGithubAccounts(),
      repo.countGithubAccounts(where),
      repo.findGithubAccountsWithStudent(where, skip, l),
    ]);

    const studentIds = accounts.map((a) => a.studentId);
    const [repoCounts, showcasedCounts] = await Promise.all([
      repo.getRepoCountsByStudentIds(studentIds),
      repo.getShowcasedCountsByStudentIds(studentIds),
    ]);

    const repoCountMap = new Map(repoCounts.map((rc) => [rc.studentId, rc._count.id]));
    const showcasedMap = new Map(showcasedCounts.map((sc) => [sc.studentId, sc._count.id]));

    return {
      totalConnected,
      total,
      page: p,
      limit: l,
      totalPages: Math.ceil(total / l),
      accounts: accounts.map((acc) => ({
        id: acc.id,
        studentId: acc.studentId,
        student: acc.student,
        githubUserId: String(acc.githubUserId),
        login: acc.login,
        avatarUrl: acc.avatarUrl,
        connectedAt: acc.connectedAt,
        lastSyncedAt: acc.lastSyncedAt,
        syncStatus: acc.syncStatus,
        syncError: acc.syncError,
        reposCount: repoCountMap.get(acc.studentId) || 0,
        showcasedCount: showcasedMap.get(acc.studentId) || 0,
      })),
    };
  });
}

export async function getAdminGithubLogs(params: { status?: string; filter?: string }) {
  const where: any = {};

  if (params.status) {
    const statuses = String(params.status).split(',').map((s) => s.trim()) as any[];
    where.status = { in: statuses };
  } else if (params.filter === 'errors' || params.filter === 'failed') {
    where.status = { in: ['FAILED', 'SKIPPED_RATE_LIMIT'] };
  }

  return repo.findGithubSyncLogs(where, 20);
}

export async function adminResyncStudent(studentId: string) {
  const account = await repo.findGithubAccount(studentId);
  if (!account) {
    throw new AppError('NOT_FOUND', 'Student does not have a connected GitHub account.', 404);
  }
  const result = await githubSyncService.queueSync(studentId, GithubSyncTrigger.MANUAL);
  clearAdminGithubCaches();
  return result;
}

export async function getAdminGithubProjects(params: { search?: string; page?: number; limit?: number }) {
  const p = Math.max(1, params.page || 1);
  const l = Math.max(1, Math.min(100, params.limit || 20));
  const search = (params.search || '').trim();
  const cacheKey = `${p}:${l}:${search}`;

  return adminGithubProjectsCache.wrap(cacheKey, async () => {
    const skip = (p - 1) * l;

    const where: any = {
      removedFromGithub: false,
      isShowcased: true,
    };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { student: { name: { contains: search, mode: 'insensitive' } } },
        { student: { rollNo: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [total, repos] = await Promise.all([
      repo.countGithubShowcasedRepos(where),
      repo.findGithubShowcasedRepos(where, skip, l),
    ]);

    return {
      total,
      page: p,
      limit: l,
      totalPages: Math.ceil(total / l),
      items: repos.map((r) => ({
        ...r,
        githubRepoId: String(r.githubRepoId),
      })),
    };
  });
}

export async function syncScheduledBatch(take: number = 10): Promise<{ processed: number }> {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const accounts = await repo.findAccountsNeedingScheduledSync(cutoff, take);
  for (const account of accounts) {
    try {
      await githubSyncService.queueSync(account.studentId, GithubSyncTrigger.SCHEDULED);
    } catch {
      // Non-fatal per individual account scheduled sync
    }
  }
  return { processed: accounts.length };
}
