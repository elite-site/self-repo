import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const repoMocks = vi.hoisted(() => ({
  findAllStudentsForIndex: vi.fn(),
  findAllSubmissionsForIndex: vi.fn(),
  findAllIntroVideosForIndex: vi.fn(),
}));

const mutationListeners = vi.hoisted(() => new Map<string, Set<(model: string, action: string) => void>>());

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

vi.mock('../src/modules/admin/admin.repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/modules/admin/admin.repository')>();
  return {
    ...actual,
    findAllStudentsForIndex: repoMocks.findAllStudentsForIndex,
    findAllSubmissionsForIndex: repoMocks.findAllSubmissionsForIndex,
    findAllIntroVideosForIndex: repoMocks.findAllIntroVideosForIndex,
  };
});

import app from '../src/server';
import { env } from '../src/config/env';
import {
  clearAdminRosterIndexCache,
  getAdminStudentIndex,
} from '../src/modules/admin/services/roster.service';

const adminToken = jwt.sign(
  { userId: 'admin-1', username: 'admin', email: 'admin@club.internal', role: 'SUPER_ADMIN' },
  env.JWT_SECRET,
);

const sampleStudents = [
  {
    id: 'stu-1',
    rollNo: '23A81A1201',
    name: 'Aarav Sharma',
    year: 3,
    section: 'A',
    branch: 'IT',
    status: 'ACTIVE',
  },
  {
    id: 'stu-2',
    rollNo: '23A81A1202',
    name: 'Diya Patel',
    year: 2,
    section: 'B',
    branch: 'IT',
    status: 'ACTIVE',
  },
];

const sampleSubmissions = [
  {
    id: 'sub-1',
    rollNo: '23A81A1201',
    year: 3,
    section: 'A',
    status: 'REVIEWED',
    submittedAt: new Date('2026-09-01T10:00:00.000Z'),
    videoDriveId: 'drive-1',
  },
];

const sampleVideos = [
  {
    studentId: 'stu-1',
    status: 'APPROVED',
    isPublic: true,
    driveFileId: 'drive-vid-1',
  },
  {
    studentId: 'stu-2',
    status: 'CHANGES_REQUESTED',
    isPublic: false,
    driveFileId: null,
  },
];

beforeEach(() => {
  clearAdminRosterIndexCache();
  repoMocks.findAllStudentsForIndex.mockReset().mockResolvedValue(sampleStudents);
  repoMocks.findAllSubmissionsForIndex.mockReset().mockResolvedValue(sampleSubmissions);
  repoMocks.findAllIntroVideosForIndex.mockReset().mockResolvedValue(sampleVideos);
});

describe('Admin student index caching and ETag', () => {
  it('caches the compact roster index and avoids duplicate DB loads', async () => {
    const first = await getAdminStudentIndex('self-introduction-2026');
    const second = await getAdminStudentIndex('self-introduction-2026');

    expect(first).toEqual(second);
    expect(repoMocks.findAllStudentsForIndex).toHaveBeenCalledTimes(1);
    expect(repoMocks.findAllSubmissionsForIndex).toHaveBeenCalledTimes(1);
    expect(repoMocks.findAllIntroVideosForIndex).toHaveBeenCalledTimes(1);

    const parsed = JSON.parse(first.body);
    expect(parsed.data).toHaveLength(2);
    expect(parsed.data[0]).toMatchObject({
      id: 'stu-1',
      rollNo: '23A81A1201',
      hasUploaded: true,
      video: { status: 'APPROVED', isPublic: true },
      submission: { id: 'sub-1', status: 'REVIEWED' },
    });
    expect(parsed.data[0].video).not.toHaveProperty('driveFileId');
    expect(parsed.data[1]).toMatchObject({
      id: 'stu-2',
      hasUploaded: false,
      video: { status: 'CHANGES_REQUESTED', isPublic: false },
      submission: null,
    });
  });

  it('invalidates cache when Student, Submission, or IntroVideo mutates', async () => {
    await getAdminStudentIndex('self-introduction-2026');
    expect(repoMocks.findAllStudentsForIndex).toHaveBeenCalledTimes(1);

    // Triggering registered mutation hook for IntroVideo clears cache
    for (const fn of mutationListeners.get('IntroVideo') ?? []) {
      fn('IntroVideo', 'update');
    }

    await getAdminStudentIndex('self-introduction-2026');
    expect(repoMocks.findAllStudentsForIndex).toHaveBeenCalledTimes(2);
  });

  it('serves GET /admin/api/students/index with ETag and 304 Not Modified', async () => {
    const res1 = await request(app)
      .get('/admin/api/students/index')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res1.status).toBe(200);
    expect(res1.headers['cache-control']).toBe('private, max-age=0, must-revalidate');
    expect(res1.headers.etag).toBeTruthy();
    expect(res1.body.data).toHaveLength(2);

    const res2 = await request(app)
      .get('/admin/api/students/index')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('If-None-Match', res1.headers.etag);

    expect(res2.status).toBe(304);
    expect(repoMocks.findAllStudentsForIndex).toHaveBeenCalledTimes(1);
  });
});
