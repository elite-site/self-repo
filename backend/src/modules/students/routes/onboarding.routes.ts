import { Router } from 'express';
import { requireStudentAuth } from '../../../middleware/studentAuth';
import { submissionRateLimiter } from '../../../middleware/rateLimiter';
import { resumeUpload } from '../../../middleware/upload';
import { asyncHandler } from '../../../utils/asyncHandler';
import {
  getOnboarding,
  patchOnboardingProgress,
  postApplyOnboardingDraft,
  postCompleteOnboarding,
  postDismissOnboarding,
  postResumeExtract,
} from '../controllers/onboarding.controller';

const router = Router();

router.get('/onboarding', requireStudentAuth, asyncHandler(getOnboarding));
router.patch('/onboarding/progress', requireStudentAuth, asyncHandler(patchOnboardingProgress));
router.post('/onboarding/apply-draft', requireStudentAuth, asyncHandler(postApplyOnboardingDraft));
router.post('/onboarding/complete', requireStudentAuth, asyncHandler(postCompleteOnboarding));
router.post('/onboarding/dismiss', requireStudentAuth, asyncHandler(postDismissOnboarding));
router.post(
  '/onboarding/resume-extract',
  requireStudentAuth,
  submissionRateLimiter,
  resumeUpload,
  asyncHandler(postResumeExtract)
);

export default router;
