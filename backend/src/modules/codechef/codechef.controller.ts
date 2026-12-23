import crypto from 'crypto';
import { Request, Response } from 'express';
import { env } from '../../config/env';
import { UnauthorizedError } from '../../utils/appError';
import * as service from './codechef.service';
import {
  parseConnectBody,
  parseVisibilityBody,
  parseAdminFilterQuery,
  parseLeaderboardQuery,
} from './codechef.schemas';
import { logActivityNonBlocking } from '../admin/services/activity.service';

export async function getStatus(req: Request, res: Response): Promise<void> {
  const studentId = req.student!.studentId;
  const status = await service.getStatus(studentId);
  res.setHeader('Cache-Control', 'private, no-cache');
  res.json(status);
}

export async function getDetails(req: Request, res: Response): Promise<void> {
  const studentId = req.student!.studentId;
  const details = await service.getDetails(studentId);
  res.setHeader('Cache-Control', 'private, max-age=60');
  res.json(details);
}

export async function connect(req: Request, res: Response): Promise<void> {
  const studentId = req.student!.studentId;
  const { handle } = parseConnectBody(req.body);
  const result = await service.connect(studentId, handle);
  res.json(result);
}

export async function sync(req: Request, res: Response): Promise<void> {
  const studentId = req.student!.studentId;
  const result = await service.sync(studentId);
  res.json(result);
}

export async function setVisibility(req: Request, res: Response): Promise<void> {
  const studentId = req.student!.studentId;
  const { showPublic } = parseVisibilityBody(req.body);
  const result = await service.setVisibility(studentId, showPublic);
  res.json(result);
}

export async function disconnect(req: Request, res: Response): Promise<void> {
  const studentId = req.student!.studentId;
  const result = await service.disconnect(studentId);
  res.json(result);
}

export async function getAdminStudents(req: Request, res: Response): Promise<void> {
  const query = parseAdminFilterQuery(req.query as Record<string, unknown>);
  const result = await service.getAdminStudents(query);
  res.json(result);
}

export async function getAdminLeaderboard(req: Request, res: Response): Promise<void> {
  const { year, limit } = parseLeaderboardQuery(req.query as Record<string, unknown>);
  const result = await service.getAdminLeaderboard(year, limit);
  res.json(result);
}

export async function getAdminStats(_req: Request, res: Response): Promise<void> {
  const stats = await service.getAdminStats();
  res.json(stats);
}

export async function getAdminStudentDetails(req: Request, res: Response): Promise<void> {
  const { studentId } = req.params;
  const details = await service.getDetails(studentId, { readOnly: true });
  res.json(details);
}

export async function adminResyncStudent(req: Request, res: Response): Promise<void> {
  const { studentId } = req.params;
  const userEmail = req.adminUser?.email || req.adminUser?.username || 'admin';
  const result = await service.adminResync(studentId);
  logActivityNonBlocking({
    userEmail,
    action: 'UPDATE_CODECHEF_RESYNC',
    category: 'ADMIN',
    details: JSON.stringify({ studentId, action: 'codechef_resync' }),
  });
  res.json(result);
}

export async function adminVerifyStudent(req: Request, res: Response): Promise<void> {
  const { studentId } = req.params;
  const userEmail = req.adminUser?.email || req.adminUser?.username || 'admin';
  const result = await service.adminVerify(studentId);
  logActivityNonBlocking({
    userEmail,
    action: 'UPDATE_CODECHEF_VERIFY',
    category: 'ADMIN',
    details: JSON.stringify({ studentId, action: 'codechef_manual_verify' }),
  });
  res.json(result);
}

export async function adminUnlinkStudent(req: Request, res: Response): Promise<void> {
  const { studentId } = req.params;
  const userEmail = req.adminUser?.email || req.adminUser?.username || 'admin';
  const result = await service.adminUnlink(studentId);
  logActivityNonBlocking({
    userEmail,
    action: 'DELETE_CODECHEF_UNLINK',
    category: 'ADMIN',
    details: JSON.stringify({ studentId, action: 'codechef_unlink' }),
  });
  res.json(result);
}

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function exportStudentsCsv(req: Request, res: Response): Promise<void> {
  const query = parseAdminFilterQuery(req.query as Record<string, unknown>);
  const chunkSize = 500;
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="codechef_students.csv"');
  res.write('Roll No,Name,Year,Section,Handle,Verified,Status,Rating,Stars,Solved,Contests,Last Synced\n');

  let page = 1;
  while (true) {
    const result = await service.getAdminStudents({ ...query, page, limit: chunkSize });
    if (result.students.length === 0) break;
    for (const s of result.students) {
      const row = [
        escapeCsvCell(s.rollNo),
        escapeCsvCell(s.name),
        s.year,
        escapeCsvCell(s.section),
        escapeCsvCell(s.handle || ''),
        s.verified,
        escapeCsvCell(s.status),
        s.currentRating ?? '',
        s.stars ?? '',
        s.totalSolved ?? '',
        s.totalContests ?? '',
        escapeCsvCell(s.lastSyncedAt || ''),
      ];
      res.write(`${row.join(',')}\n`);
    }
    if (page >= result.totalPages) break;
    page += 1;
  }
  res.end();
}

export async function handleInternalSyncTick(req: Request, res: Response): Promise<void> {
  const secretHeader =
    (req.headers['x-internal-secret'] as string | undefined) ||
    ((req.headers['authorization'] as string | undefined) || '').replace(/^Bearer\s+/i, '');

  const expected = env.INTERNAL_SYNC_SECRET || '';
  const a = Buffer.from(secretHeader, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (!expected || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new UnauthorizedError('Invalid or missing internal sync secret');
  }

  const parsedLimit = parseInt((req.query.limit as string) || '10', 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(100, Math.max(1, parsedLimit)) : 10;
  const result = await service.syncScheduledBatch(limit);
  res.json(result);
}
