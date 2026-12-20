import { beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';
import { clearAdminRoleGuardCache } from '../src/middleware/adminRoleGuard';
import { clearModerationQueueCache } from '../src/modules/moderation/moderation.service';
import { clearAdminStatsCaches } from '../src/modules/admin/services/stats.service';
import { clearAdminRosterIndexCache } from '../src/modules/admin/services/roster.service';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    $queryRaw: vi.fn(),
    adminUser: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    introVideo: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
    resume: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), delete: vi.fn(), count: vi.fn() },
    certificate: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), delete: vi.fn(), count: vi.fn() },
    achievement: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), delete: vi.fn(), count: vi.fn() },
    project: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), delete: vi.fn(), count: vi.fn() },
    submission: {
      count: vi.fn(),
      groupBy: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    student: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    studentProfile: { count: vi.fn() },
    event: { count: vi.fn() },
    eventRegistration: { count: vi.fn() },
    votingCampaign: { count: vi.fn() },
    vote: { count: vi.fn() },
    notification: { create: vi.fn() },
    activityLog: { create: vi.fn() },
  },
}));

const asMock = (fn: unknown) => fn as ReturnType<typeof vi.fn>;

const teacherToken = jwt.sign(
  { userId: 'teacher-1', username: 'prof_anita', email: 'anita@sasi.ac.in', role: 'TEACHER' },
  env.JWT_SECRET,
  { expiresIn: '1h' },
);

const superAdminToken = jwt.sign(
  { userId: 'super-1', username: 'superadmin', email: 'super@sasi.ac.in', role: 'SUPER_ADMIN' },
  env.JWT_SECRET,
  { expiresIn: '1h' },
);

function withToken<T extends { set(field: string, value: string): T }>(req: T, token: string): T {
  return req.set('Authorization', `Bearer ${token}`);
}

beforeEach(() => {
  vi.clearAllMocks();
  clearAdminRoleGuardCache();
  clearModerationQueueCache();
  clearAdminStatsCaches();
  clearAdminRosterIndexCache();
  env.FEATURE_LEARNINGHUB = true;
  env.FEATURE_CODECHEF = true;
});

describe('Admin login & /admin/me role propagation', () => {
  it('embeds role in adminLogin JWT and response user payload', async () => {
    const passwordHash = await bcrypt.hash('StrongPass123!', 10);
    asMock(prisma.adminUser.findFirst).mockResolvedValue({
      id: 'teacher-99',
      username: 'prof_ravi',
      email: 'ravi@sasi.ac.in',
      passwordHash,
      role: 'TEACHER',
    });

    const res = await request(app)
      .post('/admin/login')
      .send({ username: 'prof_ravi', password: 'StrongPass123!' });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      user: {
        id: 'teacher-99',
        username: 'prof_ravi',
        email: 'ravi@sasi.ac.in',
        role: 'TEACHER',
      },
    });

    const setCookieHeader = res.headers['set-cookie']?.[0] || '';
    const cookieMatch = setCookieHeader.match(new RegExp(`${env.ADMIN_SESSION_COOKIE_NAME}=([^;]+)`));
    expect(cookieMatch).toBeTruthy();
    const decoded = jwt.verify(cookieMatch![1], env.JWT_SECRET) as Record<string, unknown>;
    expect(decoded.role).toBe('TEACHER');
  });

  it('returns role on GET /admin/me from DB and on DB fallback', async () => {
    asMock(prisma.adminUser.findUnique).mockResolvedValueOnce({
      id: 'teacher-1',
      email: 'anita@sasi.ac.in',
      username: 'prof_anita',
      role: 'TEACHER',
      roleAssignments: [],
    });

    const dbRes = await withToken(request(app).get('/admin/me'), teacherToken);
    expect(dbRes.status).toBe(200);
    expect(dbRes.body).toMatchObject({
      authenticated: true,
      user: { id: 'teacher-1', role: 'TEACHER', username: 'prof_anita' },
    });

    asMock(prisma.adminUser.findUnique).mockRejectedValueOnce(new Error('db blip'));
    const fallbackRes = await withToken(request(app).get('/admin/me'), teacherToken);
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.body).toMatchObject({
      authenticated: true,
      user: { userId: 'teacher-1', role: 'TEACHER' },
    });
  });

  it('resolves legacy JWT without role claim via prisma.adminUser fallback', async () => {
    const legacyTeacherToken = jwt.sign(
      { userId: 'legacy-teacher', username: 'legacy_t' },
      env.JWT_SECRET,
      { expiresIn: '1h' },
    );
    asMock(prisma.adminUser.findUnique).mockResolvedValue({ role: 'TEACHER' });

    const res = await withToken(request(app).get('/admin/api/portal/settings'), legacyTeacherToken);

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('FORBIDDEN');
    expect(prisma.adminUser.findUnique).toHaveBeenCalledWith({
      where: { id: 'legacy-teacher' },
      select: { role: true },
    });
  });
});

describe('TEACHER RBAC boundary — 403 Forbidden routes', () => {
  const blockedRoutes: Array<{
    method: 'get' | 'post' | 'put' | 'patch' | 'delete';
    path: string;
    body?: Record<string, unknown>;
  }> = [
    { method: 'get', path: '/admin/api/portal/settings' },
    { method: 'put', path: '/admin/api/portal/settings', body: { siteName: 'X' } },
    { method: 'get', path: '/admin/api/portal/roles' },
    { method: 'get', path: '/admin/api/portal/admins' },
    { method: 'post', path: '/admin/api/portal/admins', body: { username: 'x' } },
    { method: 'get', path: '/admin/api/storage' },
    { method: 'post', path: '/admin/api/storage/clear-cache' },
    { method: 'get', path: '/admin/api/email/automations' },
    { method: 'get', path: '/admin/api/email/history' },
    { method: 'delete', path: '/admin/api/moderation/videos/vid-1' },
    { method: 'delete', path: '/admin/api/submissions/sub-1' },
    { method: 'delete', path: '/admin/api/submissions/sub-1/video' },
    { method: 'get', path: '/admin/api/submissions/export' },
    { method: 'get', path: '/admin/api/export/excel' },
    { method: 'get', path: '/admin/api/students/export' },
    { method: 'post', path: '/admin/api/portal/events', body: { name: 'Hack' } },
    { method: 'get', path: '/admin/api/events' },
    { method: 'post', path: '/admin/api/voting', body: { title: 'Poll' } },
    { method: 'post', path: '/admin/api/announcements', body: { title: 'Notice' } },
    { method: 'get', path: '/admin/api/portal/analytics' },
    { method: 'get', path: '/admin/api/activity-logs' },
    { method: 'get', path: '/admin/api/activity-logs/export' },
    { method: 'get', path: '/admin/api/portal/github/projects' },
    { method: 'get', path: '/admin/api/resources' },
    { method: 'get', path: '/admin/api/learning/courses' },
    { method: 'get', path: '/admin/api/codechef/students' },
    { method: 'get', path: '/admin/api/video-cache' },
    { method: 'get', path: '/admin/api/resume/jobs' },
    { method: 'post', path: '/admin/api/academic-year/promote' },
    { method: 'put', path: '/admin/api/portal/students/stu-1/status', body: { isPublic: true } },
    { method: 'delete', path: '/admin/api/portal/students/stu-1/items/projects/proj-1' },
  ];

  it.each(blockedRoutes)('returns 403 FORBIDDEN for TEACHER on $method $path', async ({ method, path, body }) => {
    const req = withToken((request(app) as any)[method](path), teacherToken);
    const res = body ? await req.send(body) : await req;

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('FORBIDDEN');
  });
});

describe('TEACHER RBAC boundary — 200 Allowed reviewer routes', () => {
  it('allows GET /admin/api/stats and always attaches Cache-Control header', async () => {
    asMock(prisma.submission.count).mockResolvedValue(4);
    asMock(prisma.submission.groupBy).mockResolvedValue([]);
    asMock(prisma.$queryRaw).mockResolvedValue([]);
    asMock(prisma.student.count).mockResolvedValue(10);
    asMock(prisma.studentProfile.count).mockResolvedValue(8);
    asMock(prisma.project.count).mockResolvedValue(2);
    asMock(prisma.achievement.count).mockResolvedValue(1);
    asMock(prisma.certificate.count).mockResolvedValue(1);
    asMock(prisma.resume.count).mockResolvedValue(3);
    asMock(prisma.event.count).mockResolvedValue(1);
    asMock(prisma.eventRegistration.count).mockResolvedValue(5);
    asMock(prisma.votingCampaign.count).mockResolvedValue(0);
    asMock(prisma.vote.count).mockResolvedValue(0);

    const firstRes = await withToken(request(app).get('/admin/api/stats'), teacherToken);
    expect(firstRes.status).toBe(200);
    expect(firstRes.headers['cache-control']).toBe('private, max-age=30, must-revalidate');

    const secondRes = await withToken(request(app).get('/admin/api/stats'), teacherToken);
    expect(secondRes.status).toBe(200);
    expect(secondRes.headers['cache-control']).toBe('private, max-age=30, must-revalidate');
  });

  it('allows GET /admin/api/moderation', async () => {
    asMock(prisma.introVideo.findMany).mockResolvedValue([]);
    asMock(prisma.resume.findMany).mockResolvedValue([]);
    asMock(prisma.achievement.findMany).mockResolvedValue([]);
    asMock(prisma.certificate.findMany).mockResolvedValue([]);
    asMock(prisma.project.findMany).mockResolvedValue([]);

    const res = await withToken(request(app).get('/admin/api/moderation'), teacherToken);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], total: 0, page: 1, limit: 50, totalPages: 1 });
  });

  it('allows POST /admin/api/portal/moderation/:type/:id/approve', async () => {
    asMock(prisma.introVideo.update).mockResolvedValue({
      id: 'vid-1',
      status: 'APPROVED',
      isPublic: true,
    });
    asMock(prisma.introVideo.findUnique).mockResolvedValue({
      id: 'vid-1',
      student: { id: 'stu-1', name: 'Aarav', rollNo: '23K61A1201' },
    });

    const res = await withToken(
      request(app).post('/admin/api/portal/moderation/videos/vid-1/approve').send({ reason: 'Clear audio' }),
      teacherToken,
    );
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('allows PATCH /admin/api/moderation/:type/:id', async () => {
    asMock(prisma.resume.findUnique).mockResolvedValue({
      id: 'res-1',
      status: 'PENDING',
      isPublic: false,
      driveFileId: null,
    });
    asMock(prisma.resume.update).mockResolvedValue({
      id: 'res-1',
      status: 'APPROVED',
      isPublic: false,
    });

    const res = await withToken(
      request(app).patch('/admin/api/moderation/resumes/res-1').send({ decision: 'APPROVED' }),
      teacherToken,
    );
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('allows GET /admin/api/submissions and PATCH /admin/api/submissions/:id/rating', async () => {
    asMock(prisma.submission.count).mockResolvedValue(1);
    asMock(prisma.submission.findMany).mockResolvedValue([
      { id: 'sub-1', rollNo: '23K61A1201', name: 'Aarav', status: 'SUBMITTED' },
    ]);

    const listRes = await withToken(request(app).get('/admin/api/submissions'), teacherToken);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    asMock(prisma.submission.update).mockResolvedValue({
      id: 'sub-1',
      eventId: 'self-introduction-2026',
      name: 'Aarav',
      email: 'aarav@sasi.ac.in',
      rating: 'GOOD',
    });

    const rateRes = await withToken(
      request(app).patch('/admin/api/submissions/sub-1/rating').send({ rating: 'GOOD' }),
      teacherToken,
    );
    expect(rateRes.status).toBe(200);
    expect(rateRes.body.success).toBe(true);
  });

  it('allows read-only student roster and portal student detail', async () => {
    asMock(prisma.student.count).mockResolvedValue(0);
    asMock(prisma.student.findMany).mockResolvedValue([]);
    asMock(prisma.submission.findMany).mockResolvedValue([]);
    asMock(prisma.introVideo.findMany).mockResolvedValue([]);

    const rosterRes = await withToken(request(app).get('/admin/api/students'), teacherToken);
    expect(rosterRes.status).toBe(200);

    const indexRes = await withToken(request(app).get('/admin/api/students/index'), teacherToken);
    expect(indexRes.status).toBe(200);
    expect(indexRes.body.data).toEqual([]);

    asMock(prisma.student.findUnique).mockResolvedValue({
      id: 'stu-1',
      rollNo: '23K61A1201',
      name: 'Aarav',
      year: 3,
      section: 'A',
      branch: 'IT',
      profile: null,
      projects: [],
      achievements: [],
      certificates: [],
      introVideos: [],
      resumes: [],
      registrations: [],
      githubAccount: null,
      githubRepos: [],
      githubSkills: [],
    });

    const detailRes = await withToken(request(app).get('/admin/api/portal/students/stu-1'), teacherToken);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.id).toBe('stu-1');
  });

  it('still allows SUPER_ADMIN to access routes blocked for TEACHER', async () => {
    asMock(prisma.adminUser.findUnique).mockResolvedValue({
      id: 'super-1',
      role: 'SUPER_ADMIN',
    });
    asMock(prisma.project.findUnique).mockResolvedValue({
      id: 'proj-1',
      status: 'PENDING',
      isPublic: false,
    });
    asMock(prisma.project.delete).mockResolvedValue({ id: 'proj-1' });

    const res = await withToken(
      request(app).delete('/admin/api/moderation/projects/proj-1'),
      superAdminToken,
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true });
  });
});
