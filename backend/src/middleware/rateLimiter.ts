import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { STUDENT_SESSION_COOKIE_NAME, StudentJwtPayload } from './studentAuth';

/**
 * Identify client by authenticated student ID / admin user ID if present,
 * falling back to IP address. This prevents 200+ students on campus Wi-Fi
 * (sharing a single public NAT IP) from exhausting shared rate limits.
 */
export function getClientIdentity(req: any): string {
  // If request has already been authenticated by middleware
  if (req.student?.studentId) {
    return `student_${req.student.studentId}`;
  }
  const adminId = req.adminUser?.id || req.adminUser?.userId || req.user?.userId || req.user?.id;
  if (adminId) {
    return `user_${adminId}`;
  }

  // Pre-auth inspection: verify token signature from session cookie or Authorization header
  // so forged Bearer tokens cannot evade IP-based rate limits.
  const token =
    req.cookies?.[STUDENT_SESSION_COOKIE_NAME] ||
    req.cookies?.[env.ADMIN_SESSION_COOKIE_NAME] ||
    (req.headers?.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : null);

  if (token) {
    const secrets = [env.STUDENT_JWT_SECRET, env.JWT_SECRET].filter(
      (s, i, arr): s is string => Boolean(s) && arr.indexOf(s) === i,
    );
    for (const secret of secrets) {
      try {
        const verified = jwt.verify(token, secret) as (StudentJwtPayload & { userId?: string; id?: string });
        if (verified?.studentId) {
          return `student_${verified.studentId}`;
        }
        const verifiedUserId = verified?.userId || verified?.id;
        if (verifiedUserId) {
          return `user_${verifiedUserId}`;
        }
      } catch {
        // Try next configured secret, otherwise fall back to IP
      }
    }
  }

  const forwarded = req.headers?.['x-forwarded-for'];
  const ip = typeof forwarded === 'string'
    ? forwarded.split(',')[0].trim()
    : (req.ip || req.socket?.remoteAddress || 'unknown');
  return `ip_${ip}`;
}

/**
 * General API rate limiter — applied to /api routes.
 * Keyed per authenticated user/student (falling back to IP).
 * 1,000 requests per 5 min per client gives plenty of headroom for
 * active dashboard polling while protecting against runaway scripts.
 */
export const generalApiRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIdentity(req),
  skip: (req) =>
    req.path === '/health' ||
    req.path === '/ready' ||
    req.originalUrl?.includes('/health') ||
    req.originalUrl?.includes('/ready'),
  message: {
    error: 'TOO_MANY_REQUESTS',
    message: 'Too many requests. Please slow down and try again shortly.',
  },
});

/**
 * Admin API limiter.
 *
 * Every admin list/dashboard read fans out into aggregate queries, and none of
 * the admin routers inherit the student-facing `/api` limiter. A ceiling here
 * keeps a runaway refetch loop or a few open tabs from saturating the shared
 * connection pool and starving student traffic. Sized for real admin work
 * (tables, thumbnails, exports) while still catching a loop.
 */
export const adminApiRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 1500,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIdentity(req),
  message: {
    error: 'RATE_LIMITED',
    message: 'Too many admin requests. Please wait a moment before trying again.',
  },
});

/**
 * Video / file upload submission limiter:
 * Keyed per student so that multiple students uploading from a single campus lab
 * or Wi-Fi IP do not collide with each other. 10 attempts per minute per student.
 */
export const submissionRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIdentity(req),
  message: {
    error: 'TOO_MANY_REQUESTS',
    message: 'Too many upload attempts. Please wait a minute before trying again.',
  },
});

/**
 * Video playback request and heartbeat limiter.
 * Allows regular playback, cache polling, tab switches, and heartbeats while
 * guarding against presigned URL flooding.
 * 180 requests per minute per authenticated student.
 */
export const videoPlaybackRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIdentity(req),
  message: {
    error: 'TOO_MANY_REQUESTS',
    message: 'Too many video playback requests. Please wait a moment before trying again.',
  },
});

// Admin login: strict brute-force guard
export const adminLoginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'TOO_MANY_LOGIN_ATTEMPTS',
    message: 'Too many login attempts. Please wait 15 minutes before trying again.',
  },
});

/**
 * Student SSO login: generous limit with skipSuccessfulRequests.
 * In a college auditorium, 200+ students on campus Wi-Fi all log in simultaneously.
 * Only failed attempts count toward throttling; successful auth is not penalized.
 */
export const studentLoginRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    error: 'TOO_MANY_LOGIN_ATTEMPTS',
    message: 'Too many login attempts from this network. Please wait a few minutes before trying again.',
  },
});

/**
 * Portal-wide search rate limiter (SEC-6).
 * Keyed per authenticated student so campus NAT traffic does not collide.
 * 60 search requests per minute gives ample headroom for debounced typing.
 */
export const searchRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIdentity(req),
  message: {
    error: 'RATE_LIMITED',
    message: 'Too many search requests. Please wait a moment before trying again.',
  },
});
