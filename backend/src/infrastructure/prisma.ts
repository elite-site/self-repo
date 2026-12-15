import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

// Connection pool sizing.
//   connection_limit   – max simultaneous DB connections
//   pool_timeout       – seconds to wait for a free connection before throwing
//   connect_timeout    – seconds for initial socket connect (avoids silent hangs)
//   statement_cache_size – prepared-statement cache per connection (0 for PgBouncer/Supabase pooler)
//
// ## Why 5 and not the 15/20 this used to set
//
// The previous values were sized for a horizontally scaled deployment, where a
// large pool per instance is how you absorb concurrency. This is a single
// instance on a 0.1-core / 500 MB box, where that reasoning inverts:
//
//   - A connection is only ever used by one query at a time, and this process
//     runs on one core. Beyond roughly one connection per core, extra
//     connections buy no throughput, they only add context switching.
//   - Each connection costs memory in this process: a Prisma engine slot, a
//     socket, and a prepared-statement cache. The old direct-connection config
//     combined 20 connections with `statement_cache_size=100`, which is 2000
//     cached prepared statements held in a 500 MB heap. That combination is the
//     classic way a Prisma app gets OOM-killed on a small Render instance.
//   - On Supabase every connection is a separate Postgres backend, so an
//     oversized pool also risks exhausting the project's connection limit.
//
// `pool_timeout` stays at 15s so a brief queue still succeeds rather than
// throwing, which is what keeps a burst of 200 requests degrading into a short
// wait instead of errors. Both values are only defaults: an explicit
// `connection_limit` in DATABASE_URL still wins.
export function buildDatabaseUrl(base: string): string {
  try {
    const url = new URL(base);
    const isPooler =
      url.port === '6543' ||
      url.hostname.includes('pooler.supabase.com') ||
      url.searchParams.get('pgbouncer') === 'true';

    if (isPooler) {
      // Supabase transaction pooler (PgBouncer) does NOT support prepared statements across transactions.
      // Setting pgbouncer=true and statement_cache_size=0 prevents "prepared statement s0 already exists" crashes.
      url.searchParams.set('pgbouncer', 'true');
      url.searchParams.set('statement_cache_size', '0');
      if (!url.searchParams.has('connection_limit')) {
        const envLimit = getDbConnectionLimit();
        url.searchParams.set('connection_limit', envLimit || '5');
      }
    } else {
      if (!url.searchParams.has('connection_limit')) {
        const envLimit = getDbConnectionLimit();
        url.searchParams.set('connection_limit', envLimit || '5');
      }
      if (!url.searchParams.has('statement_cache_size')) {
        url.searchParams.set('statement_cache_size', '20');
      }
    }

    if (!url.searchParams.has('pool_timeout')) {
      url.searchParams.set('pool_timeout', '30');
    }
    if (!url.searchParams.has('connect_timeout')) {
      url.searchParams.set('connect_timeout', '15');
    }
    if (!url.searchParams.has('socket_timeout')) {
      url.searchParams.set('socket_timeout', '45');
    }

    return url.toString();
  } catch {
    return base; // Not a valid URL (e.g. unit-test stub) — leave unchanged
  }
}

import { logger } from '../utils/logger';
import {
  env,
  getDbConnectionLimit,
  isDevelopmentEnv,
  isProductionEnv,
} from '../config/env';
import { dbTimingStorage } from './dbTiming';
import { notifyModelMutation } from './prismaMutationHook';
export { dbTimingStorage };

const DATABASE_URL = buildDatabaseUrl(env.DATABASE_URL_RAW);
const SLOW_QUERY_THRESHOLD_MS = env.SLOW_QUERY_THRESHOLD_MS;

/**
 * Prisma actions that can be replayed without changing the database.
 *
 * Retrying a write is not safe: an `update` that increments a counter, or a
 * `create` that committed before the socket dropped, would be applied twice.
 * Under pool pressure the retry is also self-defeating — every request that
 * times out re-enters the same saturated queue — so only reads qualify.
 */
const RETRYABLE_READ_ACTIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);

/** Transient failures are connection-level drops, not query or constraint errors. */
export function isTransientConnectionError(err: unknown): boolean {
  const candidate = err as { code?: string; message?: string } | null;
  return (
    candidate?.code === 'P1017' || // Server has closed the connection
    candidate?.code === 'P1001' || // Can't reach database server
    candidate?.code === 'P1002' || // Database server timed out
    candidate?.code === 'P2024' || // Timed out fetching a new connection from the pool
    /ECONNRESET|Connection terminated|server closed the connection|socket hang up/i.test(
      candidate?.message || '',
    )
  );
}

export function shouldRetryTransient(action: string, err: unknown): boolean {
  return RETRYABLE_READ_ACTIONS.has(action) && isTransientConnectionError(err);
}

function createPrismaClient(): PrismaClient {
  const client = new PrismaClient({
    datasources: DATABASE_URL
      ? { db: { url: DATABASE_URL } }
      : undefined,
    log: isDevelopmentEnv() ? ['warn', 'error'] : ['error'],
  });

  client.$use(async (params, next) => {
    const start = Date.now();
    try {
      const result = await next(params);
      const duration = Date.now() - start;

      if (duration > SLOW_QUERY_THRESHOLD_MS) {
        logger.warn(`[Prisma SLOW QUERY] ${params.model || 'Unknown'}.${params.action} took ${duration}ms`, {
          model: params.model || 'Unknown',
          action: params.action,
          durationMs: duration,
        });
      }

      const store = dbTimingStorage.getStore();
      if (store) {
        store.dbDuration += duration;
      }

      notifyModelMutation(params.model, params.action);

      return result;
    } catch (err: unknown) {
      if (shouldRetryTransient(params.action, err)) {
        const candidate = err as { code?: string; message?: string };
        logger.warn(
          `[Prisma TRANSIENT RETRY] Retrying read ${params.model || 'Unknown'}.${params.action} after transient connection error: ${candidate.code || candidate.message}`,
        );
        // Small delay to allow the connection pool / network socket to recover
        await new Promise((resolve) => setTimeout(resolve, 150));
        return next(params);
      }

      throw err;
    }
  });

  return client;
}

export const prisma = global.__prisma || createPrismaClient();

if (!isProductionEnv()) {
  global.__prisma = prisma;
}

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

export async function connectDatabase(): Promise<void> {
  await prisma.$connect();
}

