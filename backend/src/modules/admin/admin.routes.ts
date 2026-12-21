import { Router } from 'express';
import { requireAdminAuth } from '../../middleware/auth';
import {
  requireAdminRole,
  requireCoreAdmin,
  requireEventAccess,
  requireSuperAdmin,
} from '../../middleware/adminRoleGuard';
import { asyncHandler } from '../../utils/asyncHandler';
import * as controller from './admin.controller';

// Cross-module routers that are mounted within admin
import { adminEventsRouter, portalEventsRouter } from '../events';
import { adminModerationRouter, portalModerationRouter } from '../moderation';
import { adminVotingRouter } from '../voting';
import { announcementsRouter as adminAnnouncementsRouter } from '../announcements';
import { emailRouter as adminEmailRouter } from '../email';
import { adminPortalGithubRouter } from '../github';

// ── 1. Admin Academic Year Router ──
export const adminAcademicYearRouter = Router();
adminAcademicYearRouter.use(requireAdminAuth, requireCoreAdmin);
adminAcademicYearRouter.post('/promote', asyncHandler(controller.promoteAcademicYear));

// ── 2. Admin Portal Settings Router (RBAC, Portal Settings) ──
export const adminPortalSettingsRouter = Router();
adminPortalSettingsRouter.use(['/settings', '/roles', '/permissions', '/admins'], requireAdminAuth, requireSuperAdmin);
adminPortalSettingsRouter.get('/settings', asyncHandler(controller.getPortalSettings));
adminPortalSettingsRouter.put('/settings', requireSuperAdmin, asyncHandler(controller.updatePortalSettings));
adminPortalSettingsRouter.get('/roles', requireSuperAdmin, asyncHandler(controller.listRoles));
adminPortalSettingsRouter.post('/roles', requireSuperAdmin, asyncHandler(controller.createRole));
adminPortalSettingsRouter.post('/roles/assign', requireSuperAdmin, asyncHandler(controller.assignRole));
adminPortalSettingsRouter.put('/roles/:id', requireSuperAdmin, asyncHandler(controller.updateRole));
adminPortalSettingsRouter.delete('/roles/:id', requireSuperAdmin, asyncHandler(controller.deleteRole));
adminPortalSettingsRouter.get('/permissions', requireSuperAdmin, asyncHandler(controller.listPermissions));
adminPortalSettingsRouter.get('/admins', requireSuperAdmin, asyncHandler(controller.listAdmins));
adminPortalSettingsRouter.post('/admins', requireSuperAdmin, asyncHandler(controller.createAdmin));
adminPortalSettingsRouter.put('/admins/:id', requireSuperAdmin, asyncHandler(controller.updateAdmin));
adminPortalSettingsRouter.delete('/admins/:id', requireSuperAdmin, asyncHandler(controller.deleteAdmin));

// ── 3. Admin Stats Router ──
export const adminStatsRouter = Router();
adminStatsRouter.use(requireAdminAuth);
adminStatsRouter.get('/stats', asyncHandler(controller.getStats));
adminStatsRouter.get('/me/home', asyncHandler(controller.getSubAdminHome));
adminStatsRouter.get('/activity-logs', requireSuperAdmin, asyncHandler(controller.getActivityLogs));
adminStatsRouter.get('/activity-logs/export', requireSuperAdmin, asyncHandler(controller.exportActivityLogs));

// ── 4. Admin Storage Router ──
export const adminStorageRouter = Router();
adminStorageRouter.use('/storage', requireAdminAuth, requireSuperAdmin);
adminStorageRouter.get('/storage', asyncHandler(controller.getStorage));
adminStorageRouter.post('/storage/clear-cache', asyncHandler(controller.clearStorageCache));
adminStorageRouter.post(
  '/storage/ensure-viewer-permissions',
  asyncHandler(controller.ensureViewerPermissions)
);

// ── 5. Admin Portal Router ──
export const adminPortalRouter = Router();
adminPortalRouter.use(requireAdminAuth);

const requireStudentEditor = requireAdminRole('SUPER_ADMIN', 'ADMIN', 'MODERATOR');

adminPortalRouter.get('/students/:id', asyncHandler(controller.getPortalStudentDetail));
adminPortalRouter.post('/students/:studentId/items/:type/:itemId/request-change', requireStudentEditor, asyncHandler(controller.requestItemChange));
adminPortalRouter.delete('/students/:studentId/items/:type/:itemId', requireStudentEditor, asyncHandler(controller.deleteStudentItem));
adminPortalRouter.put('/students/:id/status', requireStudentEditor, asyncHandler(controller.updateStudentProfileStatus));
adminPortalRouter.put('/students/:id/feature', requireStudentEditor, asyncHandler(controller.toggleStudentFeature));

adminPortalRouter.use(portalModerationRouter);
adminPortalRouter.use(portalEventsRouter);

adminPortalRouter.get('/announcements', requireEventAccess, asyncHandler(controller.listPortalAnnouncements));
adminPortalRouter.post('/announcements', requireEventAccess, asyncHandler(controller.createPortalAnnouncement));
adminPortalRouter.post('/announcements/:id/publish', requireEventAccess, asyncHandler(controller.publishPortalAnnouncement));
adminPortalRouter.get('/analytics', requireEventAccess, asyncHandler(controller.getPortalAnalytics));

adminPortalRouter.use(adminPortalSettingsRouter);
adminPortalRouter.use(adminPortalGithubRouter);

// ── 6. Main Admin API Router ──
export const adminApiRouter = Router();
adminApiRouter.use(requireAdminAuth);

adminApiRouter.use(adminEventsRouter);
adminApiRouter.use(adminStatsRouter);

adminApiRouter.get('/submissions', asyncHandler(controller.listSubmissions));
adminApiRouter.get('/submissions/export', requireEventAccess, asyncHandler(controller.exportSubmissions));
adminApiRouter.get('/submissions/:id', asyncHandler(controller.getSubmissionDetail));
adminApiRouter.get('/submissions/:id/media/:fileKey', asyncHandler(controller.streamMedia));
adminApiRouter.patch('/submissions/:id/rating', requireStudentEditor, asyncHandler(controller.updateRating));
adminApiRouter.patch('/submissions/:id/review', requireStudentEditor, asyncHandler(controller.updateReview));
adminApiRouter.patch('/submissions/:id/status', requireStudentEditor, asyncHandler(controller.updateStatus));
adminApiRouter.post('/submissions/:id/request-video', requireStudentEditor, asyncHandler(controller.requestNewVideo));
adminApiRouter.delete('/submissions/:id/video', requireCoreAdmin, asyncHandler(controller.deleteSubmissionVideo));
adminApiRouter.delete('/submissions/:id', requireCoreAdmin, asyncHandler(controller.deleteSubmission));

adminApiRouter.get('/students', asyncHandler(controller.getRoster));
adminApiRouter.get('/students/index', asyncHandler(controller.getRosterIndex));
adminApiRouter.get('/students/export', requireEventAccess, asyncHandler(controller.exportRoster));
adminApiRouter.get('/export/excel', requireEventAccess, asyncHandler(controller.exportSubmissions));

adminApiRouter.use(adminModerationRouter);
adminApiRouter.use(adminVotingRouter);
adminApiRouter.use(adminAnnouncementsRouter);
adminApiRouter.use(adminStorageRouter);
adminApiRouter.use(adminEmailRouter);

export default adminApiRouter;
