import { AppError } from '../../utils/appError';

export const ALLOWED_GITHUB_RETURN_PATHS = ['/github', '/onboarding'] as const;
export type AllowedGithubReturnPath = (typeof ALLOWED_GITHUB_RETURN_PATHS)[number];

export function validateReturnTo(raw?: unknown): AllowedGithubReturnPath {
  if (raw === undefined || raw === null || raw === '') {
    return '/github';
  }
  if (typeof raw !== 'string') {
    throw new AppError(
      'ONBOARDING_INVALID_RETURN_URL',
      'Return path must be an allowlisted internal route.',
      400,
      'github.schema:validateReturnTo',
      [{ field: 'returnTo', message: 'returnTo must be /github or /onboarding.' }]
    );
  }
  const trimmed = raw.trim();
  if (!(ALLOWED_GITHUB_RETURN_PATHS as readonly string[]).includes(trimmed)) {
    throw new AppError(
      'ONBOARDING_INVALID_RETURN_URL',
      'Invalid return path. Allowed paths: /github, /onboarding.',
      400,
      'github.schema:validateReturnTo',
      [{ field: 'returnTo', message: 'returnTo must be /github or /onboarding.' }]
    );
  }
  return trimmed as AllowedGithubReturnPath;
}

export interface GithubCallbackQuery {
  code?: string;
  state?: string;
  error?: string;
  errorDescription?: string;
}

export function parseCallbackQuery(query: Record<string, unknown>): GithubCallbackQuery {
  return {
    code: typeof query.code === 'string' ? query.code : undefined,
    state: typeof query.state === 'string' ? query.state : undefined,
    error: query.error ? String(query.error) : undefined,
    errorDescription: query.error_description ? String(query.error_description) : undefined,
  };
}

export function validateStudentId(req: any): string {
  const studentId = req.studentId || req.student?.studentId;
  if (!studentId || typeof studentId !== 'string') {
    throw new AppError('UNAUTHORIZED', 'Authentication required', 401, 'github.schema:validateStudentId');
  }
  return studentId;
}

export function validateRepoId(id?: unknown): string {
  if (!id || typeof id !== 'string' || !id.trim()) {
    throw new AppError('VALIDATION_ERROR', 'Field "id" is required and must be a non-empty string.', 400, 'github.schema:validateRepoId');
  }
  return id.trim();
}

export function validateShowcaseRepoIds(repoIds: unknown): string[] {
  if (!Array.isArray(repoIds) || repoIds.length < 1 || repoIds.length > 30) {
    throw new AppError(
      'INVALID_SHOWCASE_COUNT',
      'You must select between 1 and 30 repositories to showcase.',
      400,
      'github.schema:validateShowcaseRepoIds'
    );
  }

  const uniqueIds = Array.from(new Set(repoIds.map(String)));
  if (uniqueIds.length !== repoIds.length) {
    throw new AppError(
      'DUPLICATE_REPOSITORIES',
      'Showcased repositories must be unique.',
      400,
      'github.schema:validateShowcaseRepoIds'
    );
  }

  return uniqueIds;
}

export function validateShowcaseSkillIds(skillIds: unknown): string[] {
  if (!Array.isArray(skillIds)) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Field "skillIds" must be an array of skill IDs.',
      400,
      'github.schema:validateShowcaseSkillIds'
    );
  }

  if (skillIds.length > 50) {
    throw new AppError(
      'INVALID_SKILL_COUNT',
      'You cannot showcase more than 50 skills.',
      400,
      'github.schema:validateShowcaseSkillIds'
    );
  }

  const stringIds = skillIds.map((id) => {
    if (typeof id !== 'string' || !id.trim()) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Each skill ID must be a non-empty string.',
        400,
        'github.schema:validateShowcaseSkillIds'
      );
    }
    return id.trim();
  });

  const uniqueIds = Array.from(new Set(stringIds));
  if (uniqueIds.length !== stringIds.length) {
    throw new AppError(
      'DUPLICATE_SKILLS',
      'Showcased skills must be unique.',
      400,
      'github.schema:validateShowcaseSkillIds'
    );
  }

  return uniqueIds;
}
