import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as codechefRepo from '../src/modules/codechef/codechef.repository';
import * as codechefService from '../src/modules/codechef/codechef.service';
import * as githubRepo from '../src/modules/github/github.repository';
import { githubApiService } from '../src/modules/github/services/github.api.service';
import { githubSyncService } from '../src/modules/github/services/github.sync.service';
import { GithubSyncStatus, GithubSyncTrigger } from '@prisma/client';

describe('Integration disconnect & race-condition protections', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('codechef.adminUnlink clears profile.codechefUrl so getStatus does not auto-reconnect', async () => {
    vi.spyOn(codechefRepo, 'findAccountByStudentId').mockResolvedValue({
      id: 'cc_1',
      studentId: 'stu_1',
      handle: 'old_chef',
    } as any);
    const deleteSpy = vi.spyOn(codechefRepo, 'deleteAccountByStudentId').mockResolvedValue({} as any);
    const clearProfileUrlSpy = vi.spyOn(codechefRepo, 'updateProfileCodeChefUrl').mockResolvedValue({} as any);

    const res = await codechefService.adminUnlink('stu_1');

    expect(res.success).toBe(true);
    expect(deleteSpy).toHaveBeenCalledWith('stu_1');
    expect(clearProfileUrlSpy).toHaveBeenCalledWith('stu_1', null);
  });

  it('githubSyncService.executeSync aborts cleanly without writing orphaned repos if disconnected mid-sync', async () => {
    vi.spyOn(githubRepo, 'findGithubAccount')
      .mockResolvedValueOnce({
        id: 'gh_1',
        studentId: 'stu_1',
        githubUserId: BigInt(12345),
        login: 'alice',
        syncStatus: GithubSyncStatus.QUEUED,
      } as any)
      .mockResolvedValueOnce(null) // disconnected before DB writes
      .mockResolvedValueOnce(null);

    vi.spyOn(githubRepo, 'updateGithubAccountSyncState').mockResolvedValue({ count: 1 } as any);
    vi.spyOn(githubApiService, 'fetchUserPublicRepos').mockResolvedValue([
      {
        id: 999,
        name: 'demo',
        full_name: 'alice/demo',
        html_url: 'https://github.com/alice/demo',
        fork: false,
        stargazers_count: 3,
      },
    ]);
    vi.spyOn(githubApiService, 'fetchRepoLanguages').mockResolvedValue({
      notModified: false,
      languages: { TypeScript: 100 },
      etag: 'e1',
    });
    vi.spyOn(githubRepo, 'findStudentReposForSync').mockResolvedValue([]);
    vi.spyOn(githubRepo, 'createGithubSyncLog').mockResolvedValue({} as any);

    const commitSpy = vi.spyOn(githubRepo, 'commitGithubRepoWrites').mockResolvedValue([]);
    const recomputeSpy = vi.spyOn(githubSyncService, 'recomputeStudentSkills').mockResolvedValue(undefined);

    const result = await githubSyncService.executeSync('stu_1', GithubSyncTrigger.CONNECT);

    expect(result.writesCount).toBe(0);
    expect(result.error).toContain('disconnected');
    expect(commitSpy).not.toHaveBeenCalled();
    expect(recomputeSpy).not.toHaveBeenCalled();
  });
});
