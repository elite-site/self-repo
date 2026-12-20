import path from 'path';
import { Request } from 'express';
import { coursesRepository, CoursesRepository } from './courses.repository';
import { AppError, NotFoundError, ForbiddenError, ValidationError } from '../../utils/appError';
import { CourseStatus, EnrolmentType, CourseTargetType, LessonType, Prisma } from '@prisma/client';
import { env } from '../../config/env';
import { ActivityService } from '../admin';
import { driveService, extractDriveFileId } from '../media';
import { cacheService } from '../video-cache';
import {
  AssignCoursePayload,
  YouTubePreviewResult,
  YouTubePlaylistResult,
  BulkLessonItem,
  LessonTranscriptResponse,
  CourseDriveFolderPayload,
  CourseDriveFolderResult,
  DriveFolderVideosResponse,
  DriveVideoProbeResult,
  CourseVideoSessionPayload,
  CourseVideoSessionResult,
  CourseVideoCompletePayload,
  CourseVideoUploadResult,
  CoursePrewarmPayload,
  CoursePrewarmResult,
  CoursePrewarmLessonStatus,
  LessonCacheStatus,
} from './courses.types';
import { fetchYouTubePreview, fetchYouTubePlaylist, fetchYouTubeTranscript } from './youtube';
import {
  mapCourseCard,
  mapCourseDetail,
  mapAdminCourseSummary,
  mapAdminLesson,
  computeCacheSizeMb,
  LessonVideoCacheInfo,
} from './courses.mappers';
import {
  extractDriveFolderId,
  parseCourseVideoStreamHeaders,
} from './courses.schemas';

const COURSE_VIDEO_CHUNK_SIZE = 8 * 1024 * 1024;

function sanitizeDriveFileName(rawName: string): string {
  const base = path.basename(rawName).trim();
  const ext = path.extname(base).toLowerCase() || '.mp4';
  const stem = path
    .basename(base, ext)
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return `${stem || 'lecture'}${ext}`;
}

function deriveLessonTitleFromFileName(fileName: string): string {
  const base = path.basename(fileName, path.extname(fileName));
  return base.replace(/[_-]+/g, ' ').trim() || 'Video Lecture';
}

export class CoursesService {
  constructor(private repo: CoursesRepository = coursesRepository) {}

  private buildDriveFolderUrl(folderId?: string | null): string | null {
    if (!folderId) return null;
    return driveService.getFolderWatchUrl(folderId) || `https://drive.google.com/drive/folders/${folderId}`;
  }

  private async resolveCourseDriveFolder(courseKey: string): Promise<{ folderId: string; relativePath: string }> {
    const safeKey = courseKey.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/(^-|-$)/g, '') || 'course';
    return driveService.resolveCourseFolder(safeKey);
  }

  private async validateCourseDriveFolder(folderId: string): Promise<{ id: string; name: string }> {
    const folder = await driveService.validateDriveFolder(folderId);
    if (!folder) {
      throw new ValidationError('Google Drive folder was not found or is inaccessible.');
    }
    return folder;
  }

  private async enrichLessonsWithCache<T extends { driveFileId?: string | null; type?: string }>(lessons: T[]) {
    const driveFileIds = lessons
      .filter((l) => l.type === LessonType.VIDEO && Boolean(l.driveFileId))
      .map((l) => l.driveFileId as string);
    const cacheRows = await this.repo.findVideoCachesByDriveFileIds(driveFileIds);
    const cacheMap = new Map<string, LessonVideoCacheInfo>(
      cacheRows.map((row) => [row.driveFileId, { status: row.status, sizeBytes: row.sizeBytes }]),
    );
    return lessons.map((l) => mapAdminLesson(l, cacheMap));
  }

  private async ensureCourseDriveFolder(course: { id: string; slug?: string | null; driveFolderId?: string | null }): Promise<{
    folderId: string;
    created: boolean;
  }> {
    if (course.driveFolderId) {
      return { folderId: course.driveFolderId, created: false };
    }
    const { folderId } = await this.resolveCourseDriveFolder(course.slug || course.id);
    await this.repo.updateCourse(course.id, { driveFolderId: folderId });
    return { folderId, created: true };
  }

  async listStudentCourses(studentId: string, query: { page?: number; limit?: number; category?: string; level?: any; filter?: string; search?: string }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const where: Prisma.CourseWhereInput = {
      status: CourseStatus.PUBLISHED,
      ...(query.category && { category: query.category }),
      ...(query.level && { level: query.level }),
      ...(query.search && { title: { contains: query.search, mode: 'insensitive' } }),
      ...(query.filter === 'assigned' && { enrollments: { some: { studentId, source: 'ASSIGNED' } } }),
      ...(query.filter === 'in_progress' && { enrollments: { some: { studentId, status: 'ACTIVE' } } }),
      ...(query.filter === 'completed' && { enrollments: { some: { studentId, status: 'COMPLETED' } } }),
    };

    const [courses, total] = await Promise.all([
      this.repo.findManyCourses({ skip: (page - 1) * limit, take: limit, where }),
      this.repo.countCourses(where),
    ]);

    const courseIds = courses.map((c) => c.id);
    const [enrollments, allProgress] = studentId
      ? await Promise.all([
          this.repo.findEnrollmentsForCourses(studentId, courseIds),
          this.repo.getStudentProgressForCourses(studentId, courseIds),
        ])
      : [[], []];
    const enMap = new Map(enrollments.map((e) => [e.courseId, e]));
    const progressByCourse = new Map<string, any[]>();
    for (const p of allProgress) {
      const list = progressByCourse.get(p.courseId) || [];
      list.push(p);
      progressByCourse.set(p.courseId, list);
    }
    const mapped = courses.map((c) => mapCourseCard(c, enMap.get(c.id), progressByCourse.get(c.id)));
    return { courses: mapped, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 } };
  }

  async getStudentCourse(slugOrId: string, studentId?: string) {
    const course = await this.repo.findCourseBySlugOrId(slugOrId);
    if (!course || course.status === CourseStatus.DRAFT) throw new NotFoundError('Course not found');
    const enrollment = studentId ? await this.repo.findEnrollment(studentId, course.id) : null;
    const progressList = studentId ? await this.repo.getStudentProgressForLessons(studentId, course.lessons.map((l) => l.id)) : [];
    return mapCourseDetail(course, enrollment, progressList);
  }

  async enrollStudent(courseId: string, studentId: string) {
    const course = await this.repo.findCourseById(courseId);
    if (!course) throw new NotFoundError('Course not found');
    if (course.status !== CourseStatus.PUBLISHED) throw new ForbiddenError('Course is not available for enrollment');
    if (course.enrolment === EnrolmentType.ASSIGNED_ONLY) throw new ForbiddenError('This course is invite-only');
    const enrollment = await this.repo.createEnrollment({ studentId, courseId });
    return { success: true, enrolledAt: enrollment.enrolledAt.toISOString(), courseId };
  }

  async listAdminCourses(query: { page?: number; limit?: number; status?: any; search?: string }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const where: Prisma.CourseWhereInput = {
      ...(query.status && { status: query.status }),
      ...(query.search && { title: { contains: query.search, mode: 'insensitive' } }),
    };

    const [courses, total] = await Promise.all([
      this.repo.findManyCourses({ skip: (page - 1) * limit, take: limit, where }),
      this.repo.countCourses(where),
    ]);

    const courseIds = courses.map((c) => c.id);
    const completedCounts = await this.repo.countCompletedEnrollmentsForCourses(courseIds);
    const completionMap = new Map(completedCounts.map((g) => [g.courseId, g._count.id]));

    const mapped = courses.map((c) =>
      mapAdminCourseSummary(c, completionMap.get(c.id) || 0, this.buildDriveFolderUrl(c.driveFolderId)),
    );

    return { courses: mapped, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 } };
  }

  private async validateAndResolveDriveVideo(rawInput?: string | null): Promise<{
    driveFileId: string;
    durationSec: number | null;
  }> {
    const driveFileId = extractDriveFileId(rawInput);
    if (!driveFileId) {
      throw new ValidationError('Provided Drive file is not a valid video or is inaccessible');
    }

    let durationSec: number | null;
    try {
      let meta: { mimeType?: string; sizeBytes?: number; durationSec?: number | null } | null = null;
      if (typeof driveService.getFileMetadata === 'function') {
        meta = await driveService.getFileMetadata(driveFileId);
      } else if (typeof driveService.getFileStream === 'function') {
        const streamed = await driveService.getFileStream(driveFileId);
        if (streamed?.stream) streamed.stream.destroy();
        meta = streamed;
      }

      if (!meta || !meta.mimeType || !meta.mimeType.startsWith('video/')) {
        throw new ValidationError('Provided Drive file is not a valid video or is inaccessible');
      }
      durationSec = meta.durationSec ?? null;
    } catch (err: any) {
      if (err instanceof ValidationError) throw err;
      throw new ValidationError('Provided Drive file is not a valid video or is inaccessible');
    }

    return { driveFileId, durationSec };
  }

  async getAdminCourse(id: string) {
    const course = await this.repo.findCourseById(id);
    if (!course) throw new NotFoundError('Course not found');
    const lessons = Array.isArray(course.lessons) ? await this.enrichLessonsWithCache(course.lessons) : [];
    return {
      ...course,
      driveFolderId: course.driveFolderId ?? null,
      driveFolderUrl: this.buildDriveFolderUrl(course.driveFolderId),
      hasDriveFolder: Boolean(course.driveFolderId),
      lessons,
    };
  }

  async createCourse(data: any, adminUser?: { email?: string }) {
    const { target, lessons, createDriveFolder, ...courseData } = data;
    if (courseData.driveFolderId) {
      await this.validateCourseDriveFolder(courseData.driveFolderId);
    }

    let created = await this.repo.createCourse(courseData);

    if (createDriveFolder && !created.driveFolderId) {
      const { folderId } = await this.resolveCourseDriveFolder(created.slug || created.id);
      const updatedWithFolder = await this.repo.updateCourse(created.id, { driveFolderId: folderId });
      if (updatedWithFolder) {
        created = updatedWithFolder;
      }
    }

    if (Array.isArray(lessons) && lessons.length > 0) {
      const records: any[] = [];
      for (let idx = 0; idx < lessons.length; idx++) {
        const l = lessons[idx];
        let driveFileId: string | null = null;
        let durationSec = l.durationSec ?? null;
        let url = l.url || null;
        if (l.type === 'VIDEO') {
          const raw = l.driveFileId || l.driveUrl || l.driveVideoId || l.url;
          const resolved = await this.validateAndResolveDriveVideo(raw);
          driveFileId = resolved.driveFileId;
          if (
            (durationSec === null || durationSec === undefined) &&
            resolved.durationSec !== null &&
            resolved.durationSec !== undefined
          ) {
            durationSec = resolved.durationSec;
          }
          url = null;
        }
        records.push({
          courseId: created.id,
          title: l.title,
          type: l.type || 'YOUTUBE',
          youtubeVideoId: l.youtubeVideoId || null,
          url,
          driveFileId,
          notes: l.notes || null,
          durationSec,
          order: l.order !== undefined ? l.order : idx + 1,
        });
      }
      await this.repo.createLessonsBulk(records);
    }

    if (target) {
      await this.assignCourse(created.id, target, adminUser);
    }

    await ActivityService.log({ category: 'ADMIN', action: 'COURSE_CREATE', userEmail: adminUser?.email, details: `Created course ${created.id}` });
    return {
      ...created,
      driveFolderId: created.driveFolderId ?? null,
      driveFolderUrl: this.buildDriveFolderUrl(created.driveFolderId),
      hasDriveFolder: Boolean(created.driveFolderId),
    };
  }

  async updateCourse(id: string, data: any, adminUser?: { email?: string }) {
    await this.getAdminCourse(id);
    const { target, lessons, createDriveFolder, ...courseData } = data;
    if (courseData.driveFolderId) {
      await this.validateCourseDriveFolder(courseData.driveFolderId);
    }
    const updated = await this.repo.updateCourse(id, courseData);
    await ActivityService.log({ category: 'ADMIN', action: 'COURSE_UPDATE', userEmail: adminUser?.email, details: `Updated course ${id}` });
    return {
      ...updated,
      driveFolderId: updated.driveFolderId ?? null,
      driveFolderUrl: this.buildDriveFolderUrl(updated.driveFolderId),
      hasDriveFolder: Boolean(updated.driveFolderId),
    };
  }

  async deleteCourse(id: string, adminUser?: { email?: string }) {
    await this.getAdminCourse(id);
    await this.repo.deleteCourse(id);
    await ActivityService.log({ category: 'ADMIN', action: 'COURSE_DELETE', userEmail: adminUser?.email, details: `Deleted course ${id}` });
    return { success: true };
  }

  async createLesson(courseId: string, data: any) {
    await this.getAdminCourse(courseId);
    let driveFileId: string | null = null;
    let durationSec = data.durationSec;
    let url = data.url || null;
    if (data.type === 'VIDEO') {
      const raw = data.driveFileId || data.driveUrl || data.driveVideoId || data.url;
      const resolved = await this.validateAndResolveDriveVideo(raw);
      driveFileId = resolved.driveFileId;
      if (
        (durationSec === null || durationSec === undefined) &&
        resolved.durationSec !== null &&
        resolved.durationSec !== undefined
      ) {
        durationSec = resolved.durationSec;
      }
      url = null;
    }
    const order = data.order !== undefined ? data.order : (await this.repo.getLessonMaxOrder(courseId)) + 1;
    const { driveUrl, driveVideoId, ...payload } = data;
    const created = await this.repo.createLesson({
      ...payload,
      ...(durationSec !== undefined && { durationSec }),
      courseId,
      order,
      url,
      driveFileId,
    });
    const [enriched] = await this.enrichLessonsWithCache([created]);
    return enriched;
  }

  async bulkCreateLessons(courseId: string, lessons: BulkLessonItem[]) {
    await this.getAdminCourse(courseId);
    const maxOrder = await this.repo.getLessonMaxOrder(courseId);
    const records: any[] = [];
    for (let idx = 0; idx < lessons.length; idx++) {
      const l = lessons[idx];
      let driveFileId: string | null = null;
      let durationSec = l.durationSec ?? null;
      let url = l.url || null;
      if (l.type === 'VIDEO') {
        const raw = l.driveFileId || l.driveUrl || l.driveVideoId || l.url;
        const resolved = await this.validateAndResolveDriveVideo(raw);
        driveFileId = resolved.driveFileId;
        if (
          (durationSec === null || durationSec === undefined) &&
          resolved.durationSec !== null &&
          resolved.durationSec !== undefined
        ) {
          durationSec = resolved.durationSec;
        }
        url = null;
      }
      records.push({
        courseId,
        title: l.title,
        type: l.type || 'YOUTUBE',
        youtubeVideoId: l.youtubeVideoId || null,
        url,
        driveFileId,
        notes: l.notes || null,
        durationSec,
        order: l.order !== undefined ? l.order : maxOrder + idx + 1,
      });
    }
    await this.repo.createLessonsBulk(records);
    return { success: true, count: records.length };
  }

  async updateLesson(lessonId: string, data: any) {
    const existing = await this.repo.findLessonById(lessonId);
    if (!existing) throw new NotFoundError('Lesson not found');

    const effectiveType = data.type || existing.type;
    let driveFileId = existing.driveFileId;
    let durationSec = data.durationSec;
    let url = data.url !== undefined ? data.url : existing.url;

    if (effectiveType === 'VIDEO') {
      const raw = data.driveFileId || data.driveUrl || data.driveVideoId || data.url;
      if (raw !== undefined) {
        const resolved = await this.validateAndResolveDriveVideo(raw);
        driveFileId = resolved.driveFileId;
        if (
          (durationSec === null || durationSec === undefined) &&
          (existing.durationSec === null || existing.durationSec === undefined) &&
          resolved.durationSec !== null &&
          resolved.durationSec !== undefined
        ) {
          durationSec = resolved.durationSec;
        }
        url = null;
      }
    } else if (data.type && data.type !== 'VIDEO') {
      driveFileId = null;
    }

    const { driveUrl, driveVideoId, ...payload } = data;
    const updated = await this.repo.updateLesson(lessonId, {
      ...payload,
      ...(durationSec !== undefined && { durationSec }),
      ...(url !== undefined && { url }),
      driveFileId,
    });
    const [enriched] = await this.enrichLessonsWithCache([updated]);
    return enriched;
  }

  async deleteLesson(lessonId: string) {
    await this.repo.deleteLesson(lessonId);
    return { success: true };
  }

  async reorderLessons(lessonIds: string[]) {
    await this.repo.reorderLessons(lessonIds);
    return { success: true };
  }

  async assignCourse(courseId: string, payload: AssignCoursePayload, adminUser?: { email?: string }) {
    await this.getAdminCourse(courseId);
    const studentIds = await this.repo.findStudentIdsForTarget(payload.targetType, payload.studentIds, payload.year, payload.section);
    if (payload.targetType === CourseTargetType.ALL) {
      await this.repo.createCourseTargets(courseId, CourseTargetType.ALL, [{}]);
    } else if (payload.targetType === CourseTargetType.BATCH) {
      await this.repo.createCourseTargets(courseId, CourseTargetType.BATCH, [{ year: payload.year, section: payload.section }]);
    } else {
      await this.repo.createCourseTargets(courseId, CourseTargetType.STUDENT, studentIds.map((id) => ({ studentId: id })));
    }
    await this.repo.bulkEnrollStudents(courseId, studentIds);
    await ActivityService.log({ category: 'ADMIN', action: 'COURSE_ASSIGN', userEmail: adminUser?.email, details: `Assigned course ${courseId} to ${studentIds.length} students` });
    return { success: true, count: studentIds.length };
  }

  async getCourseEnrollments(courseId: string, query: { page?: number; limit?: number; status?: any; search?: string }) {
    await this.getAdminCourse(courseId);
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const [enrollments, total] = await Promise.all([
      this.repo.findEnrollmentsByCourse(courseId, { skip: (page - 1) * limit, take: limit, status: query.status, search: query.search }),
      this.repo.countEnrollmentsByCourse(courseId, { status: query.status, search: query.search }),
    ]);
    return { enrollments, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 } };
  }

  async getYouTubePreview(url: string): Promise<YouTubePreviewResult> {
    return fetchYouTubePreview(url);
  }

  async getYouTubePlaylist(urlOrId: string): Promise<YouTubePlaylistResult> {
    return fetchYouTubePlaylist(urlOrId);
  }

  async getLessonTranscript(lessonId: string, _studentId?: string): Promise<LessonTranscriptResponse> {
    const lesson = await this.repo.findLessonById(lessonId);
    if (!lesson) {
      throw new NotFoundError('Lesson not found');
    }

    if (lesson.type !== 'YOUTUBE' || !lesson.youtubeVideoId) {
      return {
        available: false,
        segments: [],
        message: 'Lesson is not a YouTube video',
      };
    }

    const transcript = await fetchYouTubeTranscript(lesson.youtubeVideoId);
    return {
      lessonId: lesson.id,
      videoId: lesson.youtubeVideoId,
      available: transcript.available,
      language: transcript.language,
      segments: transcript.segments,
    };
  }

  async bindOrCreateCourseDriveFolder(
    courseId: string,
    payload: CourseDriveFolderPayload,
    adminUser?: { email?: string },
  ): Promise<CourseDriveFolderResult> {
    const course = await this.repo.findCourseById(courseId);
    if (!course) throw new NotFoundError('Course not found');

    const rawFolder = payload.driveFolderId || payload.driveFolderUrl;
    if (rawFolder) {
      const folderId = extractDriveFolderId(rawFolder);
      if (!folderId) {
        throw new ValidationError('Invalid Google Drive folder URL or ID');
      }
      await this.validateCourseDriveFolder(folderId);
      await this.repo.updateCourse(courseId, { driveFolderId: folderId });
      await ActivityService.log({
        category: 'ADMIN',
        action: 'COURSE_DRIVE_FOLDER',
        userEmail: adminUser?.email,
        details: `Bound Drive folder ${folderId} to course ${courseId}`,
      });
      return {
        courseId,
        driveFolderId: folderId,
        driveFolderUrl: this.buildDriveFolderUrl(folderId)!,
        created: false,
      };
    }

    if (course.driveFolderId) {
      const existingValid = await driveService.validateDriveFolder(course.driveFolderId);
      if (existingValid) {
        return {
          courseId,
          driveFolderId: course.driveFolderId,
          driveFolderUrl: this.buildDriveFolderUrl(course.driveFolderId)!,
          created: false,
        };
      }
    }

    const { folderId } = await this.resolveCourseDriveFolder(course.slug || course.id);
    await this.repo.updateCourse(courseId, { driveFolderId: folderId });
    await ActivityService.log({
      category: 'ADMIN',
      action: 'COURSE_DRIVE_FOLDER',
      userEmail: adminUser?.email,
      details: `Created Drive folder ${folderId} for course ${courseId}`,
    });

    return {
      courseId,
      driveFolderId: folderId,
      driveFolderUrl: this.buildDriveFolderUrl(folderId)!,
      created: true,
    };
  }

  async listCourseDriveVideos(courseId: string, pageToken?: string): Promise<DriveFolderVideosResponse> {
    const course = await this.repo.findCourseById(courseId);
    if (!course) throw new NotFoundError('Course not found');

    if (!course.driveFolderId) {
      return {
        courseId: course.id,
        driveFolderId: null,
        driveFolderUrl: null,
        videos: [],
        nextPageToken: null,
      };
    }

    const listed = await driveService.listFolderVideos(course.driveFolderId, pageToken);

    const files = listed.files || [];
    const lessonsByFileId = new Map(
      (course.lessons || [])
        .filter((l: any) => Boolean(l.driveFileId))
        .map((l: any) => [l.driveFileId as string, l]),
    );

    const cacheRows = await this.repo.findVideoCachesByDriveFileIds(files.map((f) => f.id));
    const cacheMap = new Map(cacheRows.map((c) => [c.driveFileId, c]));

    const videos = files.map((file) => {
      const linkedLesson = lessonsByFileId.get(file.id) as { id: string; title: string } | undefined;
      const cache = cacheMap.get(file.id);
      const cacheStatus: LessonCacheStatus | null = cache
        ? (cache.status as LessonCacheStatus)
        : linkedLesson
        ? 'UNCACHED'
        : null;

      return {
        driveFileId: file.id,
        name: file.name,
        mimeType: file.mimeType,
        sizeBytes: file.sizeBytes,
        durationSec: file.durationSec,
        thumbnailLink: file.thumbnailLink,
        modifiedTime: file.modifiedTime,
        alreadyLinked: Boolean(linkedLesson),
        linkedLessonId: linkedLesson?.id ?? null,
        linkedLessonTitle: linkedLesson?.title ?? null,
        cacheStatus,
        cacheSizeMb: computeCacheSizeMb(cache?.sizeBytes),
      };
    });

    return {
      courseId: course.id,
      driveFolderId: course.driveFolderId,
      driveFolderUrl: this.buildDriveFolderUrl(course.driveFolderId),
      videos,
      nextPageToken: listed.nextPageToken ?? null,
    };
  }

  async probeDriveVideo(rawUrl?: string): Promise<DriveVideoProbeResult> {
    if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) {
      throw new ValidationError('url query parameter is required');
    }

    const driveFileId = extractDriveFileId(rawUrl);
    if (!driveFileId) {
      return {
        valid: false,
        driveFileId: null,
        name: null,
        mimeType: null,
        sizeBytes: null,
        durationSec: null,
        error: 'Invalid Google Drive file URL or ID.',
      };
    }

    const meta = await driveService.getFileMetadata(driveFileId);

    if (!meta) {
      return {
        valid: false,
        driveFileId,
        name: null,
        mimeType: null,
        sizeBytes: null,
        durationSec: null,
        error: 'Drive file was not found or is inaccessible by the portal account.',
      };
    }

    if (!meta.mimeType || !meta.mimeType.startsWith('video/')) {
      return {
        valid: false,
        driveFileId: meta.id,
        name: meta.name ?? null,
        mimeType: meta.mimeType ?? null,
        sizeBytes: meta.sizeBytes ?? null,
        durationSec: null,
        error: 'Provided Drive file is not a video.',
      };
    }

    return {
      valid: true,
      driveFileId: meta.id,
      name: meta.name ?? null,
      mimeType: meta.mimeType,
      sizeBytes: meta.sizeBytes ?? null,
      durationSec: meta.durationSec ?? null,
    };
  }

  async createCourseVideoSession(
    courseId: string,
    payload: CourseVideoSessionPayload,
    clientOrigin?: string,
  ): Promise<CourseVideoSessionResult> {
    const course = await this.repo.findCourseById(courseId);
    if (!course) throw new NotFoundError('Course not found');

    if (driveService.isUsingMock) {
      throw new AppError(
        'NOT_IMPLEMENTED',
        'Direct Google Drive upload is not supported in mock mode.',
        501,
        'courses.service:createCourseVideoSession',
        undefined,
        { sessionUrl: null },
      );
    }

    const { folderId } = await this.ensureCourseDriveFolder(course);
    const safeFileName = sanitizeDriveFileName(payload.fileName);

    const sessionUrl = await driveService.createResumableUploadSession(
      safeFileName,
      payload.mimeType,
      payload.fileSize,
      folderId,
      { clientOrigin, replaceExisting: false },
    );

    if (!sessionUrl) {
      throw new AppError(
        'NOT_IMPLEMENTED',
        'Direct Drive upload session could not be established.',
        501,
        'courses.service:createCourseVideoSession',
        undefined,
        { sessionUrl: null },
      );
    }

    return {
      sessionUrl,
      chunkSize: COURSE_VIDEO_CHUNK_SIZE,
      driveFolderId: folderId,
    };
  }

  private async upsertUploadedCourseLesson(
    courseId: string,
    driveFileId: string,
    fileName: string,
    durationSec: number | null,
    opts: {
      createLesson?: boolean;
      lessonId?: string;
      title?: string;
      notes?: string | null;
      order?: number;
    },
  ) {
    if (opts.lessonId) {
      const existing = await this.repo.findLessonById(opts.lessonId);
      if (!existing || existing.courseId !== courseId) {
        throw new NotFoundError('Lesson not found in this course');
      }
      const updated = await this.repo.updateLesson(opts.lessonId, {
        ...(opts.title !== undefined && { title: opts.title }),
        type: LessonType.VIDEO,
        driveFileId,
        url: null,
        ...(durationSec !== null && { durationSec }),
        ...(opts.notes !== undefined && { notes: opts.notes }),
        ...(opts.order !== undefined && { order: opts.order }),
      });
      const [enriched] = await this.enrichLessonsWithCache([updated]);
      return enriched;
    }

    if (opts.createLesson) {
      const order = opts.order !== undefined ? opts.order : (await this.repo.getLessonMaxOrder(courseId)) + 1;
      const title = opts.title || deriveLessonTitleFromFileName(fileName);
      const created = await this.repo.createLesson({
        courseId,
        title,
        type: LessonType.VIDEO,
        driveFileId,
        url: null,
        notes: opts.notes ?? null,
        durationSec,
        order,
      });
      const [enriched] = await this.enrichLessonsWithCache([created]);
      return enriched;
    }

    return null;
  }

  async completeCourseVideoUpload(
    courseId: string,
    payload: CourseVideoCompletePayload,
    adminUser?: { email?: string },
  ): Promise<CourseVideoUploadResult> {
    const course = await this.repo.findCourseById(courseId);
    if (!course) throw new NotFoundError('Course not found');

    const maxBytes = (env.VIDEO_MAX_FILE_MB || 1024) * 1024 * 1024;
    const verifyResult = await driveService.verifyUploadedVideoFile(payload.driveFileId, {
      expectedFolderId: course.driveFolderId || undefined,
      maxBytes,
    });

    if (!verifyResult.valid || !verifyResult.fileMeta) {
      throw new ValidationError(verifyResult.error || 'Video validation failed.');
    }

    let durationSec = payload.durationSec ?? verifyResult.fileMeta.durationSec ?? null;
    if (durationSec === null || durationSec === undefined) {
      const meta = await driveService.getFileMetadata(payload.driveFileId).catch(() => null);
      if (meta?.durationSec !== null && meta?.durationSec !== undefined) {
        durationSec = meta.durationSec;
      }
    }

    const lesson = await this.upsertUploadedCourseLesson(
      courseId,
      payload.driveFileId,
      verifyResult.fileMeta.name,
      durationSec,
      {
        createLesson: payload.createLesson,
        lessonId: payload.lessonId,
        title: payload.title,
        notes: payload.notes,
        order: payload.order,
      },
    );

    await ActivityService.log({
      category: 'ADMIN',
      action: 'COURSE_VIDEO_UPLOAD',
      userEmail: adminUser?.email,
      details: `Completed Drive video upload for course ${courseId}`,
    });

    return {
      success: true,
      driveFileId: payload.driveFileId,
      fileName: verifyResult.fileMeta.name,
      mimeType: verifyResult.fileMeta.mimeType,
      sizeBytes: verifyResult.fileMeta.size,
      durationSec,
      lesson,
    };
  }

  async streamCourseVideoUpload(
    courseId: string,
    req: Request,
    adminUser?: { email?: string },
  ): Promise<CourseVideoUploadResult> {
    const course = await this.repo.findCourseById(courseId);
    if (!course) {
      req.resume();
      throw new NotFoundError('Course not found');
    }

    const maxVideoSizeMb = env.VIDEO_MAX_FILE_MB || 1024;
    let parsedMeta;
    try {
      parsedMeta = parseCourseVideoStreamHeaders(req.headers, req.query, maxVideoSizeMb);
    } catch (err) {
      req.resume();
      throw err;
    }

    const { folderId } = await this.ensureCourseDriveFolder(course);
    const safeFileName = sanitizeDriveFileName(parsedMeta.fileName);
    const relativePath = `Courses/${course.slug || course.id}`;

    const sessionUrl = await driveService.createResumableUploadSession(
      safeFileName,
      parsedMeta.mimeType,
      parsedMeta.contentLength,
      folderId,
      { replaceExisting: false },
    );

    const driveFileId = await driveService.streamUploadToDrive(
      sessionUrl,
      parsedMeta.mimeType,
      parsedMeta.contentLength,
      req,
      { relativePath, folderId, fileName: safeFileName },
    );

    const maxBytes = maxVideoSizeMb * 1024 * 1024;
    const verifyResult = await driveService.verifyUploadedVideoFile(driveFileId, {
      expectedFolderId: folderId,
      maxBytes,
    });
    if (!verifyResult.valid || !verifyResult.fileMeta) {
      throw new ValidationError(verifyResult.error || 'Streamed video validation failed.');
    }

    let durationSec = parsedMeta.durationSec ?? verifyResult.fileMeta.durationSec ?? null;
    if (durationSec === null || durationSec === undefined) {
      const meta = await driveService.getFileMetadata(driveFileId).catch(() => null);
      if (meta?.durationSec !== null && meta?.durationSec !== undefined) {
        durationSec = meta.durationSec;
      }
    }

    const lesson = await this.upsertUploadedCourseLesson(
      courseId,
      driveFileId,
      verifyResult.fileMeta.name,
      durationSec,
      {
        createLesson: parsedMeta.createLesson,
        lessonId: parsedMeta.lessonId,
        title: parsedMeta.title,
        notes: parsedMeta.notes,
        order: parsedMeta.order,
      },
    );

    await ActivityService.log({
      category: 'ADMIN',
      action: 'COURSE_VIDEO_UPLOAD',
      userEmail: adminUser?.email,
      details: `Streamed Drive video upload for course ${courseId}`,
    });

    return {
      success: true,
      driveFileId,
      fileName: verifyResult.fileMeta.name,
      mimeType: verifyResult.fileMeta.mimeType,
      sizeBytes: verifyResult.fileMeta.size,
      durationSec,
      lesson,
    };
  }

  async prewarmCourseVideos(
    courseId: string,
    payload: CoursePrewarmPayload,
  ): Promise<CoursePrewarmResult> {
    const course = await this.repo.findCourseById(courseId);
    if (!course) throw new NotFoundError('Course not found');

    const videoLessons = (course.lessons || []).filter(
      (l: any) => l.type === LessonType.VIDEO && Boolean(l.driveFileId),
    );

    const targeted =
      payload.lessonIds && payload.lessonIds.length > 0
        ? videoLessons.filter((l: any) => payload.lessonIds!.includes(l.id))
        : videoLessons.slice(0, payload.limit ?? 5);

    const lessons: CoursePrewarmLessonStatus[] = [];
    let readyCount = 0;
    let preparingCount = 0;
    let skippedCount = 0;

    for (const lesson of targeted) {
      let status: 'READY' | 'PREPARING' | 'SKIPPED' = 'SKIPPED';
      if (env.FEATURE_VIDEO_CACHE) {
        const res = await cacheService.ensureCached(lesson.driveFileId!, { prewarm: true });
        status = res.status;
      }

      if (status === 'READY') readyCount++;
      else if (status === 'PREPARING') preparingCount++;
      else skippedCount++;

      lessons.push({
        lessonId: lesson.id,
        title: lesson.title,
        status,
      });
    }

    return {
      courseId: course.id,
      totalTargeted: targeted.length,
      readyCount,
      preparingCount,
      skippedCount,
      lessons,
    };
  }
}

export const coursesService = new CoursesService();
