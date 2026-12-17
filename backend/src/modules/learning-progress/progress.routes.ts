import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { asyncHandler } from '../../utils/asyncHandler';
import { requireStudentAuth } from '../../middleware/studentAuth';
import { videoPlaybackRateLimiter, getClientIdentity } from '../../middleware/rateLimiter';
import * as controller from './progress.controller';

const prewarmRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIdentity(req),
  message: {
    error: 'TOO_MANY_REQUESTS',
    message: 'Too many prewarm requests. Please wait a moment before trying again.',
  },
});

export const studentProgressRouter = Router();
studentProgressRouter.use(requireStudentAuth);

studentProgressRouter.get('/my-learning', asyncHandler(controller.getMyLearning));
studentProgressRouter.get('/lessons/:id', asyncHandler(controller.getLesson));
studentProgressRouter.post('/lessons/:id/progress', asyncHandler(controller.updateLessonProgress));

// Video playback, pre-warming, and lease management
studentProgressRouter.post('/lessons/:id/prewarm', prewarmRateLimiter, asyncHandler(controller.prewarmLesson));
studentProgressRouter.post('/lessons/:id/playback', videoPlaybackRateLimiter, asyncHandler(controller.getLessonPlayback));
studentProgressRouter.post('/lessons/:id/playback/heartbeat', videoPlaybackRateLimiter, asyncHandler(controller.heartbeatLessonPlayback));
studentProgressRouter.delete('/lessons/:id/playback', asyncHandler(controller.releaseLessonPlayback));
studentProgressRouter.post('/lessons/:id/playback/release', asyncHandler(controller.releaseLessonPlayback));
