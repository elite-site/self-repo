import { VideoCacheStatus } from '@prisma/client';
import {
  AdminCourseSummary,
  AdminLessonSummary,
  CourseCardSummary,
  CourseDetailResponse,
  LessonCacheStatus,
} from './courses.types';

export interface LessonVideoCacheInfo {
  status: VideoCacheStatus;
  sizeBytes: bigint | null;
}

/** Converts byte counts into megabytes rounded to two decimal places. */
export function computeCacheSizeMb(sizeBytes?: bigint | number | null): number | null {
  if (sizeBytes === null || sizeBytes === undefined) return null;
  return Math.round((Number(sizeBytes) / (1024 * 1024)) * 100) / 100;
}

/**
 * Computes weighted course progress percentage (0-100) accounting for both
 * completed lessons and partially watched video lessons.
 */
export function computeCourseProgressPercent(lessons: any[], progressList: any[]): number {
  const totalLessons = lessons.length;
  if (totalLessons === 0) return 0;
  const progressMap = new Map(progressList.map((p) => [p.lessonId, p]));
  let totalCredit = 0;

  for (const lesson of lessons) {
    const prog = progressMap.get(lesson.id);
    if (!prog) continue;
    if (prog.completed) {
      totalCredit += 1;
    } else if (lesson.durationSec && lesson.durationSec > 0 && prog.secondsWatched > 0) {
      // Cap partial credit at 0.95 so only genuinely completed lessons reach 100%
      totalCredit += Math.min(0.95, prog.secondsWatched / lesson.durationSec);
    }
  }

  return Math.min(100, Math.round((totalCredit / totalLessons) * 100));
}

export function mapCourseCard(c: any, enrollment?: any, progressList?: any[]): CourseCardSummary {
  const lessons = c.lessons || [];
  const totalDurationSec = lessons.reduce((acc: number, l: any) => acc + (l.durationSec || 0), 0);
  const progressPercent =
    progressList && progressList.length > 0
      ? computeCourseProgressPercent(lessons, progressList)
      : enrollment?.status === 'COMPLETED'
        ? 100
        : undefined;

  return {
    id: c.id,
    title: c.title,
    slug: c.slug,
    description: c.description,
    thumbnailUrl: c.thumbnailUrl,
    category: c.category,
    level: c.level,
    estimatedHours: c.estimatedHours,
    status: c.status,
    enrolment: c.enrolment,
    featured: c.featured,
    dueAt: c.dueAt ? new Date(c.dueAt).toISOString() : null,
    instructor: c.instructor || null,
    prerequisites: c.prerequisites || null,
    outcomes: c.outcomes || null,
    skills: c.skills || [],
    lessonCount: lessons.length || c._count?.lessons || 0,
    totalDurationSec,
    isEnrolled: !!enrollment,
    ...(progressPercent !== undefined ? { progressPercent } : {}),
    enrollmentStatus: enrollment?.status,
    isAssigned: enrollment?.source === 'ASSIGNED',
  };
}

export function mapCourseDetail(course: any, enrollment: any, progressList: any[]): CourseDetailResponse {
  const progressMap = new Map(progressList.map((p) => [p.lessonId, p]));
  const progressPercent = computeCourseProgressPercent(course.lessons, progressList);
  const totalDurationSec = course.lessons.reduce((acc: number, l: any) => acc + (l.durationSec || 0), 0);

  const lessons = course.lessons.map((l: any) => ({
    id: l.id,
    courseId: l.courseId,
    title: l.title,
    order: l.order,
    type: l.type,
    durationSec: l.durationSec,
    hasVideo: Boolean(l.driveFileId),
    completed: progressMap.get(l.id)?.completed || false,
    secondsWatched: progressMap.get(l.id)?.secondsWatched || 0,
  }));

  return {
    course: {
      id: course.id,
      title: course.title,
      slug: course.slug,
      description: course.description,
      thumbnailUrl: course.thumbnailUrl,
      category: course.category,
      level: course.level,
      estimatedHours: course.estimatedHours,
      status: course.status,
      enrolment: course.enrolment,
      featured: course.featured,
      dueAt: course.dueAt ? new Date(course.dueAt).toISOString() : null,
      instructor: course.instructor || null,
      prerequisites: course.prerequisites || null,
      outcomes: course.outcomes || null,
      skills: course.skills || [],
      lessonCount: course.lessons.length,
      totalDurationSec,
      lessons,
      createdAt: new Date(course.createdAt).toISOString(),
      updatedAt: new Date(course.updatedAt).toISOString(),
    },
    enrollment: {
      enrolled: !!enrollment,
      source: enrollment?.source,
      status: enrollment?.status,
      completedAt: enrollment?.completedAt ? new Date(enrollment.completedAt).toISOString() : null,
      progressPercent,
    },
  };
}

/** Maps an admin course list row with Drive folder metadata (admin-only). */
export function mapAdminCourseSummary(
  c: any,
  completionCount: number,
  driveFolderUrl: string | null,
): AdminCourseSummary {
  return {
    ...mapCourseCard(c),
    driveFolderId: c.driveFolderId ?? null,
    driveFolderUrl,
    hasDriveFolder: Boolean(c.driveFolderId),
    enrollmentCount: c._count?.enrollments ?? 0,
    completionCount,
    createdAt: new Date(c.createdAt).toISOString(),
    updatedAt: new Date(c.updatedAt).toISOString(),
  };
}

/**
 * Strips Lesson.driveFileId (SEC-4) while exposing admin-only video/cache metadata.
 */
export function mapAdminLesson<T extends { driveFileId?: string | null; type?: string }>(
  lesson: T,
  cacheMap?: Map<string, LessonVideoCacheInfo>,
): Omit<T, 'driveFileId' | 'videoCache'> & Pick<AdminLessonSummary, 'hasVideo' | 'cacheStatus' | 'cacheSizeMb'> {
  const { driveFileId, videoCache, ...rest } = lesson as T & { videoCache?: LessonVideoCacheInfo | null };
  const hasVideo = Boolean(driveFileId);
  const cache = driveFileId ? (cacheMap?.get(driveFileId) ?? videoCache ?? null) : null;
  const isVideoWithDrive = lesson.type === 'VIDEO' && hasVideo;

  return {
    ...rest,
    hasVideo,
    cacheStatus: isVideoWithDrive ? ((cache?.status as LessonCacheStatus) || 'UNCACHED') : null,
    cacheSizeMb: isVideoWithDrive ? computeCacheSizeMb(cache?.sizeBytes) : null,
  };
}
