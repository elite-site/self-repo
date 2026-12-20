import { Request, Response } from 'express';
import * as adminService from '../admin.service';

export async function getStats(req: Request, res: Response): Promise<void> {
  const eventId = ((req.query.eventId as string) || adminService.ACTIVE_EVENT_ID).trim();
  const { data } = await adminService.getAdminStats(eventId);

  res.setHeader('Cache-Control', 'private, max-age=30, must-revalidate');
  res.json(data);
}

export async function getPortalAnalytics(_req: Request, res: Response): Promise<void> {
  const analytics = await adminService.getPortalAnalytics();
  // Same cached payload for every admin, but admin-only, so never shareable
  // through a CDN or proxy cache.
  res.setHeader('Cache-Control', 'private, max-age=60, must-revalidate');
  res.json(analytics);
}

export async function getSubAdminHome(req: Request, res: Response): Promise<void> {
  const adminUser = req.adminUser;
  const payload = await adminService.getSubAdminHome({
    userId: adminUser?.userId ?? '',
    role: adminUser?.role,
    username: adminUser?.username,
    email: adminUser?.email,
  });

  res.setHeader('Cache-Control', 'private, max-age=20, must-revalidate');
  res.json(payload);
}
