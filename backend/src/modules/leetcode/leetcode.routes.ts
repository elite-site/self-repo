import { Router } from 'express';
import { z } from 'zod';
import { requireStudentAuth } from '../../middleware/studentAuth';
import { requireAdminAuth } from '../../middleware/auth';
import { requireCoreAdmin } from '../../middleware/adminRoleGuard';
import { asyncHandler } from '../../utils/asyncHandler';
import { fetchLeetCodeProfile, LeetCodeError } from './leetcode.client';
import {
  extractLeetCodeUsername,
  getLeetCodeLeaderboard,
  getStudentLeetCodeProfile,
  RESYNC_COOLDOWN_MS,
  syncStudentLeetCode,
} from './leetcode.sync.service';
import { prisma } from '../../infrastructure/prisma';

export { extractLeetCodeUsername };

const usernameSchema = z
  .string()
  .trim()
  .min(1, 'Username is required')
  .max(40, 'Username is too long')
  .regex(/^[a-zA-Z0-9_-]+$/, 'Username can only contain letters, numbers, hyphens, and underscores');

// 1. Student LeetCode Router (/api/student/leetcode)
export const studentLeetCodeRouter = Router();
studentLeetCodeRouter.use(requireStudentAuth);

studentLeetCodeRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    const studentId = req.studentId || req.student?.studentId;
    if (!studentId) {
      res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
      return;
    }

    try {
      const result = await getStudentLeetCodeProfile(studentId);
      res.json(result);
    } catch (err) {
      if (err instanceof LeetCodeError) {
        res.status(err.status).json({
          connected: true,
          handle: null,
          profile: null,
          error: err.code,
          message: err.message,
        });
        return;
      }
      throw err;
    }
  }),
);

studentLeetCodeRouter.get(
  '/leaderboard',
  asyncHandler(async (req, res) => {
    const limitRaw = Number(req.query.limit);
    const limit = Number.isFinite(limitRaw) ? limitRaw : 50;
    const rows = await getLeetCodeLeaderboard(limit);
    res.json({ leaderboard: rows });
  }),
);

studentLeetCodeRouter.get(
  '/profile/:username',
  asyncHandler(async (req, res) => {
    const parsed = usernameSchema.safeParse(req.params.username);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Invalid LeetCode username',
      });
      return;
    }

    try {
      const profile = await fetchLeetCodeProfile(parsed.data);
      res.json(profile);
    } catch (err) {
      if (err instanceof LeetCodeError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      throw err;
    }
  }),
);

// 2. Admin / SuperAdmin LeetCode Router (/admin/api/leetcode)
export const adminLeetCodeRouter = Router();
adminLeetCodeRouter.use(requireAdminAuth, requireCoreAdmin);

adminLeetCodeRouter.get(
  '/leaderboard',
  asyncHandler(async (req, res) => {
    const limitRaw = Number(req.query.limit);
    const limit = Number.isFinite(limitRaw) ? limitRaw : 100;
    const rows = await getLeetCodeLeaderboard(limit);
    res.json({ students: rows });
  }),
);

adminLeetCodeRouter.get(
  '/students/:studentId',
  asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    try {
      const result = await getStudentLeetCodeProfile(studentId);
      if (!result.connected) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Student has no LeetCode handle linked' });
        return;
      }
      res.json(result);
    } catch (err) {
      if (err instanceof LeetCodeError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      throw err;
    }
  }),
);

adminLeetCodeRouter.post(
  '/students/:studentId/resync',
  asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const existing = await prisma.leetCodeAccount.findUnique({
      where: { studentId },
      select: { handle: true, lastSyncedAt: true },
    });
    const profileRow = await prisma.studentProfile.findUnique({
      where: { studentId },
      select: { leetcodeUrl: true },
    });
    const handle = existing?.handle || extractLeetCodeUsername(profileRow?.leetcodeUrl);
    if (!handle) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Student has no LeetCode handle linked' });
      return;
    }

    if (existing?.lastSyncedAt) {
      const elapsedMs = Date.now() - existing.lastSyncedAt.getTime();
      if (elapsedMs < RESYNC_COOLDOWN_MS) {
        const retryAfterSec = Math.max(1, Math.ceil((RESYNC_COOLDOWN_MS - elapsedMs) / 1000));
        res.setHeader('Retry-After', String(retryAfterSec));
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: `Please wait ${retryAfterSec}s before resyncing again.`,
          retryAfterSec,
        });
        return;
      }
    }

    try {
      const synced = await syncStudentLeetCode(studentId, handle);
      res.json({ ok: true, updatedData: synced.updatedData, profile: synced.profile });
    } catch (err) {
      if (err instanceof LeetCodeError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      throw err;
    }
  }),
);

export default studentLeetCodeRouter;
