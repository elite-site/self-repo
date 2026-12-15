#!/usr/bin/env ts-node
/** Standalone resume build worker process.
 *
 * Runs separately from the web API (e.g. a Render background worker with a
 * TeX Live Docker image). Polls the database every 2s for queued ResumeJob
 * rows and claims them with SELECT ... FOR UPDATE SKIP LOCKED so multiple
 * workers are safe.
 */
import { runWorker } from './jobs/resumeWorker';

runWorker().catch((err) => {
  console.error('[Resume Worker] Fatal', err);
  process.exit(1);
});
