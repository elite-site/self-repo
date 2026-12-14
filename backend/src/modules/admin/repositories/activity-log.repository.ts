import type { Prisma } from '@prisma/client';
import { prisma } from '../../../infrastructure/prisma';

export async function findActivityLogs(
  where: Prisma.ActivityLogWhereInput,
  skip: number,
  take: number,
) {
  return prisma.activityLog.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    skip,
    take,
  });
}

export async function countActivityLogs(where: Prisma.ActivityLogWhereInput) {
  return prisma.activityLog.count({ where });
}

/**
 * Every headline metric on the audit page (total, admin actions, errors) is a
 * count over the same rows under the same scope. They used to be three
 * separate `count()` round trips; the outcome matrix answers all of them in one
 * scan, and the caller sums the buckets it needs.
 */
export async function groupActivityLogsByOutcome(where: Prisma.ActivityLogWhereInput) {
  return prisma.activityLog.groupBy({
    by: ['category', 'status'],
    where,
    _count: { _all: true },
  });
}

/**
 * One keyset page for the export stream. `afterId` is the last row already
 * written, so the export never loads the table into memory and never re-reads a
 * page when new rows arrive while it runs.
 */
export async function findActivityLogsPage(afterId: string | null, take: number) {
  return prisma.activityLog.findMany({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take,
    ...(afterId ? { cursor: { id: afterId }, skip: 1 } : {}),
  });
}

export async function createActivityLog(data: Prisma.ActivityLogUncheckedCreateInput) {
  return prisma.activityLog.create({ data });
}
