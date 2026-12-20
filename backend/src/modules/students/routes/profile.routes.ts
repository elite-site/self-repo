import { Router } from 'express';
import { requireStudentAuth } from '../../../middleware/studentAuth';
import { profilePhotoUpload } from '../../../middleware/upload';
import { submissionRateLimiter } from '../../../middleware/rateLimiter';
import { asyncHandler } from '../../../utils/asyncHandler';
import {
  getProfile,
  updateProfile,
  uploadPhoto,
  getPhotoMedia,
  deletePhoto,
  getSkills,
  updateSkills,
  submitChangeRequest,
  getChangeRequests,
} from '../controllers/profile.controller';

const router = Router();
router.use(requireStudentAuth);

router.get('/', asyncHandler(getProfile));
router.put('/', asyncHandler(updateProfile));
router.get('/photo/media', asyncHandler(getPhotoMedia));
router.post('/photo', submissionRateLimiter, profilePhotoUpload, asyncHandler(uploadPhoto));
router.delete('/photo', asyncHandler(deletePhoto));
router.get('/skills', asyncHandler(getSkills));
router.put('/skills', asyncHandler(updateSkills));
router.post('/change-request', asyncHandler(submitChangeRequest));
router.get('/change-requests', asyncHandler(getChangeRequests));

export default router;
