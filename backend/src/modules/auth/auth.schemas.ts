import { env } from '../../config/env';
import { AppError } from '../../utils/appError';

const LOOPBACK_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
const ANY_LOOPBACK_HOST_RE = /^(localhost|127\.0\.0\.1|\[::1\])$/i;
const ALLOWED_RETURN_PATH_RE = /^\/(?:login|events(?:\/[A-Za-z0-9][A-Za-z0-9._-]*)?)$/;

export function isAllowedRedirectUrl(candidateUrl: string): boolean {
  if (typeof candidateUrl !== 'string') {
    return false;
  }

  const trimmed = candidateUrl.trim();
  if (!trimmed || trimmed.includes('\\')) {
    return false;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) {
      return false;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }

    const origin = parsed.origin.trim().replace(/\/$/, '');
    const isLoopbackHost = ANY_LOOPBACK_HOST_RE.test(parsed.hostname);

    const originAllowed = isLoopbackHost
      ? env.NODE_ENV !== 'production' && LOOPBACK_ORIGIN_RE.test(origin)
      : env.ALLOWED_ORIGINS.includes(origin);

    if (!originAllowed) {
      return false;
    }

    if (parsed.pathname.includes('//') || parsed.pathname.includes('..')) {
      return false;
    }

    return ALLOWED_RETURN_PATH_RE.test(parsed.pathname);
  } catch {
    // Malformed URL
  }
  return false;
}

export function validateCallbackQuery(code?: unknown, state?: unknown): { code: string; state: string } {
  if (!state || typeof state !== 'string') {
    throw new AppError('INVALID_STATE', 'State mismatch or expired. Try signing in again.', 400, 'auth.schema:validateCallbackQuery');
  }
  if (!code || typeof code !== 'string') {
    throw new AppError('MISSING_CODE', 'No authorization code returned.', 400, 'auth.schema:validateCallbackQuery');
  }
  return { code, state };
}
