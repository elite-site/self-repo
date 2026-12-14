import { Request, Response } from 'express';
import { UnauthorizedError } from '../../../utils/appError';
import {
  validateApplyOnboardingDraft,
  validateOnboardingProgress,
} from '../schemas/onboarding.schema';
import { validateResumeFile } from '../schemas/resume.schema';
import {
  applyOnboardingDraft,
  completeOnboarding,
  dismissOnboarding,
  getOnboardingState,
  updateOnboardingProgress,
  uploadAndExtractResume,
} from '../services/onboarding.service';

function extractAuthenticatedStudentId(req: Request): string {
  const reqWithId = req as Request & { studentId?: string };
  const studentId = req.student?.studentId || reqWithId.studentId;
  if (!studentId || typeof studentId !== 'string') {
    throw new UnauthorizedError('Authentication required');
  }
  return studentId;
}

export async function getOnboarding(req: Request, res: Response): Promise<void> {
  const studentId = extractAuthenticatedStudentId(req);
  const state = await getOnboardingState(studentId);

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.json(state);
}

export async function patchOnboardingProgress(req: Request, res: Response): Promise<void> {
  const studentId = extractAuthenticatedStudentId(req);
  const input = validateOnboardingProgress(req.body);
  const result = await updateOnboardingProgress(studentId, input);
  res.json(result);
}

export async function postApplyOnboardingDraft(req: Request, res: Response): Promise<void> {
  const studentId = extractAuthenticatedStudentId(req);
  const input = validateApplyOnboardingDraft(req.body);
  const state = await applyOnboardingDraft(studentId, input);
  res.json(state);
}

export async function postCompleteOnboarding(req: Request, res: Response): Promise<void> {
  const studentId = extractAuthenticatedStudentId(req);
  const state = await completeOnboarding(studentId);
  res.json(state);
}

export async function postDismissOnboarding(req: Request, res: Response): Promise<void> {
  const studentId = extractAuthenticatedStudentId(req);
  const state = await dismissOnboarding(studentId);
  res.json(state);
}

export async function postResumeExtract(req: Request, res: Response): Promise<void> {
  const studentId = extractAuthenticatedStudentId(req);
  const rawFile =
    req.file ||
    (req.files as Record<string, Express.Multer.File[]> | undefined)?.resume?.[0] ||
    (req.files as Record<string, Express.Multer.File[]> | undefined)?.file?.[0];
  const resumeFile = validateResumeFile(rawFile);
  const result = await uploadAndExtractResume(studentId, resumeFile);
  res.status(201).json(result);
}
