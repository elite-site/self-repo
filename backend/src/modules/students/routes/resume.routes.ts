import { Router } from 'express';
import { requireStudentAuth } from '../../../middleware/studentAuth';
import { submissionRateLimiter } from '../../../middleware/rateLimiter';
import { resumeUpload } from '../../../middleware/upload';
import { asyncHandler } from '../../../utils/asyncHandler';
import {
  getResumes,
  getResumeMedia,
  postResume,
  deleteResume,
} from '../controllers/resume.controller';

const router = Router();

router.get('/resume', requireStudentAuth, asyncHandler(getResumes));
router.get('/resume/media', requireStudentAuth, asyncHandler(getResumeMedia));
router.post('/resume', requireStudentAuth, submissionRateLimiter, resumeUpload, asyncHandler(postResume));
router.delete('/resume', requireStudentAuth, asyncHandler(deleteResume));

export default router;
