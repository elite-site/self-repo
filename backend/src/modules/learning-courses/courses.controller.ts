import { Request, Response } from 'express';
import { env } from '../../config/env';
import { logger } from '../../utils/logger';
import { coursesService } from './courses.service';
import {
  parseCourseInput,
  parseLessonInput,
  parseReorderLessonsInput,
  parseAssignInput,
  parseBulkLessonsInput,
  parseCourseDriveFolderInput,
  parseCourseVideoSessionInput,
  parseCourseVideoCompleteInput,
  parseCoursePrewarmInput,
} from './courses.schemas';

function extractValidatedClientOrigin(req: Request): string | undefined {
  const rawOrigin = (req.headers.origin || req.headers.referer || '').trim();
  if (!rawOrigin) return undefined;
  try {
    const parsed = new URL(rawOrigin);
    const originNormalized = parsed.origin.trim().replace(/\/$/, '');
    if (
      env.ALLOWED_ORIGINS.includes(originNormalized) ||
      /^https:\/\/[a-z0-9_.-]+(\.netlify\.app|\.onrender\.com|\.vercel\.app)$/i.test(originNormalized) ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(originNormalized)
    ) {
      return originNormalized;
    }
  } catch (err) {
    logger.warn('Failed to parse origin header in course video session', { rawOrigin, error: err });
  }
  return undefined;
}

export async function getStudentCourses(req: Request, res: Response) {
  const result = await coursesService.listStudentCourses(req.student?.studentId || '', req.query);
  res.json(result);
}

export async function getStudentCourse(req: Request, res: Response) {
  const result = await coursesService.getStudentCourse(req.params.slugOrId, req.student?.studentId);
  res.json(result);
}

export async function enrollCourse(req: Request, res: Response) {
  const result = await coursesService.enrollStudent(req.params.id, req.student!.studentId);
  res.status(201).json(result);
}

export async function getLessonTranscript(req: Request, res: Response) {
  const result = await coursesService.getLessonTranscript(req.params.id, req.student?.studentId);
  res.json(result);
}

export async function getAdminCourses(req: Request, res: Response) {
  const result = await coursesService.listAdminCourses(req.query);
  res.json(result);
}

export async function getAdminCourse(req: Request, res: Response) {
  const result = await coursesService.getAdminCourse(req.params.id);
  res.json(result);
}

export async function createCourse(req: Request, res: Response) {
  const data = parseCourseInput(req.body, false);
  const result = await coursesService.createCourse(data, req.adminUser);
  res.status(201).json(result);
}

export async function updateCourse(req: Request, res: Response) {
  const data = parseCourseInput(req.body, true);
  const result = await coursesService.updateCourse(req.params.id, data, req.adminUser);
  res.json(result);
}

export async function deleteCourse(req: Request, res: Response) {
  const result = await coursesService.deleteCourse(req.params.id, req.adminUser);
  res.json(result);
}

export async function createLesson(req: Request, res: Response) {
  const data = parseLessonInput(req.body, false);
  const result = await coursesService.createLesson(req.params.id, data);
  res.status(201).json(result);
}

export async function bulkCreateLessons(req: Request, res: Response) {
  const lessons = parseBulkLessonsInput(req.body);
  const result = await coursesService.bulkCreateLessons(req.params.id, lessons);
  res.status(201).json(result);
}

export async function updateLesson(req: Request, res: Response) {
  const data = parseLessonInput(req.body, true);
  const result = await coursesService.updateLesson(req.params.lessonId, data);
  res.json(result);
}

export async function deleteLesson(req: Request, res: Response) {
  const result = await coursesService.deleteLesson(req.params.lessonId);
  res.json(result);
}

export async function reorderLessons(req: Request, res: Response) {
  const lessonIds = parseReorderLessonsInput(req.body);
  const result = await coursesService.reorderLessons(lessonIds);
  res.json(result);
}

export async function assignCourse(req: Request, res: Response) {
  const payload = parseAssignInput(req.body);
  const result = await coursesService.assignCourse(req.params.id, payload, req.adminUser);
  res.json(result);
}

export async function getCourseEnrollments(req: Request, res: Response) {
  const result = await coursesService.getCourseEnrollments(req.params.id, req.query);
  res.json(result);
}

export async function getYouTubePreview(req: Request, res: Response) {
  const result = await coursesService.getYouTubePreview(req.query.url as string);
  res.json(result);
}

export async function getYouTubePlaylist(req: Request, res: Response) {
  const result = await coursesService.getYouTubePlaylist(req.query.url as string);
  res.json(result);
}

export async function bindCourseDriveFolder(req: Request, res: Response) {
  const payload = parseCourseDriveFolderInput(req.body);
  const result = await coursesService.bindOrCreateCourseDriveFolder(req.params.id, payload, req.adminUser);
  res.json(result);
}

export async function listCourseDriveVideos(req: Request, res: Response) {
  const pageToken = typeof req.query.pageToken === 'string' ? req.query.pageToken : undefined;
  const result = await coursesService.listCourseDriveVideos(req.params.id, pageToken);
  res.json(result);
}

export async function probeDriveVideo(req: Request, res: Response) {
  const url = typeof req.query.url === 'string' ? req.query.url : undefined;
  const result = await coursesService.probeDriveVideo(url);
  res.json(result);
}

export async function createCourseVideoSession(req: Request, res: Response) {
  const maxVideoSizeMb = env.VIDEO_MAX_FILE_MB || 1024;
  const payload = parseCourseVideoSessionInput(req.body, maxVideoSizeMb);
  const clientOrigin = extractValidatedClientOrigin(req);
  const result = await coursesService.createCourseVideoSession(req.params.id, payload, clientOrigin);
  res.json(result);
}

export async function completeCourseVideoUpload(req: Request, res: Response) {
  const payload = parseCourseVideoCompleteInput(req.body);
  const result = await coursesService.completeCourseVideoUpload(req.params.id, payload, req.adminUser);
  res.status(result.lesson && !payload.lessonId ? 201 : 200).json(result);
}

export async function streamCourseVideoUpload(req: Request, res: Response) {
  const result = await coursesService.streamCourseVideoUpload(req.params.id, req, req.adminUser);
  res.status(result.lesson ? 201 : 200).json(result);
}

export async function prewarmCourseVideos(req: Request, res: Response) {
  const payload = parseCoursePrewarmInput(req.body);
  const result = await coursesService.prewarmCourseVideos(req.params.id, payload);
  res.json(result);
}
