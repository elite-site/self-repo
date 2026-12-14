import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ActivityStatus } from '@prisma/client';

vi.mock('../src/modules/admin/admin.repository', () => ({
  countActivityLogs: vi.fn(),
  findActivityLogs: vi.fn(),
  groupActivityLogsByOutcome: vi.fn(),
  findActivityLogsPage: vi.fn(),
  createActivityLog: vi.fn(),
}));

import * as adminRepo from '../src/modules/admin/admin.repository';
import { getActivityLogs } from '../src/modules/admin/services/activity-log.service';

const repo = vi.mocked(adminRepo);

const OUTCOME_ROWS = [
  { category: 'APPLICATION', status: ActivityStatus.SUCCESS, _count: { _all: 7 } },
  { category: 'ADMIN', status: ActivityStatus.ERROR, _count: { _all: 3 } },
];

describe('getActivityLogs stats', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    repo.groupActivityLogsByOutcome.mockResolvedValue(OUTCOME_ROWS);
    repo.findActivityLogs.mockResolvedValue([]);
    // The only remaining count is the paged total plus "applications today",
    // which is the one carrying a createdAt filter.
    repo.countActivityLogs.mockImplementation(async (where) => (where.createdAt ? 4 : 12));
  });

  it('derives every headline metric from one grouped query', async () => {
    const result = await getActivityLogs({});

    expect(result.stats).toEqual({
      totalActivities: 10,
      applicationsToday: 4,
      adminActions: 3,
      errorsCount: 3,
      successRate: 70,
    });
    expect(repo.groupActivityLogsByOutcome).toHaveBeenCalledTimes(1);
    // One count for the page total, one for today's applications. The three
    // metric counts no longer run as separate round trips.
    expect(repo.countActivityLogs).toHaveBeenCalledTimes(2);
  });

  it('scopes the grouped scan to the selected event', async () => {
    await getActivityLogs({ eventId: 'photo-2026' });

    expect(repo.groupActivityLogsByOutcome).toHaveBeenCalledWith({ eventId: 'photo-2026' });
  });

  it('filters every searchable column when a search term is present', async () => {
    await getActivityLogs({ search: '  upload  ' });

    const [where] = repo.findActivityLogs.mock.calls[0];
    expect(where.eventId).toBeUndefined();
    expect(where.OR).toEqual([
      { action: { contains: 'upload', mode: 'insensitive' } },
      { details: { contains: 'upload', mode: 'insensitive' } },
      { applicantName: { contains: 'upload', mode: 'insensitive' } },
      { userEmail: { contains: 'upload', mode: 'insensitive' } },
      { errorMessage: { contains: 'upload', mode: 'insensitive' } },
    ]);
  });

  it('clamps the page size and derives the offset from it', async () => {
    const result = await getActivityLogs({ page: '3', limit: '500' });

    expect(repo.findActivityLogs).toHaveBeenCalledWith({}, 200, 100);
    expect(result.pagination).toEqual({ page: 3, limit: 100, total: 12, totalPages: 1 });
  });

  it('falls back to a safe first page instead of a NaN offset', async () => {
    const result = await getActivityLogs({ page: 'abc', limit: 'lots' });

    expect(repo.findActivityLogs).toHaveBeenCalledWith({}, 0, 25);
    expect(result.pagination).toEqual({ page: 1, limit: 25, total: 12, totalPages: 1 });
  });
});
