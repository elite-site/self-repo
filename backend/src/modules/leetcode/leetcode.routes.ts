import { Router } from 'express';
import { z } from 'zod';
import { requireStudentAuth } from '../../middleware/studentAuth';
import { requireAdminAuth } from '../../middleware/auth';
import { requireCoreAdmin } from '../../middleware/adminRoleGuard';
import { asyncHandler } from '../../utils/asyncHandler';
import { fetchLeetCodeProfile, LeetCodeError } from './leetcode.client';
import {
  extractLeetCodeUsername,
  getAdminLeetCodeLeaderboard,
  getLeetCodeLeaderboard,
  getStudentLeetCodeCachedProfile,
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
    const pageRaw = Number(req.query.page);
    const limitRaw = Number(req.query.limit);
    const yearRaw = Number(req.query.year);
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.floor(limitRaw) : 10;
    const year = Number.isFinite(yearRaw) && yearRaw >= 1 && yearRaw <= 4 ? Math.floor(yearRaw) : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;
    const section = typeof req.query.section === 'string' ? req.query.section.trim() : undefined;
    const rawSort = typeof req.query.sortBy === 'string' ? req.query.sortBy : undefined;
    const sortBy =
      rawSort === 'rating' || rawSort === 'streak' || rawSort === 'contests' || rawSort === 'solved'
        ? rawSort
        : undefined;
    const hasContests = req.query.hasContests === 'true' ? true : undefined;
    const activeWindow =
      req.query.activeWindow === '7d' || req.query.activeWindow === '30d'
        ? req.query.activeWindow
        : undefined;
    const result = await getAdminLeetCodeLeaderboard(page, limit, {
      search,
      year,
      section,
      sortBy,
      hasContests,
      activeWindow,
    });
    res.json(result);
  }),
);

adminLeetCodeRouter.get(
  '/students/:studentId',
  asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const result = await getStudentLeetCodeCachedProfile(studentId);
    if (!result.connected) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Student has no LeetCode handle linked' });
      return;
    }
    res.json(result);
  }),
);

adminLeetCodeRouter.post(
  '/students/:studentId/resync',
  asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const [existing, profileRow] = await Promise.all([
      prisma.leetCodeAccount.findUnique({
        where: { studentId },
        select: { handle: true, lastSyncedAt: true },
      }),
      prisma.studentProfile.findUnique({
        where: { studentId },
        select: { leetcodeUrl: true },
      }),
    ]);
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

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

adminLeetCodeRouter.get(
  '/export',
  asyncHandler(async (req, res) => {
    const yearRaw = Number(req.query.year);
    const year = Number.isFinite(yearRaw) && yearRaw > 0 ? yearRaw : undefined;
    const sectionRaw = typeof req.query.section === 'string' ? req.query.section.trim() : '';
    const sections = sectionRaw
      ? sectionRaw.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const scope = typeof req.query.filledOnly === 'string' ? req.query.filledOnly : 'all';

    const where: Record<string, unknown> = {};
    if (year) where.year = year;
    if (sections.length === 1) {
      where.section = { equals: sections[0], mode: 'insensitive' };
    } else if (sections.length > 1) {
      where.OR = sections.map((sec) => ({ section: { equals: sec, mode: 'insensitive' } }));
    }

    const andConditions: Record<string, unknown>[] = [];
    if (search) {
      andConditions.push({
        OR: [
          { rollNo: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { leetcodeAccount: { handle: { contains: search, mode: 'insensitive' } } },
        ],
      });
    }
    if (scope === 'true' || scope === 'filled') {
      andConditions.push({ leetcodeAccount: { isNot: null } });
    } else if (scope === 'unlinked' || scope === 'false') {
      andConditions.push({ leetcodeAccount: { is: null } });
    }
    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="leetcode_analysis.csv"');
    res.write(
      'Roll No,Name,Year,Section,Branch,Email,Profile URL,Handle,Status,Total Solved,Easy,Medium,Hard,Contest Rating,Global Ranking,Top %,Contest Badge,Contests Attended,Total Submissions,Active Days,Current Streak,Longest Streak,Badges,Last Synced,Last Error\n',
    );
    const BATCH_SIZE = 250;
    let cursorId: string | undefined;
    for (;;) {
      const students = await prisma.student.findMany({
        where: where as any,
        orderBy: [{ year: 'asc' }, { section: 'asc' }, { rollNo: 'asc' }, { id: 'asc' }],
        take: BATCH_SIZE,
        ...(cursorId ? { skip: 1, cursor: { id: cursorId } } : {}),
        select: {
          id: true,
          rollNo: true,
          name: true,
          year: true,
          section: true,
          branch: true,
          email: true,
          profile: { select: { leetcodeUrl: true } },
          leetcodeAccount: {
            select: {
              handle: true,
              easySolved: true,
              mediumSolved: true,
              hardSolved: true,
              totalSolved: true,
              contestRating: true,
              globalRanking: true,
              topPercentage: true,
              contestBadge: true,
              contestsAttended: true,
              totalSubmissions: true,
              totalActiveDays: true,
              currentStreak: true,
              longestStreak: true,
              badgesCount: true,
              lastSyncedAt: true,
              lastError: true,
            },
          },
        },
      });
      if (students.length === 0) break;
      for (const s of students) {
        const lc = s.leetcodeAccount;
        const row = [
          escapeCsvCell(s.rollNo),
          escapeCsvCell(s.name),
          s.year,
          escapeCsvCell(s.section),
          escapeCsvCell(s.branch),
          escapeCsvCell(s.email || ''),
          escapeCsvCell(s.profile?.leetcodeUrl || ''),
          escapeCsvCell(lc?.handle || ''),
          lc ? 'LINKED' : 'NOT_LINKED',
          lc?.totalSolved ?? '',
          lc?.easySolved ?? '',
          lc?.mediumSolved ?? '',
          lc?.hardSolved ?? '',
          lc?.contestRating ?? '',
          lc?.globalRanking ?? '',
          lc?.topPercentage ?? '',
          escapeCsvCell(lc?.contestBadge || ''),
          lc?.contestsAttended ?? '',
          lc?.totalSubmissions ?? '',
          lc?.totalActiveDays ?? '',
          lc?.currentStreak ?? '',
          lc?.longestStreak ?? '',
          lc?.badgesCount ?? '',
          escapeCsvCell(lc?.lastSyncedAt ? lc.lastSyncedAt.toISOString() : ''),
          escapeCsvCell(lc?.lastError || ''),
        ];
        res.write(`${row.join(',')}\n`);
      }
      if (students.length < BATCH_SIZE) break;
      cursorId = students[students.length - 1].id;
    }
    res.end();
  }),
);

export default studentLeetCodeRouter;
