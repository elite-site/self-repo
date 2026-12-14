import { describe, it, expect, vi } from 'vitest';

// The service under test only needs the two aggregate loaders. Mocking the
// repository barrel keeps Prisma out of the test entirely.
vi.mock('../src/modules/admin/admin.repository', () => ({
  getAdminStatsCounts: vi.fn(),
  getAnalyticsCounts: vi.fn(),
}));

type StatsCounts = Awaited<
  ReturnType<typeof import('../src/modules/admin/admin.repository').getAdminStatsCounts>
>;
type AnalyticsCounts = Awaited<
  ReturnType<typeof import('../src/modules/admin/admin.repository').getAnalyticsCounts>
>;

const statsCounts = {
  totalVideos: 2,
  totalRated: 1,
  videoGroups: [{ branch: 'IT', section: 'A', year: 3, _count: { _all: 2 } }],
  ratingGroups: [{ rating: 'GOOD', _count: { _all: 1 } }],
  overTimeRows: [{ date: '2026-01-02', count: 2 }],
  totalStudents: 5,
  totalProfiles: 3,
  totalProjects: 1,
  totalAchievements: 0,
  totalCertificates: 0,
  totalResumes: 1,
  totalEvents: 1,
  totalRegistrations: 2,
  totalCampaigns: 0,
  totalVotes: 4,
  pendingProjects: 1,
  pendingAchievements: 0,
  pendingCertificates: 0,
  pendingResumes: 0,
} as unknown as StatsCounts;

const analyticsCounts = {
  summary: {
    totalStudents: 5,
    totalSubmissions: 2,
    totalRated: 1,
    totalProfiles: 3,
    totalProjects: 1,
    totalAchievements: 0,
    totalCertificates: 0,
    totalResumes: 1,
    totalEvents: 1,
    totalRegistrations: 2,
    totalCampaigns: 0,
    totalVotes: 4,
    pendingModeration: 1,
  },
  ratings: { good: 1, average: 0, poor: 0 },
  yearDistribution: [{ year: 3, count: 2 }],
  timestamp: '2026-01-02T00:00:00.000Z',
} as unknown as AnalyticsCounts;

// The caches are module-level singletons, so each test needs a fresh module
// graph or it would read the previous test's cached value.
async function loadService() {
  vi.resetModules();
  const repo = await import('../src/modules/admin/admin.repository');
  const service = await import('../src/modules/admin/services/stats.service');
  return { repo, service };
}

describe('Admin stats caching', () => {
  it('runs the aggregate burst once for concurrent misses', async () => {
    const { repo, service } = await loadService();
    const loadStats = vi.mocked(repo.getAdminStatsCounts).mockResolvedValue(statsCounts);

    const [first, second, third] = await Promise.all([
      service.getAdminStats('event-a'),
      service.getAdminStats('event-a'),
      service.getAdminStats('event-a'),
    ]);

    expect(loadStats).toHaveBeenCalledTimes(1);
    expect(second.data).toEqual(first.data);
    expect(third.data).toEqual(first.data);
  });

  it('serves the stored value inside the TTL and reports it as cached', async () => {
    const { repo, service } = await loadService();
    const loadStats = vi.mocked(repo.getAdminStatsCounts).mockResolvedValue(statsCounts);

    const first = await service.getAdminStats('event-a');
    const second = await service.getAdminStats('event-a');

    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(loadStats).toHaveBeenCalledTimes(1);
  });

  it('keeps separate entries per event id', async () => {
    const { repo, service } = await loadService();
    const loadStats = vi.mocked(repo.getAdminStatsCounts).mockResolvedValue(statsCounts);

    await service.getAdminStats('event-a');
    await service.getAdminStats('event-b');

    expect(loadStats).toHaveBeenCalledTimes(2);
  });

  it('shapes the payload the admin client consumes', async () => {
    const { repo, service } = await loadService();
    vi.mocked(repo.getAdminStatsCounts).mockResolvedValue(statsCounts);

    const { data } = await service.getAdminStats('event-a');

    expect(data.bySection).toEqual([
      { label: '3rd Year · IT-A', year: 3, branch: 'IT', section: 'A', submitted: 2 },
    ]);
    expect(data.byYear).toEqual({ 'Year 3': 2 });
    expect(data.byRating).toEqual({ GOOD: 1 });
    expect(data.overTime).toEqual([{ date: '2026-01-02', count: 2 }]);
    expect(data.portal.pendingModeration).toBe(1);
  });

  it('does not cache a failed load', async () => {
    const { repo, service } = await loadService();
    const loadStats = vi
      .mocked(repo.getAdminStatsCounts)
      .mockRejectedValueOnce(new Error('pool exhausted'))
      .mockResolvedValue(statsCounts);

    await expect(service.getAdminStats('event-a')).rejects.toThrow('pool exhausted');
    const retry = await service.getAdminStats('event-a');

    expect(retry.cached).toBe(false);
    expect(loadStats).toHaveBeenCalledTimes(2);
  });
});

describe('Portal analytics caching', () => {
  it('runs the count burst once for concurrent misses', async () => {
    const { repo, service } = await loadService();
    const loadAnalytics = vi.mocked(repo.getAnalyticsCounts).mockResolvedValue(analyticsCounts);

    await Promise.all([
      service.getPortalAnalytics(),
      service.getPortalAnalytics(),
      service.getPortalAnalytics(),
    ]);

    expect(loadAnalytics).toHaveBeenCalledTimes(1);
  });

  it('serves the stored value on the next request', async () => {
    const { repo, service } = await loadService();
    const loadAnalytics = vi.mocked(repo.getAnalyticsCounts).mockResolvedValue(analyticsCounts);

    await service.getPortalAnalytics();
    await service.getPortalAnalytics();

    expect(loadAnalytics).toHaveBeenCalledTimes(1);
  });
});
