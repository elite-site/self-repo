import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    student: { findUnique: vi.fn() },
    githubOAuthState: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    githubAccount: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    githubSyncLog: {
      create: vi.fn(),
    },
  },
}));

vi.mock('../src/modules/github/services/github.sync.service', () => ({
  githubSyncService: {
    queueSync: vi.fn().mockResolvedValue(undefined),
  },
  GithubSyncCooldownError: class extends Error {},
  GithubSyncDailyCapError: class extends Error {},
}));

import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';

const mock = (fn: unknown) => fn as unknown as ReturnType<typeof vi.fn>;

const STUDENT = {
  studentId: 'stud_gh_return',
  rollNo: '24XX1A1299',
  name: 'Synthetic Tester',
  email: 'synth@sasi.ac.in',
};

const TOKEN = jwt.sign(STUDENT, env.STUDENT_JWT_SECRET);
const ORIGINAL_FLAG = env.FEATURE_GITHUB_PORTFOLIO;

describe('GitHub OAuth returnTo allowlist & callback redirect', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (env as any).FEATURE_GITHUB_PORTFOLIO = true;
    mock(prisma.student.findUnique).mockResolvedValue({
      id: STUDENT.studentId,
      rollNo: STUDENT.rollNo,
      name: STUDENT.name,
    });
    mock(prisma.githubOAuthState.create).mockResolvedValue({ id: 'oauth_1' });
  });

  afterEach(() => {
    (env as any).FEATURE_GITHUB_PORTFOLIO = ORIGINAL_FLAG;
    vi.unstubAllGlobals();
  });

  it('accepts returnTo=/onboarding and persists it on GithubOAuthState', async () => {
    const res = await request(app)
      .post('/api/student/github/connect')
      .set('Cookie', `pc_student_session=${TOKEN}`)
      .send({ returnTo: '/onboarding' });

    expect(res.status).toBe(200);
    expect(res.body.url).toContain('https://github.com/login/oauth/authorize');
    expect(mock(prisma.githubOAuthState.create)).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          studentId: STUDENT.studentId,
          returnTo: '/onboarding',
        }),
      })
    );
  });

  it('defaults returnTo to /github when omitted', async () => {
    const res = await request(app)
      .post('/api/student/github/connect')
      .set('Cookie', `pc_student_session=${TOKEN}`)
      .send({});

    expect(res.status).toBe(200);
    expect(mock(prisma.githubOAuthState.create)).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          returnTo: '/github',
        }),
      })
    );
  });

  it.each([
    'https://evil.com',
    '//evil.com',
    '/admin',
    '/onboarding?evil=1',
    'javascript:alert(1)',
  ])('rejects open-redirect returnTo payload %s with 400', async (badReturnTo) => {
    const res = await request(app)
      .post('/api/student/github/connect')
      .set('Cookie', `pc_student_session=${TOKEN}`)
      .send({ returnTo: badReturnTo });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('ONBOARDING_INVALID_RETURN_URL');
    expect(res.body.requestId).toBeTruthy();
    expect(mock(prisma.githubOAuthState.create)).not.toHaveBeenCalled();
  });

  it('redirects to /onboarding?step=1&connected=1 when callback state has returnTo=/onboarding', async () => {
    const future = new Date(Date.now() + 60_000);
    mock(prisma.githubOAuthState.findUnique).mockResolvedValue({
      id: 'state_1',
      studentId: STUDENT.studentId,
      state: 'valid_state_1',
      codeVerifier: 'verifier_1',
      expiresAt: future,
      usedAt: null,
      returnTo: '/onboarding',
    });
    mock(prisma.githubOAuthState.update).mockResolvedValue({ id: 'state_1' });
    mock(prisma.githubAccount.findUnique).mockResolvedValue(null);
    mock(prisma.githubAccount.upsert).mockResolvedValue({
      id: 'gh_acc_1',
      login: 'synth-gh',
      avatarUrl: null,
      githubUserId: BigInt(9999),
    });

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: 'gho_ephemeral' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ id: 9999, login: 'synth-gh', avatar_url: null }),
        })
    );

    const res = await request(app)
      .get('/api/student/github/callback?code=abc&state=valid_state_1')
      .set('Cookie', `pc_student_session=${TOKEN}`);

    expect(res.status).toBe(302);
    const expectedOrigin = env.STUDENT_APP_LOGIN_URL.replace(/\/login\/?$/, '');
    expect(res.headers.location).toBe(`${expectedOrigin}/onboarding?step=1&connected=1`);
  });

  it('redirects OAuth denial errors back to onboarding step=1 when state returnTo=/onboarding', async () => {
    mock(prisma.githubOAuthState.findUnique).mockResolvedValue({
      id: 'state_2',
      studentId: STUDENT.studentId,
      state: 'valid_state_2',
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      returnTo: '/onboarding',
    });

    const res = await request(app)
      .get('/api/student/github/callback?error=access_denied&state=valid_state_2');

    expect(res.status).toBe(302);
    const expectedOrigin = env.STUDENT_APP_LOGIN_URL.replace(/\/login\/?$/, '');
    expect(res.headers.location).toBe(`${expectedOrigin}/onboarding?step=1&error=access_denied`);
  });

  it('never leaks an open redirect even if a stored state record has an unexpected returnTo', async () => {
    mock(prisma.githubOAuthState.findUnique).mockResolvedValue({
      id: 'state_3',
      studentId: STUDENT.studentId,
      state: 'tampered_state',
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      returnTo: 'https://evil.com',
    });

    const res = await request(app)
      .get('/api/student/github/callback?error=access_denied&state=tampered_state');

    expect(res.status).toBe(302);
    const expectedOrigin = env.STUDENT_APP_LOGIN_URL.replace(/\/login\/?$/, '');
    expect(res.headers.location).toBe(`${expectedOrigin}/github?error=access_denied`);
  });
});
