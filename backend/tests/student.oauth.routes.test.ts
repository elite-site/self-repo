import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';
import { ssoService } from '../src/modules/auth';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    student: { findUnique: vi.fn() },
    adminUser: { findFirst: vi.fn() },
    activityLog: { create: vi.fn().mockResolvedValue({}) },
  },
}));
vi.mock('../src/modules/admin/services/activity.service', () => ({
  ActivityService: { log: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock('../src/modules/auth/sso.service', () => ({
  ssoService: {
    getAuthUrl: vi.fn().mockReturnValue('https://accounts.google.com/o/oauth2/v2/auth?hd=sasi.ac.in&x=1'),
    exchangeCode: vi.fn(),
    isAllowed: vi.fn(),
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  (ssoService.exchangeCode as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
    email: 'aakhila251201@sasi.ac.in',
    emailVerified: true,
    domain: 'sasi.ac.in',
    sub: '111',
  });
  (ssoService.isAllowed as unknown as ReturnType<typeof vi.fn>).mockReturnValue(true);
  (prisma.adminUser.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);
  (prisma.student.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
    id: 's1',
    rollNo: '25K61A1201',
    name: 'Akhila',
    email: 'aakhila251201@sasi.ac.in',
  });
});

const goodState = jwt.sign({ nonce: 'n1' }, env.STUDENT_JWT_SECRET, { expiresIn: '10m' });

describe('student google oauth', () => {
  it('authorize redirects to the Google consent URL with a signed state', async () => {
    const res = await request(app).get('/api/student/google/authorize');
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/accounts\.google\.com/);
    expect(res.headers.location).toContain('state=');
    const state = /[?&]state=([^&]+)/.exec(res.headers.location)?.[1];
    expect(state).toBeTruthy();
    expect(() => jwt.verify(state!, env.STUDENT_JWT_SECRET)).not.toThrow();
  });

  it('callback redirects to the student app with an httpOnly session cookie', async () => {
    const res = await request(app)
      .get('/api/student/google/callback')
      .query({ code: 'c1', state: goodState });
    expect(res.status).toBe(302);
    const setCookie = res.headers['set-cookie'] as unknown as string[] | undefined;
    expect(setCookie).toBeDefined();
    expect(setCookie!.some((c) => c.includes('pc_student_session='))).toBe(true);
    expect(setCookie!.some((c) => c.includes('HttpOnly'))).toBe(true);
    expect(res.headers.location).toMatch(/#token=/);
    expect(prisma.student.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: 'aakhila251201@sasi.ac.in' } })
    );
  });

  it('callback redirects admin/sub-admin emails to /admin/dashboard with admin session cookie', async () => {
    (ssoService.exchangeCode as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      email: 'elite@sasi.ac.in',
      emailVerified: true,
      domain: 'sasi.ac.in',
      sub: 'admin-sub-1',
    });
    (prisma.adminUser.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'adm-1',
      email: 'elite@sasi.ac.in',
      username: 'elite',
      role: 'SUPER_ADMIN',
    });

    const res = await request(app)
      .get('/api/student/google/callback')
      .query({ code: 'c1', state: goodState });

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/admin/dashboard');
    const setCookie = res.headers['set-cookie'] as unknown as string[] | undefined;
    expect(setCookie).toBeDefined();
    expect(setCookie!.some((c) => c.includes(`${env.ADMIN_SESSION_COOKIE_NAME}=`))).toBe(true);
    expect(prisma.student.findUnique).not.toHaveBeenCalled();
  });

  it('callback redirects admin/sub-admin emails to the allowed Vercel origin /admin/dashboard#token=...', async () => {
    (ssoService.exchangeCode as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      email: 'elite@sasi.ac.in',
      emailVerified: true,
      domain: 'sasi.ac.in',
      sub: 'admin-sub-1',
    });
    (prisma.adminUser.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'adm-1',
      email: 'elite@sasi.ac.in',
      username: 'elite',
      role: 'SUPER_ADMIN',
    });
    const vercelState = jwt.sign(
      { nonce: 'n-admin', returnTo: 'https://self-repo.vercel.app/login' },
      env.STUDENT_JWT_SECRET,
      { expiresIn: '10m' },
    );

    const res = await request(app)
      .get('/api/student/google/callback')
      .query({ code: 'c1', state: vercelState });

    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/^https:\/\/self-repo\.vercel\.app\/admin\/dashboard#token=/);
  });

  it('403s when the college email is not in the roster', async () => {
    (prisma.student.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const res = await request(app)
      .get('/api/student/google/callback')
      .query({ code: 'c1', state: goodState });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('EMAIL_NOT_REGISTERED');
  });

  it('403s for a non-college domain', async () => {
    (ssoService.isAllowed as unknown as ReturnType<typeof vi.fn>).mockReturnValue(false);
    const res = await request(app)
      .get('/api/student/google/callback')
      .query({ code: 'c1', state: goodState });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('DOMAIN_FORBIDDEN');
  });

  it('handles duplicate consecutive slashes in URL path gracefully', async () => {
    const res = await request(app).get('/api//student/google/authorize');
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/accounts\.google\.com/);
  });

  it('accepts and preserves safe return_to origin (like Vercel) in signed state', async () => {
    const vercelReturn = 'https://self-repo.vercel.app/login';
    const res = await request(app)
      .get('/api/student/google/authorize')
      .query({ return_to: vercelReturn });
    expect(res.status).toBe(302);
    const state = /[?&]state=([^&]+)/.exec(res.headers.location)?.[1];
    expect(state).toBeTruthy();
    const decoded = jwt.verify(state!, env.STUDENT_JWT_SECRET) as any;
    expect(decoded.returnTo).toBe(vercelReturn);
  });

  it('callback redirects to vercel return_to URL when present in verified state', async () => {
    const vercelState = jwt.sign(
      { nonce: 'n2', returnTo: 'https://self-repo.vercel.app/login' },
      env.STUDENT_JWT_SECRET,
      { expiresIn: '10m' }
    );
    const res = await request(app)
      .get('/api/student/google/callback')
      .query({ code: 'c1', state: vercelState });
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/^https:\/\/self-repo\.vercel\.app\/login#token=/);
  });

  it('callback ignores malicious return_to and falls back to STUDENT_APP_LOGIN_URL', async () => {
    const evilState = jwt.sign(
      { nonce: 'n3', returnTo: 'https://evil-phishing.com/login' },
      env.STUDENT_JWT_SECRET,
      { expiresIn: '10m' }
    );
    const res = await request(app)
      .get('/api/student/google/callback')
      .query({ code: 'c1', state: evilState });
    expect(res.status).toBe(302);
    expect(res.headers.location).not.toContain('evil-phishing.com');
    expect(res.headers.location).toContain(env.STUDENT_APP_LOGIN_URL);
  });

  it('rejects an invalid/expired state', async () => {
    const res = await request(app)
      .get('/api/student/google/callback')
      .query({ code: 'c1', state: 'not-a-real-state' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('INVALID_STATE');
  });
});
