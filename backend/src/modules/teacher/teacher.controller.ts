import type { Request, Response } from 'express';
import { UnauthorizedError, ValidationError } from '../../utils/appError';
import {
  parseOrThrow,
  teacherCreateAnnouncementSchema,
  teacherCreateVoteSchema,
  teacherDecisionSchema,
  teacherRatingSchema,
  teacherRemarkSchema,
  teacherUpdateAnnouncementSchema,
  teacherUpdateVoteSchema,
} from './teacher.schemas';
import * as service from './teacher.service';
import type { TeacherModerationEntityType } from './teacher.types';

const ALLOWED_ENTITY_TYPES = new Set<TeacherModerationEntityType>([
  'videos',
  'resumes',
  'achievements',
  'certificates',
  'projects',
  'submissions',
]);

function requireActor(req: Request) {
  if (!req.adminUser?.userId) throw new UnauthorizedError('Authentication required.');
  return req.adminUser;
}

function parseEntityType(raw: string): TeacherModerationEntityType {
  const normalized = raw.toLowerCase() as TeacherModerationEntityType;
  if (!ALLOWED_ENTITY_TYPES.has(normalized)) {
    throw new ValidationError('Invalid moderation item type.');
  }
  return normalized;
}

function parseStudentsQuery(req: Request) {
  const rawScope = String(req.query.scope || '').toLowerCase();
  const scope: 'class' | 'all' | undefined =
    rawScope === 'all' ? 'all' : rawScope === 'class' ? 'class' : undefined;
  const rawYear = req.query.year !== undefined && req.query.year !== '' ? Number(req.query.year) : null;
  const year = rawYear !== null && Number.isInteger(rawYear) && rawYear >= 1 && rawYear <= 4 ? rawYear : null;
  const section = typeof req.query.section === 'string' && req.query.section.trim()
    ? req.query.section.trim().toUpperCase()
    : null;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const rawUploaded = String(req.query.uploaded || '');
  const uploaded: 'yes' | 'no' | '' = rawUploaded === 'yes' || rawUploaded === 'no' ? rawUploaded : '';
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

  return { scope, year, section, search, uploaded, page, limit };
}

export async function getMe(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const profile = await service.getTeacherProfile(actor);
  res.json(profile);
}

export async function listStudents(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const result = await service.listTeacherStudents(actor, parseStudentsQuery(req));
  res.setHeader('Cache-Control', 'no-store');
  res.json(result);
}

export async function exportStudents(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const { scope, year, section, search, uploaded } = parseStudentsQuery(req);
  const { filename, csv } = await service.exportTeacherStudentsCsv(actor, {
    scope,
    year,
    section,
    search,
    uploaded,
  });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
}

export async function getStudentDetail(req: Request, res: Response): Promise<void> {
  requireActor(req);
  const detail = await service.getTeacherStudentDetail(req.params.id);
  res.setHeader('Cache-Control', 'no-store');
  res.json(detail);
}

export async function listModeration(req: Request, res: Response): Promise<void> {
  requireActor(req);
  const type = String(req.query.type || 'all');
  const status = String(req.query.status || 'ALL');
  const rawPage = Number(req.query.page);
  const rawLimit = Number(req.query.limit);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(200, Math.floor(rawLimit)) : 50;
  const result = await service.listTeacherModeration(type, status, { page, limit });
  res.setHeader('Cache-Control', 'no-store');
  res.json(result);
}

export async function decideModeration(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const type = parseEntityType(req.params.type);
  const body = parseOrThrow(teacherDecisionSchema, req.body, 'Invalid moderation decision.');
  const result = await service.decideModerationAsTeacher(
    actor,
    type,
    req.params.id,
    body.action,
    body.note,
    body.publish,
  );
  res.json(result);
}

export async function rateSubmission(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const body = parseOrThrow(teacherRatingSchema, req.body, 'Invalid rating.');
  const result = await service.rateSubmissionAsTeacher(actor, req.params.id, body.rating);
  res.json(result);
}

export async function addRemark(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const type = parseEntityType(req.params.type);
  const body = parseOrThrow(teacherRemarkSchema, req.body, 'Invalid remark.');
  const remark = await service.addTeacherRemark(actor, type, req.params.id, body.note);
  res.status(201).json(remark);
}

export async function listVotes(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const result = await service.listTeacherVotes(actor);
  res.setHeader('Cache-Control', 'no-store');
  res.json(result);
}

export async function createVote(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const body = parseOrThrow(teacherCreateVoteSchema, req.body, 'Invalid voting campaign payload.');
  const created = await service.createTeacherVote(actor, body);
  res.status(201).json(created);
}

export async function updateVote(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const body = parseOrThrow(teacherUpdateVoteSchema, req.body, 'Invalid voting campaign update.');
  const updated = await service.updateTeacherVote(actor, req.params.id, body);
  res.json(updated);
}

export async function openVote(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const updated = await service.setTeacherVoteStatus(actor, req.params.id, 'ACTIVE');
  res.json(updated);
}

export async function closeVote(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const updated = await service.setTeacherVoteStatus(actor, req.params.id, 'CLOSED');
  res.json(updated);
}

export async function deleteVote(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const result = await service.deleteTeacherVote(actor, req.params.id);
  res.json(result);
}

export async function listAnnouncements(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const result = await service.listTeacherAnnouncements(actor);
  res.setHeader('Cache-Control', 'no-store');
  res.json(result);
}

export async function createAnnouncement(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const body = parseOrThrow(
    teacherCreateAnnouncementSchema,
    req.body,
    'Invalid announcement payload.',
  );
  const created = await service.createTeacherAnnouncement(actor, body);
  res.status(201).json(created);
}

export async function updateAnnouncement(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const body = parseOrThrow(
    teacherUpdateAnnouncementSchema,
    req.body,
    'Invalid announcement update.',
  );
  const updated = await service.updateTeacherAnnouncement(actor, req.params.id, body);
  res.json(updated);
}

export async function publishAnnouncement(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const published = await service.publishTeacherAnnouncement(actor, req.params.id);
  res.json(published);
}

export async function deleteAnnouncement(req: Request, res: Response): Promise<void> {
  const actor = requireActor(req);
  const result = await service.deleteTeacherAnnouncement(actor, req.params.id);
  res.json(result);
}

export async function getAnalytics(req: Request, res: Response): Promise<void> {
  requireActor(req);
  const result = await service.getTeacherAnalytics();
  res.setHeader('Cache-Control', 'no-store');
  res.json(result);
}
