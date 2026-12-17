import fs from 'fs';
import path from 'path';
import {
  RateLimitError,
  NotFoundError,
  ForbiddenError,
  ValidationError,
} from '../../utils/appError';
import { logger } from '../../utils/logger';
import * as repo from './repository';
import {
  validateDraftStep,
  validateResumePayload,
  type ResumePayload,
} from './schemas';
import { env } from '../../config/env';
import { isProductionEnv } from '../../config/env';
import { driveService } from '../media/drive';
import { sendEmail } from '../email/email.adapter';
import { ActivityService } from '../admin/services/activity.service';
import { prisma } from '../../infrastructure/prisma';
import { adoptStudentResumeBuffer } from '../students';
import type { ResumeJobDTO } from './types';
import { RESUME_STEP_LABELS } from './types';
import { buildResumePrefill } from './prefill';

/** Save (autosave) a single resume draft step. Never blocks on content quality. */
export async function saveResumeDraft(studentId: string, step: number, data: unknown) {
  if (!Number.isInteger(step) || step < 1 || step > 8) {
    throw new ForbiddenError(
      `Step ${step} is not a valid resume section.`,
      'RESUME_DRAFT_INVALID_STEP',
    );
  }

  const validated = validateDraftStep(step, data);
  if (!validated.ok) {
    const details = (validated.details ?? []).map(
      (d) => ({
        field: String((d as { field: unknown }).field),
        message: String((d as { message: unknown }).message),
      }),
    );
    throw new ValidationError('Please fix the fields below.', details);
  }

  const saved = await repo.upsertResumeDraft(studentId, step, validated.data);
  return { step, data: saved.data, updatedAt: saved.updatedAt };
}

/** Get a single draft step for the owning student. */
export async function getResumeDraft(studentId: string, step: number) {
  const draft = await repo.findResumeDraft(studentId, step);
  if (!draft) return null;
  return { step: draft.step, data: draft.data, updatedAt: draft.updatedAt };
}

/** List all draft steps for the owning student (review / resume-where-you-left-off). */
export async function listResumeDrafts(studentId: string) {
  const drafts = await repo.listResumeDrafts(studentId);
  return drafts.map((d) => ({
    step: d.step,
    label: RESUME_STEP_LABELS[d.step as keyof typeof RESUME_STEP_LABELS],
    data: d.data,
    updatedAt: d.updatedAt,
  }));
}

/** Auto-grab student info, links, skills, projects, achievements and certificates. */
export async function getResumePrefill(studentId: string) {
  const sources = await repo.findResumePrefillSources(studentId);
  if (!sources) {
    throw new NotFoundError('Student account not found.', 'STUDENT_NOT_FOUND');
  }
  return buildResumePrefill(sources);
}

/** Queue a PDF build job. Returns immediately (202). */
export async function createResumeJob(studentId: string, body: unknown) {
  const validated = validateResumePayload(body);
  if (!validated.ok) {
    throw new ValidationError('Resume is incomplete.', validated.details);
  }
  const payload = validated.data as ResumePayload;

  // Rate limit: 5 generations per student per day (SEC-6).
  const today = await repo.countJobsToday(studentId);
  if (today >= env.RESUME_RATE_LIMIT_DAY) {
    logger.warn('[Resume] Daily rate limit reached', { studentId, today });
    throw new RateLimitError(
      'You have reached the daily limit for PDF generations. Try again tomorrow.',
      'RESUME_RATE_LIMITED',
    );
  }

  const job = await repo.createResumeJob(studentId, payload.template, payload);
  const totalQueued = await repo.countQueuedTotal();
  return {
    jobId: job.id,
    status: job.status,
    totalQueued,
    queuePosition: null,
    message: 'Your PDF build is queued. We will notify you when it is ready.',
  };
}

/** Get a job's status plus queue position, for polling. Student-owned only. */
export async function getResumeJobStatus(studentId: string, id: string) {
  const job = await repo.findResumeJobByIdAndStudent(id, studentId);
  if (!job) {
    throw new NotFoundError('Resume job not found.', 'RESUME_JOB_NOT_FOUND');
  }

  const position =
    job.status === 'QUEUED'
      ? await repo.countQueuedBefore(id)
      : null;

  const dto: ResumeJobDTO = {
    id: job.id,
    status: job.status,
    template: job.template,
    // Never expose internal storage IDs/paths to clients.
    filePath: job.filePath ? '[stored]' : null,
    errorSummary: job.errorSummary,
    attempt: job.attempt,
    maxAttempts: job.maxAttempts,
    retryAt: job.retryAt?.toISOString() ?? null,
    emailedAt: job.emailedAt?.toISOString() ?? null,
    adoptedAt: job.adoptedAt?.toISOString() ?? null,
    discardedAt: job.discardedAt?.toISOString() ?? null,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
    queuePosition: position,
    downloadUrl:
      job.status === 'DONE' && job.filePath ? `/api/student/resume/jobs/${id}/download` : null,
  };
  return dto;
}

/** Resolve the file to stream for a completed, student-owned job. */
export async function resolveResumeDownload(studentId: string, id: string) {
  const job = await repo.findResumeJobByIdAndStudent(id, studentId);
  if (!job) {
    throw new NotFoundError('Resume job not found.', 'RESUME_JOB_NOT_FOUND');
  }
  if (job.status !== 'DONE') {
    throw new ForbiddenError('Your PDF is not ready yet.', 'RESUME_JOB_NOT_READY');
  }
  if (!job.filePath) {
    throw new NotFoundError('PDF file is missing.', 'RESUME_JOB_NOT_FOUND');
  }

  const filename = `resume_${job.studentId.slice(-6)}.pdf`;
  if (isProductionEnv()) {
    const streamed = await driveService.streamDriveFile(job.filePath);
    return {
      stream: streamed.stream,
      mimeType: streamed.mimeType || 'application/pdf',
      size: streamed.size,
      filename,
    };
  }
  const fs = await import('fs');
  const path = await import('path');
  const fullPath = path.resolve(env.RESUME_PDF_DIR, job.filePath);
  const stat = fs.statSync(fullPath);
  return {
    stream: fs.createReadStream(fullPath),
    mimeType: 'application/pdf',
    size: stat.size,
    filename,
  };
}

/** Admin-facing list of recent jobs. */
async function readJobPdf(job: { filePath: string | null; id: string }) {
  if (!job.filePath) throw new NotFoundError('PDF file is missing.', 'RESUME_JOB_NOT_FOUND');
  if (isProductionEnv()) {
    const streamed = await driveService.streamDriveFile(job.filePath);
    const chunks: Buffer[] = [];
    for await (const chunk of streamed.stream as AsyncIterable<Buffer | string>) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }
  const fullPath = path.resolve(env.RESUME_PDF_DIR, job.filePath);
  return fs.readFileSync(fullPath);
}

async function deleteJobPdf(job: { filePath: string | null }) {
  if (!job.filePath) return;
  if (isProductionEnv()) {
    try { await driveService.deleteFileById(job.filePath, 'Resumes'); } catch (err) {
      logger.warn('[Resume] Failed to delete generated resume file from Drive', { err: String(err) });
    }
    return;
  }
  const fullPath = path.resolve(env.RESUME_PDF_DIR, job.filePath);
  try { if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath); } catch (err) {
    logger.warn('[Resume] Failed to delete generated resume local file', { err: String(err) });
  }
}

export async function adoptGeneratedResume(studentId: string, jobId: string) {
  const job = await repo.findResumeJobByIdAndStudent(jobId, studentId);
  if (!job) throw new NotFoundError('Resume job not found.', 'RESUME_JOB_NOT_FOUND');
  if (job.status !== 'DONE') throw new ForbiddenError('Your PDF is not ready yet.', 'RESUME_JOB_NOT_READY');

  const buffer = await readJobPdf(job);
  const student = await prisma.student.findUnique({ where: { id: studentId }, select: { rollNo: true, name: true } });
  const roll = (student?.rollNo || 'student').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const result = await adoptStudentResumeBuffer(studentId, {
    buffer,
    originalname: `${roll}_resume.pdf`,
    mimetype: 'application/pdf',
    size: buffer.length,
  });

  // Remove generated artifact after it has been copied into the official resume record.
  await deleteJobPdf(job);
  await repo.updateResumeJob(jobId, { adoptedAt: new Date(), filePath: null });
  ActivityService.logNonBlocking({
    category: 'FILE_UPLOAD',
    action: 'Resume builder: saved generated PDF as official resume',
    details: `studentId=${studentId}; jobId=${jobId}`,
    status: 'SUCCESS',
  });
  return { ok: true, resume: result };
}

export async function discardGeneratedResume(studentId: string, jobId: string) {
  const job = await repo.findResumeJobByIdAndStudent(jobId, studentId);
  if (!job) throw new NotFoundError('Resume job not found.', 'RESUME_JOB_NOT_FOUND');
  if (job.status !== 'DONE' && job.status !== 'FAILED') {
    throw new ForbiddenError('Only completed or failed jobs can be discarded.', 'RESUME_JOB_NOT_READY');
  }

  const student = await prisma.student.findUnique({ where: { id: studentId }, select: { email: true, name: true } });

  // Send copy by email before deleting the stored file (no-save path).
  if (student?.email && job.status === 'DONE' && job.filePath) {
    try {
      const buffer = await readJobPdf(job);
      const sizeMb = buffer.length / (1024 * 1024);
      const attachments = sizeMb < 5
        ? [{ content: buffer, filename: 'resume.pdf', contentType: 'application/pdf' }]
        : undefined;
      await sendEmail({
        to: student.email,
        subject: 'Your resume PDF copy',
        text: `Hi ${student.name || 'there'},\n\nYou chose not to save this generated resume as your official showcase resume. ${attachments ? 'A copy is attached to this email.' : 'The generated file was removed; you can generate it again anytime from the portal.'}\n\n— ELITE Committee`,
        html: `<p>Hi ${student.name || 'there'},</p><p>You chose not to save this generated resume as your official showcase resume. ${attachments ? 'A copy is attached to this email.' : 'The generated file was removed; you can generate it again anytime from the portal.'}</p><p>— ELITE Committee</p>`,
        ...(attachments ? { attachments } : {}),
      });
    } catch (err) {
      // Non-fatal: user asked to discard; log and continue with deletion (ERR-9).
      logger.warn('[Resume] Failed to send discard copy email', { err: String(err), jobId });
    }
  }

  await deleteJobPdf(job);
  await repo.updateResumeJob(jobId, { status: 'DISCARDED', filePath: null, discardedAt: new Date() });
  ActivityService.logNonBlocking({
    category: 'FILE_UPLOAD',
    action: 'Resume builder: discarded generated PDF',
    details: `studentId=${studentId}; jobId=${jobId}`,
    status: 'INFO',
  });
  return { ok: true };
}

export async function listResumeJobsForAdmin(limit = 50) {
  return repo.listResumeJobsForAdmin(limit);
}
