import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { errorHandler } from '../src/middleware/errorHandler';
import { requireAdminAuth } from '../src/middleware/auth';
import { requireStudentAuth } from '../src/middleware/studentAuth';
import { logger } from '../src/utils/logger';
import { env } from '../src/config/env';
import { requestIdMiddleware } from '../src/middleware/requestId';
import { adminLogout, adminMe } from '../src/modules/auth/auth.controller';
import * as authService from '../src/modules/auth/auth.service';

function buildApp() {
  const app = express();
  app.use(requestIdMiddleware);
  app.use(cookieParser());
  app.get('/admin', requireAdminAuth, (_req, res) => res.json({ ok: true }));
  app.get('/admin/me', requireAdminAuth, adminMe);
  app.post('/admin/logout', adminLogout);
  app.get('/student', requireStudentAuth, (_req, res) => res.json({ ok: true }));
  app.use(errorHandler);
  return app;
}

const app = buildApp();

describe('auth middleware failures use the central error envelope', () => {
  beforeEach(() => {
    vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns UNAUTHORIZED with a generated requestId when the admin cookie is missing', async () => {
    const res = await request(app).get('/admin');

    expect(res.status).toBe(401);
    expect(Object.keys(res.body).sort()).toEqual(['error', 'message', 'requestId']);
    expect(res.body).toMatchObject({
      error: 'UNAUTHORIZED',
      message: 'Admin authentication required. Please log in.',
    });
    expect(res.body.requestId).toMatch(/^req_[0-9a-f]+$/);
    expect(res.headers['x-request-id']).toBe(res.body.requestId);
  });

  it('returns UNAUTHORIZED with a generated requestId when the student cookie is missing', async () => {
    const res = await request(app).get('/student');

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({
      error: 'UNAUTHORIZED',
      message: 'Student authentication required. Please log in.',
    });
    expect(res.body.requestId).toMatch(/^req_[0-9a-f]+$/);
  });

  it('returns INVALID_TOKEN with the caller requestId for a bad admin token', async () => {
    const token = jwt.sign({ userId: 'synthetic-admin' }, 'synthetic_wrong_secret');
    const res = await request(app)
      .get('/admin')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Request-Id', 'req_test_admin_1');

    expect(res.status).toBe(401);
    expect(Object.keys(res.body).sort()).toEqual(['error', 'message', 'requestId']);
    expect(res.body).toMatchObject({
      error: 'INVALID_TOKEN',
      message: 'Your session has expired or is invalid. Please log in again.',
      requestId: 'req_test_admin_1',
    });
    expect(res.headers['x-request-id']).toBe('req_test_admin_1');
  });

  it('returns INVALID_TOKEN with the caller requestId for a bad student token', async () => {
    const token = jwt.sign({ studentId: 'synthetic-student' }, 'synthetic_wrong_secret');
    const res = await request(app)
      .get('/student')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Request-Id', 'req_test_student_1');

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({
      error: 'INVALID_TOKEN',
      message: 'Your session has expired or is invalid. Please log in again.',
      requestId: 'req_test_student_1',
    });
    expect(res.headers['x-request-id']).toBe('req_test_student_1');
  });

  it('rejects an admin-shaped JWT (missing studentId) on requireStudentAuth', async () => {
    const adminShapedToken = jwt.sign(
      { userId: 'adm-1', email: 'elite@sasi.ac.in', role: 'ADMIN' },
      env.STUDENT_JWT_SECRET,
    );
    const res = await request(app)
      .get('/student')
      .set('Authorization', `Bearer ${adminShapedToken}`);

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({
      error: 'INVALID_TOKEN',
      message: 'Your session has expired or is invalid. Please log in again.',
    });
  });

  it('rejects a student-shaped JWT (missing userId) on requireAdminAuth', async () => {
    const studentShapedToken = jwt.sign(
      { studentId: 'stu-1', rollNo: '24K61A1259', name: 'Student' },
      env.JWT_SECRET,
    );
    const res = await request(app)
      .get('/admin')
      .set('Authorization', `Bearer ${studentShapedToken}`);

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({
      error: 'INVALID_TOKEN',
      message: 'Your session has expired or is invalid. Please log in again.',
    });
  });

  it('returns 401 from adminMe when the admin account no longer exists in DB', async () => {
    vi.spyOn(authService, 'getAdminMe').mockResolvedValue(null);
    const token = jwt.sign({ userId: 'deleted-admin', role: 'ADMIN' }, env.JWT_SECRET);

    const res = await request(app)
      .get('/admin/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({
      authenticated: false,
      error: 'UNAUTHORIZED',
    });
  });

  it('clears pc_admin_session with both strict and lax SameSite policies on adminLogout', async () => {
    const res = await request(app).post('/admin/logout');
    expect(res.status).toBe(200);
    const setCookies = (res.headers['set-cookie'] as unknown as string[]) || [];
    expect(setCookies.some((c) => c.includes(`${env.ADMIN_SESSION_COOKIE_NAME}=`) && /SameSite=Strict/i.test(c))).toBe(true);
    expect(setCookies.some((c) => c.includes(`${env.ADMIN_SESSION_COOKIE_NAME}=`) && /SameSite=Lax/i.test(c))).toBe(true);
  });
});
