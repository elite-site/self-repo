import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  sanitizeNullablePgText,
  sanitizePgText,
  stripReadme,
  githubApiService,
} from '../src/modules/github/services/github.api.service';
import * as githubRepo from '../src/modules/github/github.repository';
import { githubSyncService } from '../src/modules/github/services/github.sync.service';
import { GithubSyncStatus, GithubSyncTrigger } from '@prisma/client';

describe('GitHub sync text sanitization & surrogate-pair boundary safety', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('stripReadme does not split a surrogate pair when truncating at 4000 code units', () => {
    const raw = 'a'.repeat(3999) + '🚀' + ' trailing text';
    const result = stripReadme(raw);

    expect(result).toBe('a'.repeat(3999) + '…');
    // isWellFormed() is true iff there are zero unpaired UTF-16 surrogates
    expect((result as string & { isWellFormed: () => boolean }).isWellFormed()).toBe(true);
  });

  it('sanitizePgText removes NUL bytes and repairs lone surrogates while keeping valid emojis', () => {
    const dirty = `hi\u0000 there \uD83D🚀\uDC00!`;
    const clean = sanitizePgText(dirty);

    expect(clean).not.toContain('\u0000');
    expect(clean).toContain('🚀');
    expect((clean as string & { isWellFormed: () => boolean }).isWellFormed()).toBe(true);
    expect(sanitizeNullablePgText(null)).toBeNull();
  });

  it('executeSync sanitizes repo text, topics, dependencies, and languages before prisma.githubRepo.upsert', async () => {
    vi.spyOn(githubRepo, 'findGithubAccount').mockResolvedValue({
      id: 'gh_1',
      studentId: 'stu_1',
      githubUserId: BigInt(100),
      login: 'alice',
      syncStatus: GithubSyncStatus.QUEUED,
    } as any);
    vi.spyOn(githubRepo, 'updateGithubAccountSyncState').mockResolvedValue({ count: 1 } as any);
    vi.spyOn(githubRepo, 'findStudentReposForSync').mockResolvedValue([]);
    vi.spyOn(githubRepo, 'findActiveReposForShowcase').mockResolvedValue([]);
    vi.spyOn(githubRepo, 'createGithubSyncLog').mockResolvedValue({} as any);
    vi.spyOn(githubRepo, 'commitGithubRepoWrites').mockResolvedValue([]);
    vi.spyOn(githubSyncService, 'recomputeStudentSkills').mockResolvedValue(undefined);

    vi.spyOn(githubApiService, 'fetchUserPublicRepos').mockResolvedValue([
      {
        id: 42,
        name: 'demo\u0000',
        full_name: 'alice/demo\u0000',
        description: 'bad \uD83D desc\u0000',
        html_url: 'https://github.com/alice/demo',
        fork: false,
        language: 'TypeScript\u0000',
        topics: ['react\u0000', 'ai\uD83D'],
        stargazers_count: 1,
        created_at: '2026-01-01T00:00:00.000Z',
        pushed_at: '2026-01-02T00:00:00.000Z',
        dependencies: [{ ecosystem: 'npm', name: 'zod\u0000' }],
        readmeExcerpt: 'text\u0000 \uD83D',
        readmeFetchedAt: new Date(),
      },
    ]);
    vi.spyOn(githubApiService, 'fetchRepoLanguages').mockResolvedValue({
      notModified: false,
      languages: { 'TypeScript\u0000': 500 },
      etag: 'etag\u0000',
    });

    const upsertSpy = vi.spyOn(githubRepo, 'upsertSyncedGithubRepo').mockReturnValue({} as any);

    await githubSyncService.executeSync('stu_1', GithubSyncTrigger.CONNECT);

    expect(upsertSpy).toHaveBeenCalledTimes(1);
    const arg = upsertSpy.mock.calls[0][0].create;
    expect(arg.name).toBe('demo');
    expect(arg.description).not.toContain('\u0000');
    expect((arg.description as string & { isWellFormed: () => boolean }).isWellFormed()).toBe(true);
    expect(arg.topics).toEqual(['react', 'ai\uFFFD']);
    expect(arg.dependencies).toEqual([{ ecosystem: 'npm', name: 'zod' }]);
    expect(arg.languages).toEqual({ TypeScript: 500 });
    expect((arg.readmeExcerpt as string & { isWellFormed: () => boolean }).isWellFormed()).toBe(true);
  });
});
