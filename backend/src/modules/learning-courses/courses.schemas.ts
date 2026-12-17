import path from 'path';
import { AppError, ValidationError } from '../../utils/appError';
import { CourseLevel, CourseStatus, EnrolmentType, LessonType, CourseTargetType } from '@prisma/client';
import { ValidationService } from '../../services/validation.service';
import { extractDriveFileId } from '../media';
import * as driveMedia from '../media/drive';
import {
  BulkLessonItem,
  CourseDriveFolderPayload,
  CoursePrewarmPayload,
  CourseVideoCompletePayload,
  CourseVideoSessionPayload,
  CourseVideoStreamHeaders,
} from './courses.types';

const ALLOWED_VIDEO_EXTS = ['mp4', 'mov', 'webm', 'mkv'];

/**
 * Extracts a Google Drive folder ID from a Drive folder URL or raw ID.
 * Delegates to media/drive's `extractDriveFolderId` when available.
 */
export function extractDriveFolderId(input?: string | null): string | null {
  const shared = (driveMedia as { extractDriveFolderId?: (v?: string | null) => string | null }).extractDriveFolderId;
  if (typeof shared === 'function') {
    return shared(input);
  }
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch =
    trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/i) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/i);

  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }

  if (!trimmed.includes('/') && !trimmed.includes('?') && !trimmed.includes(':') && /^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

function safeDecodeHeader(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

export function parseCourseInput(body: any, isUpdate = false) {
  if (!body || typeof body !== 'object') throw new ValidationError('Request body must be an object');
  const {
    title,
    description,
    slug,
    thumbnailUrl,
    category,
    level,
    estimatedHours,
    status,
    enrolment,
    featured,
    dueAt,
    instructor,
    prerequisites,
    outcomes,
    skills,
    target,
    lessons,
    createDriveFolder,
    driveFolderUrl,
    driveFolderId,
  } = body;

  if (!isUpdate && (!title || typeof title !== 'string' || !title.trim())) {
    throw new ValidationError('Title is required', [{ field: 'title', message: 'Title is required' }]);
  }
  if (!isUpdate && (description === undefined || typeof description !== 'string')) {
    throw new ValidationError('Description is required', [{ field: 'description', message: 'Description is required' }]);
  }

  let resolvedDriveFolderId: string | null | undefined = undefined;
  const hasFolderInput = driveFolderId !== undefined || driveFolderUrl !== undefined;
  if (hasFolderInput) {
    const rawFolder =
      typeof driveFolderId === 'string' && driveFolderId.trim()
        ? driveFolderId.trim()
        : typeof driveFolderUrl === 'string' && driveFolderUrl.trim()
        ? driveFolderUrl.trim()
        : '';
    if (!rawFolder) {
      resolvedDriveFolderId = null;
    } else {
      const extracted = extractDriveFolderId(rawFolder);
      if (!extracted) {
        throw new ValidationError('Invalid Google Drive folder URL or ID', [
          { field: 'driveFolderUrl', message: 'Invalid Google Drive folder URL or ID' },
        ]);
      }
      resolvedDriveFolderId = extracted;
    }
  }

  const generatedSlug = slug
    ? String(slug).trim()
    : title
    ? String(title).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    : undefined;

  let parsedSkills: string[] | undefined = undefined;
  if (skills !== undefined) {
    if (Array.isArray(skills)) {
      parsedSkills = skills.map((s) => String(s).trim()).filter(Boolean);
    } else if (typeof skills === 'string') {
      parsedSkills = skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else {
      parsedSkills = [];
    }
  }

  let parsedTarget: { targetType: CourseTargetType; year?: number; section?: string; studentIds?: string[] } | undefined = undefined;
  if (target && typeof target === 'object') {
    if (['ALL', 'STUDENT', 'BATCH'].includes(target.targetType)) {
      parsedTarget = {
        targetType: target.targetType as CourseTargetType,
        year: target.year ? Number(target.year) : undefined,
        section: target.section ? String(target.section).trim() : undefined,
        studentIds: Array.isArray(target.studentIds) ? target.studentIds.map(String) : [],
      };
    }
  }

  let parsedLessons: BulkLessonItem[] | undefined = undefined;
  if (Array.isArray(lessons)) {
    parsedLessons = lessons.map((l: any, idx: number) => ({
      title: String(l.title || `Lesson ${idx + 1}`).trim(),
      type: (l.type as LessonType) || LessonType.YOUTUBE,
      youtubeVideoId: l.youtubeVideoId ? String(l.youtubeVideoId).trim() : null,
      url: l.url ? String(l.url).trim() : null,
      driveUrl: l.driveUrl ? String(l.driveUrl).trim() : undefined,
      driveVideoId: l.driveVideoId ? String(l.driveVideoId).trim() : undefined,
      driveFileId: l.driveFileId ? String(l.driveFileId).trim() : undefined,
      notes: l.notes ? String(l.notes).trim() : null,
      durationSec: l.durationSec !== undefined && l.durationSec !== null ? Number(l.durationSec) : null,
      order: l.order !== undefined ? Number(l.order) : idx + 1,
    }));
  }

  return {
    ...(title !== undefined && { title: String(title).trim() }),
    ...(generatedSlug !== undefined && { slug: generatedSlug }),
    ...(description !== undefined && { description: String(description).trim() }),
    ...(thumbnailUrl !== undefined && { thumbnailUrl: thumbnailUrl ? String(thumbnailUrl).trim() : null }),
    ...(category !== undefined && { category: category ? String(category).trim() : null }),
    ...(level !== undefined && { level: level ? (level as CourseLevel) : null }),
    ...(estimatedHours !== undefined && { estimatedHours: estimatedHours !== null ? Number(estimatedHours) : null }),
    ...(status !== undefined && { status: status as CourseStatus }),
    ...(enrolment !== undefined && { enrolment: enrolment as EnrolmentType }),
    ...(featured !== undefined && { featured: Boolean(featured) }),
    ...(dueAt !== undefined && { dueAt: dueAt ? new Date(dueAt) : null }),
    ...(instructor !== undefined && { instructor: instructor ? String(instructor).trim() : null }),
    ...(prerequisites !== undefined && { prerequisites: prerequisites ? String(prerequisites).trim() : null }),
    ...(outcomes !== undefined && { outcomes: outcomes ? String(outcomes).trim() : null }),
    ...(parsedSkills !== undefined && { skills: parsedSkills }),
    ...(parsedTarget !== undefined && { target: parsedTarget }),
    ...(parsedLessons !== undefined && { lessons: parsedLessons }),
    ...(resolvedDriveFolderId !== undefined && { driveFolderId: resolvedDriveFolderId }),
    ...(!isUpdate && createDriveFolder !== undefined && { createDriveFolder: Boolean(createDriveFolder) }),
  };
}

export function parseLessonInput(body: any, isUpdate = false) {
  if (!body || typeof body !== 'object') throw new ValidationError('Request body must be an object');
  const { title, type, order, youtubeVideoId, url, driveUrl, driveVideoId, driveFileId, notes, durationSec } = body;

  if (!isUpdate && (!title || typeof title !== 'string' || !title.trim())) {
    throw new ValidationError('Lesson title is required', [{ field: 'title', message: 'Title is required' }]);
  }

  return {
    ...(title !== undefined && { title: String(title).trim() }),
    ...(type !== undefined && { type: type as LessonType }),
    ...(order !== undefined && { order: Number(order) }),
    ...(youtubeVideoId !== undefined && { youtubeVideoId: youtubeVideoId ? String(youtubeVideoId).trim() : null }),
    ...(url !== undefined && { url: url ? String(url).trim() : null }),
    ...(driveUrl !== undefined && { driveUrl: driveUrl ? String(driveUrl).trim() : null }),
    ...(driveVideoId !== undefined && { driveVideoId: driveVideoId ? String(driveVideoId).trim() : null }),
    ...(driveFileId !== undefined && { driveFileId: driveFileId ? String(driveFileId).trim() : null }),
    ...(notes !== undefined && { notes: notes ? String(notes).trim() : null }),
    ...(durationSec !== undefined && { durationSec: durationSec !== null ? Number(durationSec) : null }),
  };
}

export function parseBulkLessonsInput(body: any): BulkLessonItem[] {
  if (!body || typeof body !== 'object') throw new ValidationError('Request body must be an object');
  if (!Array.isArray(body.lessons) || body.lessons.length === 0) {
    throw new ValidationError('lessons array is required and must not be empty');
  }

  return body.lessons.map((l: any, idx: number) => {
    if (!l.title || typeof l.title !== 'string' || !l.title.trim()) {
      throw new ValidationError(`Lesson at index ${idx} is missing a title`);
    }
    return {
      title: String(l.title).trim(),
      type: (l.type as LessonType) || LessonType.YOUTUBE,
      youtubeVideoId: l.youtubeVideoId ? String(l.youtubeVideoId).trim() : null,
      url: l.url ? String(l.url).trim() : null,
      driveUrl: l.driveUrl ? String(l.driveUrl).trim() : undefined,
      driveVideoId: l.driveVideoId ? String(l.driveVideoId).trim() : undefined,
      driveFileId: l.driveFileId ? String(l.driveFileId).trim() : undefined,
      notes: l.notes ? String(l.notes).trim() : null,
      durationSec: l.durationSec !== undefined && l.durationSec !== null ? Number(l.durationSec) : null,
      order: l.order !== undefined ? Number(l.order) : idx + 1,
    };
  });
}

export function parseReorderLessonsInput(body: any) {
  if (!body || !Array.isArray(body.lessonIds)) {
    throw new ValidationError('lessonIds must be an array of string IDs', [{ field: 'lessonIds', message: 'Array required' }]);
  }
  return body.lessonIds.map(String);
}

export function parseAssignInput(body: any) {
  if (!body || typeof body !== 'object') throw new ValidationError('Request body must be an object');
  const { targetType, studentIds, year, section } = body;
  if (!targetType || !['ALL', 'STUDENT', 'BATCH'].includes(targetType)) {
    throw new ValidationError('Valid targetType (ALL, STUDENT, BATCH) is required');
  }
  return {
    targetType: targetType as CourseTargetType,
    studentIds: Array.isArray(studentIds) ? studentIds.map(String) : [],
    year: year !== undefined && year !== null ? Number(year) : undefined,
    section: section ? String(section).trim() : undefined,
  };
}

export function parseCourseDriveFolderInput(body: any): CourseDriveFolderPayload {
  if (!body || typeof body !== 'object') return {};
  const driveFolderUrl =
    typeof body.driveFolderUrl === 'string' && body.driveFolderUrl.trim()
      ? body.driveFolderUrl.trim()
      : undefined;
  const driveFolderId =
    typeof body.driveFolderId === 'string' && body.driveFolderId.trim()
      ? body.driveFolderId.trim()
      : undefined;
  return { driveFolderUrl, driveFolderId };
}

export function parseCourseVideoSessionInput(
  body: any,
  maxVideoSizeMb: number,
): CourseVideoSessionPayload & { ext: string } {
  if (!body || typeof body !== 'object') {
    throw new ValidationError('Request body must be an object');
  }
  const { fileName, fileSize, mimeType } = body;

  const sizeNum = typeof fileSize === 'number' ? fileSize : parseInt(String(fileSize ?? '0'), 10);
  if (!sizeNum || Number.isNaN(sizeNum) || sizeNum <= 0) {
    throw new ValidationError('Valid fileSize is required.', [
      { field: 'fileSize', message: 'Valid fileSize is required.' },
    ]);
  }

  const maxBytes = maxVideoSizeMb * 1024 * 1024;
  if (sizeNum > maxBytes) {
    throw new AppError(
      'FILE_TOO_LARGE',
      `Video must be under ${maxVideoSizeMb} MB.`,
      413,
      'courses.schemas:parseCourseVideoSessionInput',
    );
  }

  const cleanMime = typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : '';
  if (!cleanMime || (!cleanMime.startsWith('video/') && !ValidationService.ALLOWED_VIDEO_MIMES.includes(cleanMime))) {
    throw new ValidationError('Only video files are allowed.', [
      { field: 'mimeType', message: 'Only video files are allowed.' },
    ]);
  }

  const cleanFileName = typeof fileName === 'string' ? fileName.trim() : '';
  const ext = path.extname(cleanFileName).toLowerCase().replace(/^\./, '');
  if (!cleanFileName || (ext && !ALLOWED_VIDEO_EXTS.includes(ext))) {
    throw new ValidationError('Unsupported video format. Allowed formats: MP4, MOV, WebM, MKV.', [
      { field: 'fileName', message: 'Unsupported video format.' },
    ]);
  }

  return {
    fileName: cleanFileName,
    fileSize: sizeNum,
    mimeType: cleanMime,
    ext,
  };
}

export function parseCourseVideoCompleteInput(body: any): CourseVideoCompletePayload {
  if (!body || typeof body !== 'object') {
    throw new ValidationError('Request body must be an object');
  }
  const rawId = typeof body.driveFileId === 'string' ? body.driveFileId.trim() : '';
  const driveFileId = extractDriveFileId(rawId) || rawId;
  if (!driveFileId) {
    throw new ValidationError('Valid driveFileId is required.', [
      { field: 'driveFileId', message: 'Valid driveFileId is required.' },
    ]);
  }

  const parsedDuration =
    body.durationSec !== undefined && body.durationSec !== null && body.durationSec !== ''
      ? Math.round(Number(body.durationSec))
      : undefined;

  if (parsedDuration !== undefined && (!Number.isFinite(parsedDuration) || parsedDuration < 0)) {
    throw new ValidationError('durationSec must be a non-negative number');
  }

  return {
    driveFileId,
    title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : undefined,
    durationSec: parsedDuration !== undefined ? parsedDuration : undefined,
    notes: body.notes !== undefined ? (body.notes ? String(body.notes).trim() : null) : undefined,
    order: body.order !== undefined && body.order !== null ? Number(body.order) : undefined,
    lessonId: typeof body.lessonId === 'string' && body.lessonId.trim() ? body.lessonId.trim() : undefined,
    createLesson: body.createLesson !== undefined ? Boolean(body.createLesson) : undefined,
  };
}

export interface ParsedCourseStreamMeta extends CourseVideoStreamHeaders {
  createLesson: boolean;
  lessonId?: string;
  durationSec?: number;
  order?: number;
  notes?: string;
}

export function parseCourseVideoStreamHeaders(
  headers: Record<string, any>,
  query: Record<string, any>,
  maxVideoSizeMb: number,
): ParsedCourseStreamMeta {
  const contentLength = parseInt(String(headers['content-length'] ?? '0'), 10);
  if (!contentLength || Number.isNaN(contentLength) || contentLength <= 0) {
    throw new AppError(
      'LENGTH_REQUIRED',
      'Content-Length header is required.',
      411,
      'courses.schemas:parseCourseVideoStreamHeaders',
    );
  }

  const maxBytes = maxVideoSizeMb * 1024 * 1024;
  if (contentLength > maxBytes) {
    throw new AppError(
      'FILE_TOO_LARGE',
      `Video must be under ${maxVideoSizeMb} MB.`,
      413,
      'courses.schemas:parseCourseVideoStreamHeaders',
    );
  }

  const rawMime = String(headers['x-mime-type'] || headers['content-type'] || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (!rawMime || (!rawMime.startsWith('video/') && !ValidationService.ALLOWED_VIDEO_MIMES.includes(rawMime))) {
    throw new ValidationError('Only video files are allowed.');
  }

  const decodedName =
    safeDecodeHeader(headers['x-file-name']) ||
    safeDecodeHeader(headers['x-filename']) ||
    `lecture_${Date.now()}.mp4`;
  const ext = path.extname(decodedName).toLowerCase().replace(/^\./, '');
  if (ext && !ALLOWED_VIDEO_EXTS.includes(ext)) {
    throw new ValidationError('Unsupported video format. Allowed formats: MP4, MOV, WebM, MKV.');
  }

  const title = safeDecodeHeader(headers['x-lesson-title']) || safeDecodeHeader(headers['x-title']);
  const lessonId =
    (typeof headers['x-lesson-id'] === 'string' && headers['x-lesson-id'].trim()) ||
    (typeof query?.lessonId === 'string' && query.lessonId.trim()) ||
    undefined;
  const createLesson =
    headers['x-create-lesson'] === 'true' ||
    headers['x-create-lesson'] === '1' ||
    query?.createLesson === 'true' ||
    query?.createLesson === '1';

  const rawDuration = headers['x-duration-sec'] ?? query?.durationSec;
  let durationSec: number | undefined;
  if (rawDuration !== undefined && rawDuration !== null && rawDuration !== '') {
    const parsed = Math.round(Number(rawDuration));
    if (Number.isFinite(parsed) && parsed >= 0) {
      durationSec = parsed;
    }
  }

  const rawOrder = headers['x-order'] ?? query?.order;
  let order: number | undefined;
  if (rawOrder !== undefined && rawOrder !== null && rawOrder !== '') {
    const parsed = Number(rawOrder);
    if (Number.isFinite(parsed)) {
      order = parsed;
    }
  }

  const notes = safeDecodeHeader(headers['x-notes']);

  return {
    contentLength,
    mimeType: rawMime,
    fileName: decodedName,
    title,
    createLesson,
    lessonId,
    durationSec,
    order,
    notes,
  };
}

export function parseCoursePrewarmInput(body: any): CoursePrewarmPayload {
  if (!body || typeof body !== 'object') {
    return { limit: 5 };
  }

  let lessonIds: string[] | undefined;
  if (body.lessonIds !== undefined) {
    if (!Array.isArray(body.lessonIds)) {
      throw new ValidationError('lessonIds must be an array of lesson IDs');
    }
    lessonIds = body.lessonIds.map((id: unknown) => String(id).trim()).filter(Boolean);
  }

  let limit = 5;
  if (body.limit !== undefined && body.limit !== null) {
    const parsed = Math.floor(Number(body.limit));
    if (!Number.isFinite(parsed) || parsed < 1) {
      throw new ValidationError('limit must be a positive integer');
    }
    limit = Math.min(50, parsed);
  }

  return { lessonIds, limit };
}
