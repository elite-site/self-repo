import { Request } from 'express';
import path from 'path';
import { PassThrough, Readable } from 'stream';
import * as repo from '../students.repository';
import { env } from '../../../config/env';
import { INTERNAL_EVENT_ID } from '../../../config/constants';
import { driveService } from '../../media';
import { ActivityService } from '../../admin/services/activity.service';
import { getMaxVideoSizeMb } from '../../../services/limits.service';
import { ValidationService } from '../../../services/validation.service';
import { AppError, ValidationError } from '../../../utils/appError';
import { deleteStoredFile, recordStudentVideoSubmission } from './videoRecord.service';
import { invalidateAllVideoCaches } from './videoStream.service';
import {
  validateVideoSessionPayload,
  validateVideoStreamHeaders,
} from '../schemas/video.schema';

const EVENT_ID = INTERNAL_EVENT_ID;
const EVENT_NAME = 'Self Introduction';

export async function withdrawStudentVideo(studentId: string): Promise<void> {
  const student = await repo.findStudentRollNoAndName(studentId);
  if (!student) {
    throw new AppError('NOT_FOUND', 'Student account not found.', 404, 'video.service:withdrawStudentVideo');
  }

  const [submissions, introVideos] = await Promise.all([
    repo.findSubmissionsForRollNo(student.rollNo),
    repo.findIntroVideosForStudent(studentId),
  ]);

  if (submissions.length === 0 && introVideos.length === 0) {
    throw new AppError('NOT_FOUND', 'You have no submitted video to delete.', 404, 'video.service:withdrawStudentVideo');
  }

  const fileIds = new Set<string>();
  for (const s of submissions) {
    if (s.videoDriveId) fileIds.add(s.videoDriveId);
  }
  for (const v of introVideos) {
    if (v.driveFileId) fileIds.add(v.driveFileId);
  }
  const cleanRollNo = student.rollNo.toUpperCase().replace(/[^a-zA-Z0-9]/g, '');
  const folderPath = submissions[0]?.driveFolderPath || `Students/${cleanRollNo}`;

  await repo.deleteStudentVideoRecordsTransaction(
    submissions.map((s) => s.id),
    introVideos.map((v) => v.id)
  );

  for (const fileId of fileIds) {
    deleteStoredFile(fileId, folderPath);
  }

  invalidateAllVideoCaches({
    studentId,
    rollNo: student.rollNo,
    introVideoIds: introVideos.map((v) => v.id),
    submissionIds: submissions.map((s) => s.id),
    driveFileIds: Array.from(fileIds),
  });

  ActivityService.logNonBlocking({
    eventId: EVENT_ID,
    category: 'APPLICATION',
    action: 'Student deleted introduction video',
    details: `Roll: ${student.rollNo}, files removed: ${fileIds.size}`,
    applicantName: student.name,
    userEmail: student.rollNo,
    status: 'SUCCESS',
  });
}

export async function setVideoVisibility(studentId: string, isPublic: boolean) {
  const introVideo = await repo.findLatestIntroVideo(studentId);

  if (!introVideo || !introVideo.driveFileId) {
    throw new AppError('NO_VIDEO', 'Upload an introduction video first.', 404, 'video.service:setVideoVisibility');
  }

  if (isPublic && introVideo.status !== 'APPROVED') {
    throw new AppError('NOT_APPROVED', 'Your video is still awaiting faculty approval, so it cannot be published yet.', 409, 'video.service:setVideoVisibility');
  }

  const updated = await repo.updateIntroVideoVisibility(introVideo.id, isPublic);


  return {
    success: true,
    isPublic: updated.isPublic,
    publishedAt: updated.publishedAt,
    message: isPublic
      ? 'Your video is now visible on the public page.'
      : 'Your video has been removed from the public page.',
  };
}

export async function createVideoSession(studentId: string, body: any, clientOrigin?: string) {
  const student = await repo.findStudentForSession(studentId);

  if (!student) {
    throw new AppError('NOT_FOUND', 'Student account not found.', 404, 'video.service:createVideoSession');
  }

  const maxVideoSizeMb = await getMaxVideoSizeMb();
  const { sizeNum, cleanMime, ext } = validateVideoSessionPayload(body, maxVideoSizeMb);

  if (driveService.isUsingMock) {
    throw new AppError(
      'NOT_IMPLEMENTED',
      'Direct Google Drive upload is not supported in mock mode.',
      501,
      'video.service:createVideoSession',
      undefined,
      { sessionUrl: null }
    );
  }

  const { folderId } = await driveService.resolveStudentFolder({
    eventName: EVENT_NAME,
    eventYear: env.EVENT_YEAR,
    year: student.year,
    section: student.section,
    branch: student.branch,
    rollNo: student.rollNo,
    name: student.name,
  });

  const fileExt = ext ? `.${ext}` : '.mp4';
  const clean = (s: string) => s.toUpperCase().replace(/[^a-zA-Z0-9]/g, '');
  const videoFileName = `${clean(student.rollNo)}_video${fileExt}`;

  const sessionUrl = await driveService.createResumableUploadSession(
    videoFileName,
    cleanMime,
    sizeNum,
    folderId,
    clientOrigin,
  );

  if (!sessionUrl) {
    throw new AppError(
      'NOT_IMPLEMENTED',
      'Direct Drive upload session could not be established.',
      501,
      'video.service:createVideoSession',
      undefined,
      { sessionUrl: null }
    );
  }

  const CHUNK_SIZE = 8 * 1024 * 1024;
  return { sessionUrl, chunkSize: CHUNK_SIZE };
}

export async function completeVideoUpload(studentId: string, driveFileId: string) {
  const student = await repo.findStudentForSession(studentId);

  if (!student) {
    throw new AppError('NOT_FOUND', 'Student account not found.', 404, 'video.service:completeVideoUpload');
  }

  const { folderId, relativePath } = await driveService.resolveStudentFolder({
    eventName: EVENT_NAME,
    eventYear: env.EVENT_YEAR,
    year: student.year,
    section: student.section,
    branch: student.branch,
    rollNo: student.rollNo,
    name: student.name,
  });

  const maxVideoSizeMb = await getMaxVideoSizeMb();
  const maxBytes = maxVideoSizeMb * 1024 * 1024;

  const verifyResult = await driveService.verifyUploadedVideoFile(driveFileId, folderId, maxBytes);

  if (!verifyResult.valid || !verifyResult.fileMeta) {
    deleteStoredFile(driveFileId, relativePath);
    throw new AppError('VALIDATION_ERROR', verifyResult.error || 'Video validation failed.', 400, 'video.service:completeVideoUpload');
  }

  const submission = await recordStudentVideoSubmission({
    student,
    driveFileId,
    origFilename: verifyResult.fileMeta.name,
    rawMime: verifyResult.fileMeta.mimeType,
    contentLength: verifyResult.fileMeta.size,
    relativePath,
    source: 'direct',
  });

  return {
    id: submission.id,
    videoDriveId: driveFileId,
  };
}

async function bufferLeadingStreamBytes(
  stream: Readable,
  maxBytes: number = 4100,
): Promise<{ head: Buffer; replay: Readable; ended: boolean }> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  let ended = false;

  await new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      stream.off('data', onData);
      stream.off('end', onEnd);
      stream.off('error', onError);
    };

    const onData = (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      chunks.push(buf);
      totalBytes += buf.length;
      if (totalBytes >= maxBytes) {
        stream.pause();
        cleanup();
        resolve();
      }
    };

    const onEnd = () => {
      ended = true;
      cleanup();
      resolve();
    };

    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };

    stream.on('data', onData);
    stream.on('end', onEnd);
    stream.on('error', onError);
  });

  const buffered = Buffer.concat(chunks);
  const head = buffered.subarray(0, maxBytes);

  if (ended) {
    return { head, replay: Readable.from([buffered]), ended: true };
  }

  const replay = new PassThrough();
  if (buffered.length > 0) {
    replay.write(buffered);
  }
  stream.on('error', (err) => {
    if (!replay.destroyed) replay.destroy(err);
  });
  stream.pipe(replay);
  return { head, replay, ended: false };
}

export async function streamVideoUpload(studentId: string, req: Request) {
  const student = await repo.findStudentForSession(studentId);

  if (!student) {
    req.resume();
    throw new AppError('NOT_FOUND', 'Student account not found.', 404, 'video.service:streamVideoUpload');
  }


  const maxVideoSizeMb = env.MAX_VIDEO_SIZE_MB;
  let parsedHeaders;
  try {
    parsedHeaders = validateVideoStreamHeaders(req.headers, maxVideoSizeMb, student.rollNo);
  } catch (err) {
    req.resume();
    throw err;
  }

  const { contentLength, rawMime, origFilename } = parsedHeaders;

  const { head, replay, ended } = await bufferLeadingStreamBytes(req, 4100);
  const magicCheck = await ValidationService.validateVideoBuffer(head, origFilename, contentLength);
  if (!magicCheck.valid) {
    if (!ended) {
      replay.destroy();
      req.resume();
    }
    throw new ValidationError(magicCheck.error || 'Unsupported video file format.');
  }

  const { folderId, relativePath } = await driveService.resolveStudentFolder({
    eventName: EVENT_NAME,
    eventYear: env.EVENT_YEAR,
    year: student.year,
    section: student.section,
    branch: student.branch,
    rollNo: student.rollNo,
    name: student.name,
  });

  const ext = path.extname(origFilename) || '.mp4';
  const clean = (s: string) => s.toUpperCase().replace(/[^a-zA-Z0-9]/g, '');
  const videoFileName = `${clean(student.rollNo)}_video${ext}`;

  const sessionUrl = await driveService.createResumableUploadSession(
    videoFileName,
    rawMime,
    contentLength,
    folderId,
  );

  const driveFileId = await driveService.streamUploadToDrive(
    sessionUrl,
    rawMime,
    contentLength,
    replay,
    { relativePath, fileName: videoFileName },
  );

  const submission = await recordStudentVideoSubmission({
    student,
    driveFileId,
    origFilename,
    rawMime,
    contentLength,
    relativePath,
    source: 'stream',
  });

  return {
    id: submission.id,
    videoDriveId: driveFileId,
  };
}
