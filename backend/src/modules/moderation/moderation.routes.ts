import { Router } from 'express';
import { requireAdminAuth, requireAdminMediaAccess } from '../../middleware/auth';
import { requireCoreAdmin, requireModeratorAccess } from '../../middleware/adminRoleGuard';
import { asyncHandler } from '../../utils/asyncHandler';
import * as controller from './moderation.controller';

export const adminModerationMediaRouter = Router();
// Mounted before adminApiRouter.use(requireAdminAuth) so resource-scoped ?ticket=...
// media previews work in <iframe>, <video>, and download links without a query JWT.
adminModerationMediaRouter.get(
  '/moderation/:type/:id/media',
  requireAdminMediaAccess,
  asyncHandler(controller.streamModerationMedia),
);

export const adminModerationRouter = Router();
adminModerationRouter.use(requireAdminAuth, requireModeratorAccess);

adminModerationRouter.get('/moderation', asyncHandler(controller.listModerationItems));
adminModerationRouter.get('/moderation/videos', asyncHandler(controller.getVideoQueue));
adminModerationRouter.get('/moderation/resumes', asyncHandler(controller.getResumeQueue));
adminModerationRouter.get('/moderation/achievements', asyncHandler(controller.getAchievementQueue));
adminModerationRouter.get('/moderation/certificates', asyncHandler(controller.getCertificateQueue));
adminModerationRouter.get('/moderation/projects', asyncHandler(controller.getProjectQueue));
adminModerationRouter.patch('/moderation/:type/:id', asyncHandler(controller.moderateItem));
adminModerationRouter.patch('/moderation/:type/:id/visibility', asyncHandler(controller.updateItemVisibility));
adminModerationRouter.delete('/moderation/:type/:id', requireCoreAdmin, asyncHandler(controller.deleteItem));
adminModerationRouter.post('/moderation/:type/:id/request-changes', asyncHandler(controller.requestItemChanges));

export const portalModerationRouter = Router();
portalModerationRouter.use(requireAdminAuth, requireModeratorAccess);

portalModerationRouter.post('/moderation/:type/:id/approve', asyncHandler(controller.portalApprove));
portalModerationRouter.post('/moderation/:type/:id/reject', asyncHandler(controller.portalReject));
portalModerationRouter.post('/moderation/:type/:id/hide', asyncHandler(controller.portalHide));

export default adminModerationRouter;
