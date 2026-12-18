import { AppError } from '../../utils/appError';

export const SAFE_LINK_RE = /^https?:\/\/[^\s<>"'`\\]+$/i;

export function assertSafeLink(field: string, value: unknown): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return '';
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001F\u007F]/.test(raw) || !SAFE_LINK_RE.test(raw)) {
    throw new AppError('VALIDATION_ERROR', `${field} must be an absolute http:// or https:// link.`, 400, 'portfolio.schema:assertSafeLink');
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new AppError('VALIDATION_ERROR', `${field} must be an absolute http:// or https:// link.`, 400, 'portfolio.schema:assertSafeLink');
  }
  const protocol = parsed.protocol.toLowerCase();
  if (protocol !== 'http:' && protocol !== 'https:') {
    throw new AppError('VALIDATION_ERROR', `${field} must be an absolute http:// or https:// link.`, 400, 'portfolio.schema:assertSafeLink');
  }
  return raw;
}

export function validateCreateProjectInput(body: any) {
  const { title, description, techStack, technologies, githubUrl, videoUrl, driveVideoUrl, teamId, githubRepoId } = body || {};
  const trimmedTitle = typeof title === 'string' ? title.trim() : '';
  if (!trimmedTitle) {
    throw new AppError('INVALID_INPUT', 'Project title is required', 400, 'portfolio.schema:validateCreateProjectInput');
  }
  const validatedGithubUrl = githubUrl ? assertSafeLink('githubUrl', githubUrl) : '';
  const finalVideoUrl = videoUrl || driveVideoUrl;
  const validatedVideoUrl = finalVideoUrl ? assertSafeLink('videoUrl', finalVideoUrl) : null;
  const normalizedTeamId = typeof teamId === 'string' && teamId.trim() ? teamId.trim() : null;
  const normalizedRepoId = typeof githubRepoId === 'string' && githubRepoId.trim() ? githubRepoId.trim() : null;

  return {
    title: trimmedTitle,
    description: typeof description === 'string' ? description.trim() || null : null,
    technologies: Array.isArray(techStack || technologies) ? (techStack || technologies) : [],
    githubUrl: validatedGithubUrl || null,
    driveVideoUrl: validatedVideoUrl || null,
    teamId: normalizedTeamId,
    githubRepoId: normalizedRepoId,
  };
}

export function validateReorderProjectsInput(body: any): string[] {
  const { ids } = body || {};
  if (!Array.isArray(ids)) {
    throw new AppError('INVALID_INPUT', 'ids must be an array', 400, 'portfolio.schema:validateReorderProjectsInput');
  }
  return ids;
}

export function validateUpdateProjectInput(body: any) {
  const { title, description, techStack, technologies, githubUrl, videoUrl, driveVideoUrl, teamId } = body || {};
  const updateData: any = {
    status: 'PENDING',
    isPublic: false,
    reviewNote: null,
  };

  if (title !== undefined) {
    const trimmed = typeof title === 'string' ? title.trim() : '';
    if (!trimmed) {
      throw new AppError('INVALID_INPUT', 'Project title cannot be empty', 400, 'portfolio.schema:validateUpdateProjectInput');
    }
    updateData.title = trimmed;
  }

  if (description !== undefined) {
    updateData.description = typeof description === 'string' ? description.trim() || null : null;
  }

  if (techStack !== undefined || technologies !== undefined) {
    updateData.technologies = Array.isArray(techStack || technologies) ? (techStack || technologies) : [];
  }

  if (githubUrl !== undefined) {
    updateData.githubUrl = githubUrl ? assertSafeLink('githubUrl', githubUrl) : null;
  }

  const finalVideoUrl = videoUrl || driveVideoUrl;
  if (finalVideoUrl !== undefined) {
    updateData.driveVideoUrl = finalVideoUrl ? assertSafeLink('videoUrl', finalVideoUrl) : null;
  }

  if (teamId !== undefined) {
    updateData.teamId = typeof teamId === 'string' && teamId.trim() ? teamId.trim() : null;
  }

  return updateData;
}

export function validateCreateAchievementInput(body: any) {
  const { title, description, date, achievedAt, organization, organizationName, categoryId, proofDriveId, proofUrl } = body || {};
  if (!title || !title.trim()) {
    throw new AppError('INVALID_INPUT', 'Title is required', 400, 'portfolio.schema:validateCreateAchievementInput');
  }
  const validatedProofUrl = proofUrl ? assertSafeLink('proofUrl', String(proofUrl)) : null;
  return {
    title: title.trim(),
    description: description ? description.trim() : null,
    achievedAt: (date || achievedAt) ? new Date(date || achievedAt) : new Date(),
    organization: organization || organizationName || null,
    categoryId: categoryId || null,
    proofDriveId: proofDriveId || null,
    proofUrl: validatedProofUrl || null,
  };
}

export function validateUpdateAchievementInput(body: any) {
  const { title, description, date, achievedAt, organization, organizationName, categoryId } = body || {};
  const updateData: any = {
    status: 'PENDING',
    isPublic: false,
    reviewNote: null,
  };
  if (title !== undefined) updateData.title = title.trim();
  if (description !== undefined) updateData.description = description ? description.trim() : null;
  if (date || achievedAt) updateData.achievedAt = new Date(date || achievedAt);
  if (organization !== undefined || organizationName !== undefined) {
    updateData.organization = organization || organizationName || null;
  }
  if (categoryId !== undefined) updateData.categoryId = categoryId || null;
  return updateData;
}

export function validateCreateCertificateInput(body: any) {
  const { title, issuer, issueDate, issuedAt } = body || {};
  return {
    title: title || 'Certificate',
    issuer: issuer || '',
    issuedAt: (issueDate || issuedAt) ? new Date(issueDate || issuedAt) : new Date(),
  };
}

export function validateVisibilityPayload(body: any): boolean {
  const { isPublic } = body || {};
  if (typeof isPublic !== 'boolean') {
    throw new AppError('VALIDATION_ERROR', 'isPublic must be a boolean', 400, 'portfolio.schema:validateVisibilityPayload');
  }
  return isPublic;
}

export type PortfolioKind = 'achievements' | 'projects' | 'certificates';

export type PortfolioModel = 'achievement' | 'project' | 'certificate';

export const PORTFOLIO_META: Record<
  PortfolioKind,
  { model: PortfolioModel; label: string }
> = {
  achievements: { model: 'achievement', label: 'Achievement' },
  projects: { model: 'project', label: 'Project' },
  certificates: { model: 'certificate', label: 'Certificate' },
};

export function validatePortfolioKind(rawKind: string): PortfolioKind {
  const kind = String(rawKind || '').toLowerCase() as PortfolioKind;
  if (!PORTFOLIO_META[kind]) {
    throw new AppError('NOT_FOUND', 'Unknown portfolio item type', 404, 'portfolio.schema:validatePortfolioKind');
  }
  return kind;
}
