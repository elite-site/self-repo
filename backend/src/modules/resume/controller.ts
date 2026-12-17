import { Request, Response } from 'express';
import {
  saveResumeDraft,
  getResumeDraft,
  listResumeDrafts,
  getResumePrefill,
  createResumeJob,
  getResumeJobStatus,
  resolveResumeDownload,
  adoptGeneratedResume,
  discardGeneratedResume,
  listResumeJobsForAdmin,
} from './service';

export async function saveDraft(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const { step, data } = req.body as { step?: unknown; data?: unknown };
  const result = await saveResumeDraft(studentId, Number(step), data);
  res.json({ ok: true, step: result.step, updatedAt: result.updatedAt });
}

export async function getDraft(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const step = Number(req.params.step);
  const result = await getResumeDraft(studentId, step);
  res.json({ ok: true, draft: result });
}

export async function listDrafts(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const drafts = await listResumeDrafts(studentId);
  res.json({ ok: true, drafts });
}

export async function getPrefill(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const prefill = await getResumePrefill(studentId);
  res.json({ ok: true, prefill });
}

export async function createJob(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const result = await createResumeJob(studentId, req.body);
  res.status(202).json({ ok: true, ...result });
}

export async function getJobStatus(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const dto = await getResumeJobStatus(studentId, req.params.id);
  res.json({ ok: true, job: dto });
}

export async function download(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const { stream, mimeType, size, filename } = await resolveResumeDownload(
    studentId,
    req.params.id,
  );

  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', String(size));
  res.setHeader('Cache-Control', 'private, no-store');
  stream.pipe(res);
}

export async function adoptJob(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const result = await adoptGeneratedResume(studentId, req.params.id);
  res.json(result);
}

export async function discardJob(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const result = await discardGeneratedResume(studentId, req.params.id);
  res.json(result);
}

export async function listJobsAdmin(_req: Request, res: Response): Promise<void> {
  const jobs = await listResumeJobsForAdmin(50);
  res.json({ ok: true, jobs });
}
