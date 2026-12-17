export type CourseLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type CourseStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type EnrolmentType = 'OPEN' | 'ASSIGNED_ONLY';
export type LessonType = 'YOUTUBE' | 'LINK' | 'NOTES' | 'QUIZ' | 'VIDEO';
export type TargetType = 'ALL' | 'STUDENT' | 'BATCH';
export type EnrollmentSource = 'SELF' | 'ASSIGNED';
export type EnrollmentStatus = 'ACTIVE' | 'COMPLETED';
export type QuizShowAnswers = 'NEVER' | 'AFTER_SUBMIT' | 'AFTER_DEADLINE';
export type QuizQuestionType = 'SINGLE' | 'MULTI' | 'TRUE_FALSE';

export type LessonCacheStatus = 'READY' | 'COPYING' | 'FAILED' | 'UNCACHED';

export interface AdminCourseItem {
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
  driveFolderId?: string | null;
  driveFolderUrl?: string | null;
  hasDriveFolder?: boolean;
  lessonCount: number;
  enrollmentCount: number;
  completionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminLessonItem {
  id: string;
  courseId: string;
  title: string;
  order: number;
  type: LessonType;
  youtubeVideoId: string | null;
  url: string | null;
  driveFileId?: string | null;
  driveUrl?: string | null;
  driveVideoId?: string | null;
  hasVideo?: boolean;
  cacheStatus?: LessonCacheStatus | null;
  cacheSizeMb?: number | null;
  notes: string | null;
  durationSec: number | null;
  quiz?: AdminQuizItem | null;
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

export interface CourseVideoUploadResult {
  success: boolean;
  driveFileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number | null;
  lesson?: AdminLessonItem | null;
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

export interface YouTubePlaylistItem {
  videoId: string;
  title: string;
  durationSec: number | null;
  durationText?: string | null;
  thumbnailUrl: string;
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

export interface YouTubePlaylistResult {
  playlistId: string;
  title: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  videoCount: number;
  videos: YouTubePlaylistItem[];
}

export interface AdminQuizOptionItem {
  id?: string;
  order: number;
  text: string;
  isCorrect: boolean;
}

export interface AdminQuizQuestionItem {
  id?: string;
  order: number;
  type: QuizQuestionType;
  text: string;
  explanation?: string | null;
  points: number;
  options: AdminQuizOptionItem[];
}

export interface AdminQuizItem {
  id?: string;
  courseId: string;
  lessonId: string;
  opensAt?: string | null;
  dueAt?: string | null;
  maxAttempts: number;
  timeLimitMin?: number | null;
  passPercent: number;
  showAnswers: QuizShowAnswers;
  questions: AdminQuizQuestionItem[];
}

export interface AdminCourseDetail extends AdminCourseItem {
  lessons: AdminLessonItem[];
  targets: Array<{
    id: string;
    targetType: TargetType;
    studentId?: string | null;
    year?: number | null;
    section?: string | null;
  }>;
}

export interface AdminEnrollmentItem {
  id: string;
  studentId: string;
  studentName: string;
  studentRollNo: string;
  studentEmail?: string | null;
  source: EnrollmentSource;
  status: EnrollmentStatus;
  progressPercent: number;
  enrolledAt: string;
  completedAt?: string | null;
  lastAccessedAt: string;
}

export interface AdminLearningReport {
  courseId: string;
  courseTitle: string;
  totalEnrolled: number;
  completedCount: number;
  completionRate: number;
  averageProgress: number;
  quizStats?: {
    totalAttempts: number;
    averageScore: number;
    passRate: number;
  };
  studentProgress: AdminEnrollmentItem[];
}
