import { Router } from 'express';
import { requireStudentAuth, requireStudentVideoAccess } from '../../../middleware/studentAuth';
import { submissionRateLimiter } from '../../../middleware/rateLimiter';
import { asyncHandler } from '../../../utils/asyncHandler';
import {
  deprecatedSubmission,
  deleteSubmission,
  updateVisibility,
  streamVideo,
  createSession,
  completeVideo,
  streamUpload,
  issueVideoPlaybackTicket,
} from '../controllers/video.controller';

const router = Router();

router.post('/submission', requireStudentAuth, asyncHandler(deprecatedSubmission));
router.delete('/submission', requireStudentAuth, asyncHandler(deleteSubmission));
router.patch('/submission/video-visibility', requireStudentAuth, asyncHandler(updateVisibility));
router.post('/submission/media/video-ticket', requireStudentAuth, asyncHandler(issueVideoPlaybackTicket));
router.get('/submission/media/video', requireStudentVideoAccess, asyncHandler(streamVideo));
router.post('/submission/video-session', requireStudentAuth, submissionRateLimiter, asyncHandler(createSession));
router.post('/submission/video-complete', requireStudentAuth, submissionRateLimiter, asyncHandler(completeVideo));
router.post('/submission/video-stream', requireStudentAuth, submissionRateLimiter, asyncHandler(streamUpload));

export default router;
