import { beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';

const mutationListeners = vi.hoisted(
  () => new Map<string, Set<(model: string, action: string) => void>>(),
);

vi.mock('../src/infrastructure/prismaMutationHook', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/infrastructure/prismaMutationHook')>();
  return {
    ...actual,
    onPrismaModelMutation: (models: string[], listener: (model: string, action: string) => void) => {
      for (const m of models) {
        if (!mutationListeners.has(m)) mutationListeners.set(m, new Set());
        mutationListeners.get(m)!.add(listener);
      }
      return actual.onPrismaModelMutation(models, listener);
    },
  };
});

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    introVideo: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    resume: { findMany: vi.fn() },
    achievement: { findMany: vi.fn() },
    certificate: { findMany: vi.fn() },
    project: { findMany: vi.fn() },
    submission: { updateMany: vi.fn() },
    notification: { create: vi.fn() },
    githubAccount: { count: vi.fn(), findMany: vi.fn() },
    githubRepo: { count: vi.fn(), findMany: vi.fn(), groupBy: vi.fn() },
  },
}));

import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';
import {
  clearModerationQueueCache,
  getUnifiedModerationItems,
} from '../src/modules/moderation/moderation.service';
import {
  clearAdminGithubCaches,
  getAdminGithubOverview,
  getAdminGithubProjects,
} from '../src/modules/github/github.service';

const asMock = (fn: unknown) => fn as ReturnType<typeof vi.fn>;

const adminToken = jwt.sign(
  { userId: 'admin-1', username: 'admin', role: 'SUPER_ADMIN' },
  env.JWT_SECRET,
  { expiresIn: '1h' },
);

function seedModerationEmpty(videos: unknown[] = []) {
  asMock(prisma.introVideo.findMany).mockResolvedValue(videos);
  asMock(prisma.resume.findMany).mockResolvedValue([]);
  asMock(prisma.achievement.findMany).mockResolvedValue([]);
  asMock(prisma.certificate.findMany).mockResolvedValue([]);
  asMock(prisma.project.findMany).mockResolvedValue([]);
}

beforeEach(() => {
  vi.clearAllMocks();
  clearModerationQueueCache();
  clearAdminGithubCaches();
});

describe('Moderation queue single-flight cache, invalidation, and ETag 304', () => {
  it('coalesces concurrent getUnifiedModerationItems misses into one DB burst', async () => {
    seedModerationEmpty([
      {
        id: 'vid-1',
        studentId: 'stu-1',
        driveFileId: 'drive-1',
        status: 'PENDING',
        submittedAt: new Date('2026-12-01T10:00:00.000Z'),
        isPublic: false,
        reviewNote: null,
        student: { name: 'Aarav', rollNo: '23K61A1201', year: 3, section: 'A', branch: 'IT' },
      },
    ]);

    const results = await Promise.all([
      getUnifiedModerationItems('all', 'ALL'),
      getUnifiedModerationItems('all', 'ALL'),
      getUnifiedModerationItems('all', 'ALL'),
      getUnifiedModerationItems('all', 'ALL'),
      getUnifiedModerationItems('all', 'ALL'),
    ]);

    expect(prisma.introVideo.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.resume.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.achievement.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.certificate.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.project.findMany).toHaveBeenCalledTimes(1);
    expect(results[0].total).toBe(1);
    expect(results[4]).toEqual(results[0]);
  });

  it('invalidates moderationQueueCache when a watched Prisma model mutates', async () => {
    seedModerationEmpty();

    await getUnifiedModerationItems('all', 'ALL');
    expect(prisma.introVideo.findMany).toHaveBeenCalledTimes(1);

    for (const listener of mutationListeners.get('IntroVideo') ?? []) {
      listener('IntroVideo', 'update');
    }

    await getUnifiedModerationItems('all', 'ALL');
    expect(prisma.introVideo.findMany).toHaveBeenCalledTimes(2);
  });

  it('serves GET /admin/api/moderation with ETag and returns 304 Not Modified on If-None-Match', async () => {
    seedModerationEmpty([
      {
        id: 'vid-1',
        studentId: 'stu-1',
        driveFileId: 'drive-1',
        status: 'PENDING',
        submittedAt: new Date('2026-12-01T10:00:00.000Z'),
        isPublic: false,
        reviewNote: null,
        student: { name: 'Aarav', rollNo: '23K61A1201', year: 3, section: 'A', branch: 'IT' },
      },
    ]);

    const res1 = await request(app)
      .get('/admin/api/moderation')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res1.status).toBe(200);
    expect(res1.headers['cache-control']).toBe('private, max-age=15, must-revalidate');
    expect(res1.headers.etag).toBeTruthy();
    expect(res1.body.total).toBe(1);
    expect(prisma.introVideo.findMany).toHaveBeenCalledTimes(1);

    const res2 = await request(app)
      .get('/admin/api/moderation')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('If-None-Match', res1.headers.etag);

    expect(res2.status).toBe(304);
    expect(res2.text).toBe('');
    expect(prisma.introVideo.findMany).toHaveBeenCalledTimes(1);

    // Multi-tag If-None-Match header also short-circuits cleanly
    const res3 = await request(app)
      .get('/admin/api/moderation')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('If-None-Match', `"stale-etag", ${res1.headers.etag}`);

    expect(res3.status).toBe(304);
    expect(prisma.introVideo.findMany).toHaveBeenCalledTimes(1);

    // Moderating an item clears the cache and produces a new ETag on next poll
    asMock(prisma.introVideo.findUnique).mockResolvedValue({
      id: 'vid-1',
      status: 'PENDING',
      isPublic: false,
      publishedAt: null,
      student: null,
    });
    asMock(prisma.introVideo.update).mockResolvedValue({
      id: 'vid-1',
      status: 'APPROVED',
      isPublic: true,
    });

    await request(app)
      .patch('/admin/api/moderation/videos/vid-1')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'approve' });

    seedModerationEmpty([
      {
        id: 'vid-1',
        studentId: 'stu-1',
        driveFileId: 'drive-1',
        status: 'APPROVED',
        submittedAt: new Date('2026-12-01T10:00:00.000Z'),
        isPublic: true,
        reviewNote: null,
        student: { name: 'Aarav', rollNo: '23K61A1201', year: 3, section: 'A', branch: 'IT' },
      },
    ]);

    const res4 = await request(app)
      .get('/admin/api/moderation')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('If-None-Match', res1.headers.etag);

    expect(res4.status).toBe(200);
    expect(res4.headers.etag).not.toBe(res1.headers.etag);
    expect(prisma.introVideo.findMany).toHaveBeenCalledTimes(2);
  });
});

describe('Admin GitHub projects & overview single-flight cache', () => {
  it('caches getAdminGithubProjects & getAdminGithubOverview and invalidates on mutation hook', async () => {
    asMock(prisma.githubRepo.count).mockResolvedValue(1);
    asMock(prisma.githubRepo.findMany).mockResolvedValue([
      {
        id: 'repo-1',
        studentId: 'stu-1',
        githubRepoId: BigInt(12345),
        name: 'portal',
        student: { id: 'stu-1', name: 'Aarav', rollNo: '23K61A1201', year: 3, section: 'A' },
      },
    ]);

    const [p1, p2] = await Promise.all([
      getAdminGithubProjects({ page: 1, limit: 20 }),
      getAdminGithubProjects({ page: 1, limit: 20 }),
    ]);
    expect(p1).toEqual(p2);
    expect(prisma.githubRepo.count).toHaveBeenCalledTimes(1);
    expect(prisma.githubRepo.findMany).toHaveBeenCalledTimes(1);

    asMock(prisma.githubAccount.count).mockResolvedValue(1);
    asMock(prisma.githubAccount.findMany).mockResolvedValue([]);
    asMock(prisma.githubRepo.groupBy).mockResolvedValue([]);

    await Promise.all([
      getAdminGithubOverview({ page: 1, limit: 25 }),
      getAdminGithubOverview({ page: 1, limit: 25 }),
    ]);
    expect(prisma.githubAccount.findMany).toHaveBeenCalledTimes(1);

    for (const listener of mutationListeners.get('GithubRepo') ?? []) {
      listener('GithubRepo', 'update');
    }

    await getAdminGithubProjects({ page: 1, limit: 20 });
    expect(prisma.githubRepo.count).toHaveBeenCalledTimes(2);
  });
});
