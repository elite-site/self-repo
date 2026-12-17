import { Router } from 'express';
import { requireStudentAuth } from '../../middleware/studentAuth';
import { requireAdminAuth } from '../../middleware/auth';
import { requireFullAdmin } from '../../middleware/adminRoleGuard';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  listDrafts,
  getDraft,
  saveDraft,
  getPrefill,
  createJob,
  getJobStatus,
  download,
  adoptJob,
  discardJob,
  listJobsAdmin,
} from './controller';

// Student-facing resume builder API (mounted under /api/student/resume).
export const resumeRouter = Router();
resumeRouter.get('/prefill', requireStudentAuth, asyncHandler(getPrefill));
resumeRouter.get('/draft', requireStudentAuth, asyncHandler(listDrafts));
resumeRouter.get('/draft/:step', requireStudentAuth, asyncHandler(getDraft));
resumeRouter.post('/draft', requireStudentAuth, asyncHandler(saveDraft));
resumeRouter.post('/jobs', requireStudentAuth, asyncHandler(createJob));
resumeRouter.get('/jobs/:id', requireStudentAuth, asyncHandler(getJobStatus));
resumeRouter.get('/jobs/:id/download', requireStudentAuth, asyncHandler(download));
resumeRouter.post('/jobs/:id/adopt', requireStudentAuth, asyncHandler(adoptJob));
resumeRouter.post('/jobs/:id/discard', requireStudentAuth, asyncHandler(discardJob));

// Admin read-only list of resume jobs (mounted under /admin/api/resume).
export const adminResumeRouter = Router();
adminResumeRouter.get('/jobs', requireAdminAuth, requireFullAdmin, asyncHandler(listJobsAdmin));

export default resumeRouter;
