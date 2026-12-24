import crypto from 'crypto';
import { Request, Response } from 'express';
import { env } from '../../config/env';
import { AppError, ForbiddenError, RateLimitError } from '../../utils/appError';
import {
  AllowedGithubReturnPath,
  parseCallbackQuery,
  validateRepoId,
  validateReturnTo,
  validateShowcaseRepoIds,
  validateShowcaseSkillIds,
  validateStudentId,
} from './github.schemas';
import * as service from './github.service';
import { GithubAccountError } from './services/github.account.service';
import { GithubSyncCooldownError, GithubSyncDailyCapError } from './services/github.sync.service';
import { getStudentGithubContributions } from './services/github.contributions.service';

// --- Student Endpoints ---

function buildGithubRedirectUrl(
  frontendOrigin: string,
  returnTo: AllowedGithubReturnPath,
  queryParams: string
): string {
  if (returnTo === '/onboarding') {
    return `${frontendOrigin}/onboarding?step=1&${queryParams}`;
  }
  return `${frontendOrigin}/github?${queryParams}`;
}

export async function handleCallback(req: Request, res: Response): Promise<void> {
  const frontendOrigin = env.STUDENT_APP_LOGIN_URL
    ? env.STUDENT_APP_LOGIN_URL.replace(/\/login\/?$/, '')
    : 'http://localhost:5173';

  const { code, state, error, errorDescription } = parseCallbackQuery(req.query as Record<string, unknown>);

  if (error) {
    const returnTo = await service.resolveReturnPathForState(state);
    const errorMsg = errorDescription || error;
    res.redirect(buildGithubRedirectUrl(frontendOrigin, returnTo, `error=${encodeURIComponent(errorMsg)}`));
    return;
  }

  if (!code || !state) {
    const returnTo = await service.resolveReturnPathForState(state);
    res.redirect(
      buildGithubRedirectUrl(
        frontendOrigin,
        returnTo,
        `error=${encodeURIComponent('Missing authorization code or state')}`
      )
    );
    return;
  }

  try {
    const result = await service.handleOAuthCallback(code, state);
    res.redirect(buildGithubRedirectUrl(frontendOrigin, result.returnTo, 'connected=1'));
  } catch (err: any) {
    const returnTo = await service.resolveReturnPathForState(state);
    const message = err?.message || 'Failed to complete GitHub account connection';
    res.redirect(buildGithubRedirectUrl(frontendOrigin, returnTo, `error=${encodeURIComponent(message)}`));
  }
}

export async function getStatus(req: Request, res: Response): Promise<void> {
  const studentId = validateStudentId(req);
  const status = await service.getGithubStatus(studentId);
  res.json(status);
}

export async function getSummary(req: Request, res: Response): Promise<void> {
  const studentId = validateStudentId(req);
  const summary = await service.getGithubSummary(studentId);
  res.json(summary);
}

export async function getContributions(req: Request, res: Response): Promise<void> {
  const studentId = validateStudentId(req);
  const data = await getStudentGithubContributions(studentId);
  if (!data) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'GitHub account is not connected' });
    return;
  }
  res.json(data);
}

export async function getReadme(req: Request, res: Response): Promise<void> {
  const studentId = validateStudentId(req);
  const repoId = validateRepoId(req.params.id);
  const readme = await service.getRepoReadmeExcerpt(studentId, repoId);
  res.json(readme);
}

export async function connect(req: Request, res: Response): Promise<void> {
  if (!env.FEATURE_GITHUB_PORTFOLIO) {
    throw new ForbiddenError('GitHub Portfolio integration is currently disabled.', 'FEATURE_DISABLED');
  }
  const studentId = validateStudentId(req);
  const returnTo = validateReturnTo(req.body?.returnTo);
  try {
    const url = await service.initiateGithubConnect(studentId, returnTo);
    res.json({ url });
  } catch (err: any) {
    if (err instanceof GithubAccountError) {
      throw new AppError(err.code || 'CONNECT_ERROR', err.message, err.statusCode);
    }
    throw err;
  }
}

export async function sync(req: Request, res: Response): Promise<void> {
  const studentId = validateStudentId(req);
  try {
    const result = await service.triggerGithubSync(studentId);
    res.status(202).json(result);
  } catch (err: any) {
    if (err instanceof GithubSyncCooldownError) {
      throw new RateLimitError(err.message, 'SYNC_COOLDOWN');
    }
    if (err instanceof GithubSyncDailyCapError) {
      throw new RateLimitError(err.message, 'SYNC_DAILY_CAP_REACHED');
    }
    throw err;
  }
}

export async function updateShowcase(req: Request, res: Response): Promise<void> {
  const studentId = validateStudentId(req);
  const uniqueIds = validateShowcaseRepoIds(req.body?.repoIds);
  const showcased = await service.updateShowcasedRepos(studentId, uniqueIds);
  res.json({
    success: true,
    showcased,
  });
}

export async function updateSkillShowcase(req: Request, res: Response): Promise<void> {
  const studentId = validateStudentId(req);
  const skillIds = validateShowcaseSkillIds(req.body?.skillIds);
  const result = await service.updateShowcasedSkills(studentId, skillIds);
  res.json(result);
}


export async function disconnect(req: Request, res: Response): Promise<void> {
  const studentId = validateStudentId(req);
  await service.disconnectGithub(studentId);
  res.json({ success: true, message: 'GitHub account disconnected successfully' });
}

export async function snoozeReminder(req: Request, res: Response): Promise<void> {
  const studentId = validateStudentId(req);
  const result = await service.snoozeGithubReminder(studentId);
  res.json({ success: true, snoozedUntil: result.snoozedUntil });
}

// --- Admin Endpoints ---

export async function getAdminOverview(req: Request, res: Response): Promise<void> {
  const { page = '1', limit = '25', search, year, section, syncStatus, language } = req.query;
  const parsedYear = year ? parseInt(String(year), 10) : undefined;
  const result = await service.getAdminGithubOverview({
    page: parseInt(String(page), 10),
    limit: parseInt(String(limit), 10),
    search: search ? String(search) : undefined,
    year: parsedYear && !Number.isNaN(parsedYear) ? parsedYear : undefined,
    section: section ? String(section) : undefined,
    syncStatus: syncStatus ? String(syncStatus) : undefined,
    language: language ? String(language) : undefined,
  });
  res.json(result);
}

export async function getAdminLogs(req: Request, res: Response): Promise<void> {
  const { status, filter } = req.query;
  const logs = await service.getAdminGithubLogs({
    status: status ? String(status) : undefined,
    filter: filter ? String(filter) : undefined,
  });
  res.json(logs);
}

export async function adminResyncStudent(req: Request, res: Response): Promise<void> {
  try {
    const result = await service.adminResyncStudent(req.params.studentId);
    res.json({ success: true, ...result });
  } catch (err: any) {
    if (err.name === 'GithubSyncCooldownError') {
      throw new RateLimitError(err.message, 'SYNC_COOLDOWN');
    }
    if (err.name === 'GithubSyncDailyCapError') {
      throw new RateLimitError(err.message, 'SYNC_DAILY_CAP');
    }
    throw err;
  }
}

export async function getAdminProjects(req: Request, res: Response): Promise<void> {
  const { search, page = '1', limit = '20' } = req.query;
  const result = await service.getAdminGithubProjects({
    search: search ? String(search) : undefined,
    page: parseInt(String(page), 10),
    limit: parseInt(String(limit), 10),
  });
  res.json(result);
}

export async function handleInternalSyncTick(req: Request, res: Response): Promise<void> {
  const secretHeader =
    (req.headers['x-internal-secret'] as string | undefined) ||
    ((req.headers['authorization'] as string | undefined) || '').replace(/^Bearer\s+/i, '');
  const expected = env.INTERNAL_SYNC_SECRET || '';
  const a = Buffer.from(secretHeader, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (!expected || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new AppError('UNAUTHORIZED', 'Invalid or missing internal sync secret', 401);
  }

  const result = await service.syncScheduledBatch(10);
  res.json({ success: true, ...result, timestamp: new Date().toISOString() });
}

