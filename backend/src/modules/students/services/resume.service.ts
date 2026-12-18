import path from 'path';
import * as repo from '../students.repository';
import { env } from '../../../config/env';
import { INTERNAL_EVENT_ID } from '../../../config/constants';
import { driveService } from '../../media';
import { ActivityService } from '../../admin/services/activity.service';
import { AppError, NotFoundError, ValidationError } from '../../../utils/appError';
import { logger } from '../../../utils/logger';
import { ValidationService } from '../../../services/validation.service';
import { buildMediaVersionToken } from '../../public/mediaStream.helper';

const EVENT_ID = INTERNAL_EVENT_ID;

export async function listStudentResumes(studentId: string) {
  const resumes = await repo.findStudentResumes(studentId);

  return resumes.map((r) => {
    const { driveFileId: _d, ...rest } = r;
    const viewUrl = r.id ? `/api/public/media/resume/${r.id}` : null;
    const thumbnailUrl = r.driveFileId
      ? `/api/public/media/thumbnail/resume/${r.id}?v=${encodeURIComponent(buildMediaVersionToken(r.driveFileId))}`
      : null;
    return {
      ...rest,
      hasFile: Boolean(r.driveFileId),
      viewUrl,
      fileUrl: viewUrl,
      thumbnailUrl,
    };
  });
}

export async function adoptStudentResumeBuffer(
  studentId: string,
  input: { buffer: Buffer; originalname: string; mimetype?: string; size: number },
) {
  const validation = await ValidationService.validatePdf(
    input.buffer,
    input.originalname,
    input.size,
  );
  if (!validation.valid) {
    throw new ValidationError(validation.error || 'Resume must be a valid PDF document.');
  }

  const [student, existingResume] = await Promise.all([
    repo.findStudentById(studentId),
    repo.findStudentResume(studentId),
  ]);

  if (!student) {
    throw new AppError('NOT_FOUND', 'Student account not found.', 404, 'resume.service:adoptStudentResumeBuffer');
  }

  const cleanRollNo = student.rollNo.toUpperCase().replace(/[^a-zA-Z0-9]/g, '');
  const relativePath = `Students/${cleanRollNo}`;

  if (existingResume?.driveFileId) {
    if (typeof driveService.cleanupFailedUpload === 'function') {
      try {
        await driveService.cleanupFailedUpload([existingResume.driveFileId]);
      } catch (e) {
        logger.warn('[resume.service:adoptStudentResumeBuffer] Failed cleanupFailedUpload on old resume:', { error: e });
      }
    }
    if (typeof driveService.deleteFileById === 'function') {
      try {
        await driveService.deleteFileById(existingResume.driveFileId, relativePath);
      } catch (e) {
        logger.warn('[resume.service:adoptStudentResumeBuffer] Failed to delete old resume:', { error: e });
      }
    }
  }
  if (typeof driveService.deleteFilesByPrefix === 'function') {
    await driveService.deleteFilesByPrefix(relativePath, `${cleanRollNo}_resume`).catch((err: unknown) => {
      logger.warn('[Resume] Failed to delete superseded resume files', { err: String(err) });
    });
  }

  const ext = path.extname(input.originalname) || '.pdf';
  const fileName = `${cleanRollNo}_resume${ext}`;

  const driveFileId = await driveService.uploadFile(
    {
      buffer: input.buffer,
      originalname: input.originalname,
      mimetype: input.mimetype || 'application/pdf',
      size: input.size,
    },
    fileName,
    env.GOOGLE_DRIVE_ROOT_FOLDER_ID || 'root',
    relativePath
  );

  const sizeMb = parseFloat((input.size / (1024 * 1024)).toFixed(2));

  let thumbnailBuffer: Buffer | null = null;
  if (driveFileId && typeof driveService.generateThumbnail === 'function') {
    try {
      thumbnailBuffer = await driveService.generateThumbnail(driveFileId, 'resume');
    } catch (thumbErr) {
      logger.warn('[resume.service:adoptStudentResumeBuffer] Failed to generate thumbnail:', { error: thumbErr });
    }
  }

  const resumeData = {
    driveFileId,
    filename: input.originalname,
    sizeMb,
    thumbnail: thumbnailBuffer,
    status: 'PENDING' as const,
    isPublic: false,
    reviewNote: null,
    reviewedBy: null,
    reviewedAt: null,
    submittedAt: new Date(),
  };

  const resume = await repo.upsertResume(existingResume?.id, studentId, resumeData);

  const { driveFileId: _d, thumbnail: _t, ...rest } = resume;
  const viewUrl = `/api/public/media/resume/${resume.id}`;
  const thumbnailUrl = driveFileId
    ? `/api/public/media/thumbnail/resume/${resume.id}?v=${encodeURIComponent(buildMediaVersionToken(driveFileId))}`
    : null;

  ActivityService.logNonBlocking({
    eventId: EVENT_ID,
    category: 'FILE_UPLOAD',
    action: 'Student saved generated resume as showcase',
    details: `Roll: ${student.rollNo}`,
    applicantName: student.name,
    userEmail: student.rollNo,
    status: 'SUCCESS',
  });

  return {
    ...rest,
    hasFile: true,
    viewUrl,
    fileUrl: viewUrl,
    thumbnailUrl,
  };
}

export async function uploadStudentResume(studentId: string, resumeFile: Express.Multer.File) {
  const result = await adoptStudentResumeBuffer(studentId, {
    buffer: resumeFile.buffer,
    originalname: resumeFile.originalname,
    mimetype: resumeFile.mimetype || 'application/pdf',
    size: resumeFile.size,
  });
  ActivityService.logNonBlocking({
    eventId: EVENT_ID,
    category: 'FILE_UPLOAD',
    action: 'Student uploaded resume',
    details: `StudentId: ${studentId}`,
    userEmail: studentId,
    status: 'SUCCESS',
  });
  return result;
}

export async function withdrawStudentResume(studentId: string): Promise<void> {
  const [student, existingResume] = await Promise.all([
    repo.findStudentRollNoAndName(studentId),
    repo.findStudentResume(studentId),
  ]);

  if (!student) {
    throw new AppError('NOT_FOUND', 'Student account not found.', 404, 'resume.service:withdrawStudentResume');
  }

  if (!existingResume) {
    throw new AppError('NOT_FOUND', 'You have no resume to delete.', 404, 'resume.service:withdrawStudentResume');
  }

  const fileId = existingResume.driveFileId;
  await repo.deleteResume(existingResume.id);

  if (fileId) {
    try {
      const cleanRollNo = student.rollNo.toUpperCase().replace(/[^a-zA-Z0-9]/g, '');
      if (typeof driveService.deleteFileById === 'function') {
        await driveService.deleteFileById(fileId, `Students/${cleanRollNo}`);
      }
    } catch (e) {
      logger.warn('[resume.service:withdrawStudentResume] Could not delete file:', { error: e });
    }
  }

  ActivityService.logNonBlocking({
    eventId: EVENT_ID,
    category: 'FILE_UPLOAD',
    action: 'Student deleted resume',
    details: `Roll: ${student.rollNo}`,
    applicantName: student.name,
    userEmail: student.rollNo,
    status: 'SUCCESS',
  });
}

export async function getResumeMediaForOwner(studentId: string): Promise<{ driveFileId: string; id: string }> {
  const resume = await repo.findStudentResume(studentId);
  if (!resume?.driveFileId) {
    throw new NotFoundError('Resume file not found.', 'MEDIA_NOT_FOUND');
  }
  return { driveFileId: resume.driveFileId, id: resume.id };
}
