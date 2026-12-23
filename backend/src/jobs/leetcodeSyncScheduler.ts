import cron from 'node-cron';
import { isTestEnv } from '../config/env';
import { syncScheduledLeetCodeBatch } from '../modules/leetcode/leetcode.sync.service';

let isRunning = false;
let started = false;

export async function tick(): Promise<{ processed: number; succeeded: number; failed: number }> {
  if (isRunning) return { processed: 0, succeeded: 0, failed: 0 };
  isRunning = true;

  try {
    return await syncScheduledLeetCodeBatch(10);
  } catch (err) {
    console.error('[LeetCodeSyncScheduler] Periodic tick failed:', err);
    return { processed: 0, succeeded: 0, failed: 0 };
  } finally {
    isRunning = false;
  }
}

export function startLeetCodeSyncScheduler(): void {
  if (isTestEnv()) return;
  if (started) return;
  started = true;

  // Defer startup sync so boot & initial health check avoid DB pool contention
  const startupTimer = setTimeout(() => {
    void tick();
  }, 30_000);
  startupTimer.unref();

  cron.schedule('*/30 * * * *', () => {
    void tick();
  });
}
