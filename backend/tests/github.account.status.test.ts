import { beforeEach, describe, expect, it, vi } from 'vitest';

const repoMocks = vi.hoisted(() => ({
  findStudentForGithubStatus: vi.fn(),
  findStatusRepos: vi.fn(),
  findGithubStudentSkills: vi.fn(),
  findStudentProfileWithSkills: vi.fn(),
}));

vi.mock('../src/modules/github/github.repository', () => repoMocks);

import { githubAccountService } from '../src/modules/github/services/github.account.service';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('githubAccountService.getStatus derived counts', () => {
  it('populates publicReposCount, totalStarsCount, and repo stargazersCount', async () => {
    repoMocks.findStudentForGithubStatus.mockResolvedValue({
      id: 'stu-1',
      githubReminderSnoozedUntil: null,
      githubAccount: {
        id: 'ga-1',
        studentId: 'stu-1',
        githubUserId: BigInt(12345),
        login: 'elite-dev',
        avatarUrl: 'https://avatars.example/u/12345',
        connectedAt: new Date('2026-12-15T10:00:00Z'),
        lastSyncedAt: new Date('2026-12-15T10:00:05Z'),
        nextSyncAllowedAt: null,
        syncStatus: 'IDLE',
        syncError: null,
        manualSyncCountToday: 0,
        manualSyncDay: null,
      },
    });
    repoMocks.findStatusRepos.mockResolvedValue([
      { id: 'r1', githubRepoId: BigInt(101), name: 'alpha', stars: 5, isShowcased: true, showcaseRank: 1 },
      { id: 'r2', githubRepoId: BigInt(102), name: 'beta', stars: 7, isShowcased: false, showcaseRank: null },
    ]);
    repoMocks.findGithubStudentSkills.mockResolvedValue([]);
    repoMocks.findStudentProfileWithSkills.mockResolvedValue({ skills: [] });

    const status = await githubAccountService.getStatus('stu-1');

    expect(status.connected).toBe(true);
    expect(status.account).toMatchObject({
      login: 'elite-dev',
      publicReposCount: 2,
      totalStarsCount: 12,
    });
    expect(status.repos[0]).toMatchObject({ stars: 5, stargazersCount: 5 });
    expect(status.repos[1]).toMatchObject({ stars: 7, stargazersCount: 7 });
  });
});
