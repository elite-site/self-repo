import {
  CourseLevel,
  CourseStatus,
  EnrolmentType,
  LessonType,
  CourseTargetType,
  EnrollmentSource,
  EnrollmentStatus,
} from '@prisma/client';

export type LessonCacheStatus = 'READY' | 'COPYING' | 'FAILED' | 'UNCACHED';

export interface CourseCardSummary {
  id: string;
  title: string;
  slug: string;
  description: string;
  thumbnailUrl: string | null;
  category: string | null;
  level: CourseLevel | null;
  estimatedHours: number | null;
  status: CourseStatus;
  enrolment: EnrolmentType;
  featured: boolean;
  dueAt: string | null;
  instructor?: string | null;
  prerequisites?: string | null;
  outcomes?: string | null;
  skills?: string[];
  lessonCount: number;
  totalDurationSec: number;
  isEnrolled?: boolean;
  progressPercent?: number;
  enrollmentStatus?: EnrollmentStatus;
  isAssigned?: boolean;
}

export interface LessonSummary {
  id: string;
  courseId: string;
  title: string;
  order: number;
  type: LessonType;
  youtubeVideoId?: string | null;
  url?: string | null;
  hasVideo?: boolean;
  notes?: string | null;
  durationSec?: number | null;
  completed?: boolean;
  secondsWatched?: number;
}

export interface CourseDetailResponse {
  course: CourseCardSummary & {
    lessons: LessonSummary[];
    createdAt: string;
    updatedAt: string;
  };
  enrollment: {
    enrolled: boolean;
    source?: EnrollmentSource;
    status?: EnrollmentStatus;
    completedAt?: string | null;
    progressPercent: number;
  };
}

/** Admin-only course summary (includes Drive folder metadata; never returned to students). */
export interface AdminCourseSummary extends CourseCardSummary {
  driveFolderId?: string | null;
  driveFolderUrl?: string | null;
  hasDriveFolder?: boolean;
  enrollmentCount: number;
  completionCount: number;
  createdAt: string;
  updatedAt: string;
}

/** Admin-only lesson summary (includes R2 cache status/size; never exposes raw driveFileId to students). */
export interface AdminLessonSummary {
  id: string;
  courseId: string;
  title: string;
  order: number;
  type: LessonType;
  youtubeVideoId: string | null;
  url: string | null;
  hasVideo: boolean;
  cacheStatus?: LessonCacheStatus | null;
  cacheSizeMb?: number | null;
  notes: string | null;
  durationSec: number | null;
}

export interface AdminCourseDetailResponse extends AdminCourseSummary {
  lessons: AdminLessonSummary[];
  targets: Array<{
    id: string;
    targetType: CourseTargetType;
    studentId?: string | null;
    year?: number | null;
    section?: string | null;
  }>;
}

export interface CourseDriveFolderPayload {
  driveFolderUrl?: string;
  driveFolderId?: string;
}

export interface CourseDriveFolderResult {
  courseId: string;
  driveFolderId: string;
  driveFolderUrl: string;
  created: boolean;
}

export interface DriveFolderVideoItem {
  driveFileId: string;
  name: string;
  mimeType: string;
  sizeBytes: number | null;
  durationSec: number | null;
  thumbnailLink: string | null;
  modifiedTime: string | null;
  alreadyLinked: boolean;
  linkedLessonId: string | null;
  linkedLessonTitle: string | null;
  cacheStatus: LessonCacheStatus | null;
  cacheSizeMb: number | null;
}

export interface DriveFolderVideosResponse {
  courseId: string;
  driveFolderId: string | null;
  driveFolderUrl: string | null;
  videos: DriveFolderVideoItem[];
  nextPageToken: string | null;
}

export interface DriveVideoProbeResult {
  valid: boolean;
  driveFileId?: string | null;
  name: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  durationSec: number | null;
  error?: string;
}

export interface CourseVideoSessionPayload {
  fileName: string;
  fileSize: number;
  mimeType: string;
}

export interface CourseVideoSessionResult {
  sessionUrl: string;
  chunkSize: number;
  driveFolderId: string;
}

export interface CourseVideoCompletePayload {
  driveFileId: string;
  title?: string;
  durationSec?: number | null;
  notes?: string | null;
  order?: number;
  lessonId?: string;
  createLesson?: boolean;
}

export interface CourseVideoStreamHeaders {
  contentLength: number;
  mimeType: string;
  fileName: string;
  title?: string;
}

export interface CourseVideoUploadResult {
  success: boolean;
  driveFileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number | null;
  lesson?: AdminLessonSummary | null;
}

export interface CoursePrewarmPayload {
  lessonIds?: string[];
  limit?: number;
}

export interface CoursePrewarmLessonStatus {
  lessonId: string;
  title: string;
  status: 'READY' | 'PREPARING' | 'SKIPPED';
}

export interface CoursePrewarmResult {
  courseId: string;
  totalTargeted: number;
  readyCount: number;
  preparingCount: number;
  skippedCount: number;
  lessons: CoursePrewarmLessonStatus[];
}

export interface YouTubePreviewResult {
  videoId: string;
  title: string | null;
  description?: string | null;
  thumbnailUrl: string | null;
  embeddable: boolean;
  authorName?: string | null;
  durationSec?: number | null;
}

export interface YouTubePlaylistItem {
  videoId: string;
  title: string;
  durationSec: number | null;
  durationText?: string | null;
  thumbnailUrl: string;
}

export interface YouTubePlaylistResult {
  playlistId: string;
  title: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  videoCount: number;
  videos: YouTubePlaylistItem[];
}

export interface AssignCoursePayload {
  targetType: CourseTargetType;
  studentIds?: string[];
  year?: number;
  section?: string;
}

export interface BulkLessonItem {
  title: string;
  type?: LessonType;
  youtubeVideoId?: string | null;
  url?: string | null;
  driveUrl?: string | null;
  driveVideoId?: string | null;
  driveFileId?: string | null;
  notes?: string | null;
  durationSec?: number | null;
  order?: number;
}

export interface TranscriptSegment {
  text: string;
  offset: number;
  duration: number;
}

export interface YouTubeTranscriptResult {
  segments: TranscriptSegment[];
  language: string;
  available: boolean;
}

export interface LessonTranscriptResponse {
  lessonId?: string;
  videoId?: string;
  available: boolean;
  language?: string;
  segments: TranscriptSegment[];
  message?: string;
}
