import { logger } from '../../../utils/logger';

export interface DriveRetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  label?: string;
}

const RETRYABLE_HTTP_STATUSES = new Set([429, 500, 502, 503]);
const RETRYABLE_NETWORK_CODES = new Set(['ECONNRESET', 'ETIMEDOUT']);

function extractStatusCode(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const e = err as Record<string, unknown>;

  const candidates = [
    e.status,
    (e.response as Record<string, unknown> | undefined)?.status,
    (e.cause as Record<string, unknown> | undefined)?.status,
    typeof e.code === 'number' ? e.code : typeof e.code === 'string' && /^\d{3}$/.test(e.code) ? Number(e.code) : undefined,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      return candidate;
    }
  }
  return null;
}

function extractNetworkCode(err: unknown): string | null {
  if (!err || typeof err !== 'object') return null;
  const e = err as Record<string, unknown>;
  const cause = e.cause as Record<string, unknown> | undefined;

  const candidates = [e.code, cause?.code, e.errno, cause?.errno];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && RETRYABLE_NETWORK_CODES.has(candidate)) {
      return candidate;
    }
  }
  return null;
}

/**
 * Returns true if the error represents a transient Google Drive failure
 * (HTTP 429, 500, 502, 503 or socket ECONNRESET / ETIMEDOUT).
 */
export function isRetryableDriveError(err: unknown): boolean {
  const status = extractStatusCode(err);
  if (status !== null && RETRYABLE_HTTP_STATUSES.has(status)) {
    return true;
  }
  return extractNetworkCode(err) !== null;
}

/**
 * Executes a Google Drive API call with bounded exponential backoff + jitter
 * on transient HTTP (429, 500, 502, 503) and network (ECONNRESET, ETIMEDOUT) errors.
 *
 * SEC-4: Never pass or log fileId/folderId in `options.label`.
 */
export async function withDriveRetry<T>(
  fn: () => Promise<T>,
  options?: DriveRetryOptions,
): Promise<T> {
  const maxAttempts = Math.max(1, options?.maxAttempts ?? 3);
  const baseDelayMs = Math.max(0, options?.baseDelayMs ?? 250);
  const maxDelayMs = Math.max(baseDelayMs, options?.maxDelayMs ?? 4000);

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      if (attempt >= maxAttempts || !isRetryableDriveError(err)) {
        throw err;
      }

      const expDelay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt - 1));
      const jitter = Math.floor(Math.random() * Math.max(1, Math.floor(expDelay * 0.5)));
      const delayMs = Math.min(maxDelayMs, expDelay + jitter);

      const status = extractStatusCode(err);
      const networkCode = extractNetworkCode(err);

      logger.warn('[Drive] Transient Drive error, retrying', {
        operation: options?.label || 'drive.call',
        attempt,
        maxAttempts,
        delayMs,
        reason: status ?? networkCode ?? 'unknown',
      });

      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastError;
}
