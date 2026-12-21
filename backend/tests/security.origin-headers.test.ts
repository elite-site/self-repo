import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    student: { findUnique: vi.fn() },
    activityLog: { create: vi.fn().mockResolvedValue({}) },
  },
}));
vi.mock('../src/modules/admin/services/activity.service', () => ({
  ActivityService: { log: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock('../src/modules/auth/sso.service', () => ({
  ssoService: {
    getAuthUrl: vi.fn().mockReturnValue('https://accounts.google.com/o/oauth2/v2/auth?hd=sasi.ac.in'),
    exchangeCode: vi.fn(),
    isAllowed: vi.fn(),
  },
}));

import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';
import { ssoService } from '../src/modules/auth';
import { isAllowedRedirectUrl } from '../src/modules/auth/auth.schemas';
import { processGoogleCallback } from '../src/modules/auth/auth.service';

const ORIGINAL_NODE_ENV = env.NODE_ENV;

describe('SEC-6.1 / SEC-6.3 / SEC-6.8 origin, redirect, and security headers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (env as { NODE_ENV: string }).NODE_ENV = ORIGINAL_NODE_ENV;
    (ssoService.exchangeCode as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      email: 'aakhila251201@sasi.ac.in',
      emailVerified: true,
      domain: 'sasi.ac.in',
      sub: '111',
    });
    (ssoService.isAllowed as unknown as ReturnType<typeof vi.fn>).mockReturnValue(true);
    (prisma.student.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 's1',
      rollNo: '25K61A1201',
      name: 'Akhila',
      email: 'aakhila251201@sasi.ac.in',
    });
  });

  afterEach(() => {
    (env as { NODE_ENV: string }).NODE_ENV = ORIGINAL_NODE_ENV;
  });

  describe('isAllowedRedirectUrl', () => {
    it.each([
      'https://itassociation.vercel.app/login',
      'https://self-repo.vercel.app/login',
      'https://self-intro-portal.vercel.app/events',
      'https://self-repo.onrender.com/events/self-introduction-2026',
      'https://self-e.netlify.app/events/hack-2026?tab=about',
    ])('allows exact allowlisted origin and safe path: %s', (url) => {
      expect(isAllowedRedirectUrl(url)).toBe(true);
    });

    it.each([
      'https://evil.vercel.app/login',
      'https://evil.netlify.app/login',
      'https://evil.onrender.com/login',
      'https://attacker.com/login',
    ])('rejects untrusted / wildcard PaaS origin: %s', (url) => {
      expect(isAllowedRedirectUrl(url)).toBe(false);
    });

    it('rejects localhost and 127.0.0.1 in production, allows them in non-production', () => {
      (env as { NODE_ENV: string }).NODE_ENV = 'test';
      expect(isAllowedRedirectUrl('http://localhost:3000/login')).toBe(true);
      expect(isAllowedRedirectUrl('http://127.0.0.1:5173/events/e1')).toBe(true);

      (env as { NODE_ENV: string }).NODE_ENV = 'production';
      expect(isAllowedRedirectUrl('http://localhost:3000/login')).toBe(false);
      expect(isAllowedRedirectUrl('http://localhost:5173/login')).toBe(false);
      expect(isAllowedRedirectUrl('http://127.0.0.1:5173/login')).toBe(false);
    });

    it.each([
      'https://self-repo.vercel.app/',
      'https://self-repo.vercel.app/admin',
      'https://self-repo.vercel.app/dashboard',
      'https://self-repo.vercel.app/login/extra',
      'https://self-repo.vercel.app/events/',
      'https://self-repo.vercel.app/events/a/b',
      'https://self-repo.vercel.app/events/..',
      'https://self-repo.vercel.app/events/%2e%2e',
      'https://self-repo.vercel.app//login',
      'https://self-repo.vercel.app/\\login',
      'https://user@self-repo.vercel.app/login',
      'javascript:alert(1)',
    ])('rejects disallowed or malformed redirect path: %s', (url) => {
      expect(isAllowedRedirectUrl(url)).toBe(false);
    });
  });

  describe('OAuth callback #token= hash fragment delivery', () => {
    it('delivers token in hash fragment while preserving query params and stripping existing hash', async () => {
      const state = jwt.sign(
        {
          nonce: 'n-hash',
          returnTo: 'https://self-repo.vercel.app/events/hack-2026?tab=register#old-frag',
        },
        env.STUDENT_JWT_SECRET,
        { expiresIn: '10m' }
      );

      const { token, redirectUrl } = await processGoogleCallback('code-1', state);
      expect(redirectUrl).toBe(
        `https://self-repo.vercel.app/events/hack-2026?tab=register#token=${encodeURIComponent(token)}`
      );
      expect(redirectUrl).not.toContain('?token=');
      expect(redirectUrl).not.toContain('&token=');
      expect(redirectUrl).not.toContain('#old-frag');
    });
  });

  describe('CORS strict origin enforcement', () => {
    it('allows explicitly allowlisted origins with credentials', async () => {
      for (const origin of ['https://itassociation.vercel.app', 'https://self-intro-portal.vercel.app']) {
        const res = await request(app)
          .get('/health')
          .set('Origin', origin);

        expect(res.headers['access-control-allow-origin']).toBe(origin);
        expect(res.headers['access-control-allow-credentials']).toBe('true');
      }
    });

    it.each([
      'https://evil.vercel.app',
      'https://evil.netlify.app',
      'https://evil.onrender.com',
    ])('rejects wildcard PaaS origin %s', async (origin) => {
      const res = await request(app).get('/health').set('Origin', origin);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('rejects localhost CORS origin when NODE_ENV is production', async () => {
      (env as { NODE_ENV: string }).NODE_ENV = 'test';
      const devRes = await request(app).get('/health').set('Origin', 'http://localhost:3000');
      expect(devRes.headers['access-control-allow-origin']).toBe('http://localhost:3000');

      (env as { NODE_ENV: string }).NODE_ENV = 'production';
      const prodRes = await request(app).get('/health').set('Origin', 'http://localhost:3000');
      expect(prodRes.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('Express security headers (CSP & clickjacking)', () => {
    it('sets X-Frame-Options DENY and strict CSP without PaaS wildcards', async () => {
      const res = await request(app).get('/health');

      expect(res.headers['x-frame-options']).toBe('DENY');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');

      const csp = res.headers['content-security-policy'];
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).toContain("script-src 'self' https://www.youtube.com");
      expect(csp).toContain("frame-src 'self' https://www.youtube-nocookie.com https://drive.google.com");
      expect(csp).not.toMatch(/netlify\.app|onrender\.com|vercel\.app/);
    });
  });
});
