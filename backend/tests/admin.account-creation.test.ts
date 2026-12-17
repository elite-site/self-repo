import { beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';
import { ActivityService } from '../src/modules/admin/services/activity.service';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    adminUser: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

vi.mock('../src/modules/admin/services/activity.service', () => ({
  ActivityService: {
    log: vi.fn().mockResolvedValue(undefined),
    logNonBlocking: vi.fn(),
  },
}));

const asMock = (fn: unknown) => fn as ReturnType<typeof vi.fn>;

function signRole(role: string, userId = 'actor-1') {
  return jwt.sign(
    { userId, username: `user_${role.toLowerCase()}`, email: `${role.toLowerCase()}@sasi.ac.in`, role },
    env.JWT_SECRET,
    { expiresIn: '1h' },
  );
}

const superAdminToken = signRole('SUPER_ADMIN', 'super-1');
const adminToken = signRole('ADMIN', 'admin-1');
const moderatorToken = signRole('MODERATOR', 'mod-1');
const eventManagerToken = signRole('EVENT_MANAGER', 'em-1');
const teacherToken = signRole('TEACHER', 'teacher-1');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Admin Account Creation & Role Governance (/admin/api/portal/admins)', () => {
  it.each([
    ['ADMIN', adminToken],
    ['MODERATOR', moderatorToken],
    ['EVENT_MANAGER', eventManagerToken],
    ['TEACHER', teacherToken],
  ])('returns 403 FORBIDDEN when %s attempts POST /admin/api/portal/admins', async (_role, token) => {
    const res = await request(app)
      .post('/admin/api/portal/admins')
      .set('Authorization', `Bearer ${token}`)
      .send({
        username: 'new_teacher',
        email: 'new_teacher@sasi.ac.in',
        password: 'StrongPassword123!',
        role: 'TEACHER',
      });

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('FORBIDDEN');
    expect(prisma.adminUser.create).not.toHaveBeenCalled();
  });

  it('returns 403 FORBIDDEN when non-SUPER_ADMIN attempts PUT or DELETE /admin/api/portal/admins/:id', async () => {
    for (const token of [adminToken, teacherToken]) {
      const putRes = await request(app)
        .put('/admin/api/portal/admins/target-1')
        .set('Authorization', `Bearer ${token}`)
        .send({ role: 'ADMIN' });
      expect(putRes.status).toBe(403);

      const delRes = await request(app)
        .delete('/admin/api/portal/admins/target-1')
        .set('Authorization', `Bearer ${token}`);
      expect(delRes.status).toBe(403);
    }

    expect(prisma.adminUser.update).not.toHaveBeenCalled();
    expect(prisma.adminUser.delete).not.toHaveBeenCalled();
  });

  it('returns 201 for SUPER_ADMIN, hashes password with bcrypt, omits passwordHash, and audits creation', async () => {
    asMock(prisma.adminUser.findFirst).mockResolvedValue(null);
    asMock(prisma.adminUser.create).mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'adm-new-1',
      username: data.username,
      email: data.email,
      role: data.role,
      createdAt: new Date('2026-12-17T12:00:00.000Z'),
    }));

    const rawPassword = 'TeacherSecurePass!2026';
    const res = await request(app)
      .post('/admin/api/portal/admins')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        username: '  prof_meera  ',
        email: '  Prof.Meera@SASI.AC.IN ',
        password: rawPassword,
        role: 'TEACHER',
      });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: 'adm-new-1',
      username: 'prof_meera',
      email: 'prof.meera@sasi.ac.in',
      role: 'TEACHER',
      createdAt: '2026-12-17T12:00:00.000Z',
    });
    expect(res.body).not.toHaveProperty('passwordHash');
    expect(res.body).not.toHaveProperty('password');

    expect(prisma.adminUser.create).toHaveBeenCalledTimes(1);
    const createArgs = asMock(prisma.adminUser.create).mock.calls[0][0];
    expect(createArgs.select).toEqual({
      id: true,
      username: true,
      email: true,
      role: true,
      createdAt: true,
    });
    expect(createArgs.data.passwordHash).toBeDefined();
    expect(createArgs.data.passwordHash).not.toBe(rawPassword);
    expect(await bcrypt.compare(rawPassword, createArgs.data.passwordHash)).toBe(true);

    expect(ActivityService.log).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'ROLES',
        action: 'ADMIN_ACCOUNT_CREATED',
        userEmail: 'super_admin@sasi.ac.in',
        applicantName: 'user_super_admin',
        status: 'SUCCESS',
      }),
    );
  });

  it('rejects missing or invalid fields with 400 VALIDATION_ERROR', async () => {
    const invalidPayloads = [
      { username: 'ab', email: 'good@sasi.ac.in', password: 'Password123!', role: 'TEACHER' },
      { username: 'good_user', email: 'not-an-email', password: 'Password123!', role: 'TEACHER' },
      { username: 'good_user', email: 'good@sasi.ac.in', password: 'short', role: 'TEACHER' },
      { username: 'good_user', email: 'good@sasi.ac.in', password: 'Password123!', role: 'OWNER' },
      {
        username: 'good_user',
        email: 'good@sasi.ac.in',
        password: 'Password123!',
        role: 'TEACHER',
        passwordHash: '$2a$12$raw',
      },
      {},
    ];

    for (const payload of invalidPayloads) {
      const res = await request(app)
        .post('/admin/api/portal/admins')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    }

    expect(prisma.adminUser.create).not.toHaveBeenCalled();
  });

  it('returns 409 CONFLICT when username or email already exists', async () => {
    asMock(prisma.adminUser.findFirst).mockResolvedValue({
      id: 'existing-1',
      username: 'prof_meera',
      email: 'prof.meera@sasi.ac.in',
      role: 'TEACHER',
      createdAt: new Date(),
    });

    const res = await request(app)
      .post('/admin/api/portal/admins')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        username: 'prof_meera',
        email: 'prof.meera@sasi.ac.in',
        password: 'TeacherSecurePass!2026',
        role: 'TEACHER',
      });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe('CONFLICT');
    expect(prisma.adminUser.create).not.toHaveBeenCalled();
  });

  it('maps Prisma P2002 unique constraint race to 409 CONFLICT', async () => {
    asMock(prisma.adminUser.findFirst).mockResolvedValue(null);
    asMock(prisma.adminUser.create).mockRejectedValue({ code: 'P2002' });

    const res = await request(app)
      .post('/admin/api/portal/admins')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        username: 'race_user',
        email: 'race@sasi.ac.in',
        password: 'TeacherSecurePass!2026',
        role: 'TEACHER',
      });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe('CONFLICT');
  });
});
