import { Router } from 'express';
import { requireAdminAuth } from '../../middleware/auth';
import { requireAdminRole } from '../../middleware/adminRoleGuard';
import { asyncHandler } from '../../utils/asyncHandler';
import * as controller from './teacher.controller';

/**
 * Isolated workspace router strictly for the `TEACHER` role.
 * Does NOT widen `requireEventAccess`, `requireCoreAdmin`, or `requireFullAdmin`.
 */
export const teacherRouter = Router();
teacherRouter.use(requireAdminAuth, requireAdminRole('TEACHER'));

// Profile
teacherRouter.get('/me', asyncHandler(controller.getMe));

// Students (email only, phone stripped, read-only integrations, filtered CSV export)
teacherRouter.get('/students', asyncHandler(controller.listStudents));
teacherRouter.get('/students/export', asyncHandler(controller.exportStudents));
teacherRouter.get('/students/:id', asyncHandler(controller.getStudentDetail));

// Reviews (lock after decision, reason required for reject/request-changes, staff-only remarks)
teacherRouter.get('/moderation', asyncHandler(controller.listModeration));
teacherRouter.post('/moderation/:type/:id/decide', asyncHandler(controller.decideModeration));
teacherRouter.post('/moderation/:type/:id/remarks', asyncHandler(controller.addRemark));
teacherRouter.patch('/submissions/:id/rating', asyncHandler(controller.rateSubmission));

// Voting (creator ownership, live/after-end visibility, ballot-safe edits & deletes)
teacherRouter.get('/voting', asyncHandler(controller.listVotes));
teacherRouter.post('/voting', asyncHandler(controller.createVote));
teacherRouter.patch('/voting/:id', asyncHandler(controller.updateVote));
teacherRouter.post('/voting/:id/open', asyncHandler(controller.openVote));
teacherRouter.post('/voting/:id/close', asyncHandler(controller.closeVote));
teacherRouter.delete('/voting/:id', asyncHandler(controller.deleteVote));

// Announcements (any year/section, creator ownership, delete own incl. published)
teacherRouter.get('/announcements', asyncHandler(controller.listAnnouncements));
teacherRouter.post('/announcements', asyncHandler(controller.createAnnouncement));
teacherRouter.patch('/announcements/:id', asyncHandler(controller.updateAnnouncement));
teacherRouter.post('/announcements/:id/publish', asyncHandler(controller.publishAnnouncement));
teacherRouter.delete('/announcements/:id', asyncHandler(controller.deleteAnnouncement));

// Analytics (read-only, no export)
teacherRouter.get('/analytics', asyncHandler(controller.getAnalytics));

export default teacherRouter;
