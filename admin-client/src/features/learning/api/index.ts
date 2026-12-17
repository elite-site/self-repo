import { apiClient } from '@/shared/api';
import {
  DriveUploadProgress,
  uploadCourseVideoViaStream,
} from '@/shared/api/driveUpload';
import {
  AdminCourseItem,
  AdminCourseDetail,
  AdminLessonItem,
  AdminQuizItem,
  AdminEnrollmentItem,
  AdminLearningReport,
  CourseDriveFolderPayload,
  CourseDriveFolderResult,
  CoursePrewarmResult,
  CourseVideoCompletePayload,
  CourseVideoSessionPayload,
  CourseVideoSessionResult,
  CourseVideoUploadResult,
  DriveFolderVideosResponse,
  DriveVideoProbeResult,
  TargetType,
} from '../types';
import {
  mockAdminCourses,
  mockAdminCourseDetail,
  mockAdminEnrollments,
  mockAdminReport,
} from './fixtures';

const isMock = (): boolean => {
  // Fixtures are development-only. A production build must never render fake
  // courses even if VITE_LEARNING_MOCK was left set in the environment.
  return import.meta.env.DEV && import.meta.env.VITE_LEARNING_MOCK === 'true';
};

export const learningAdminApi = {
  async getCourses(params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }): Promise<{
    courses: AdminCourseItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    if (isMock()) {
      return {
        courses: mockAdminCourses,
        pagination: { page: 1, limit: 20, total: mockAdminCourses.length, totalPages: 1 },
      };
    }
    const res = await apiClient.get('/admin/api/learning/courses', { params });
    return res.data;
  },

  async getCourse(id: string): Promise<AdminCourseDetail> {
    if (isMock()) return mockAdminCourseDetail;
    const res = await apiClient.get(`/admin/api/learning/courses/${encodeURIComponent(id)}`);
    return res.data;
  },

  async createCourse(
    data: Partial<AdminCourseItem> & { createDriveFolder?: boolean; driveFolderUrl?: string | null }
  ): Promise<AdminCourseItem> {
    if (isMock()) return { ...mockAdminCourses[0], ...data, id: 'course-new' };
    const res = await apiClient.post('/admin/api/learning/courses', data);
    return res.data;
  },

  async updateCourse(
    id: string,
    data: Partial<AdminCourseItem> & { driveFolderUrl?: string | null }
  ): Promise<AdminCourseItem> {
    if (isMock()) return { ...mockAdminCourses[0], ...data, id };
    const res = await apiClient.put(`/admin/api/learning/courses/${encodeURIComponent(id)}`, data);
    return res.data;
  },

  async deleteCourse(id: string): Promise<{ success: boolean }> {
    if (isMock()) return { success: true };
    const res = await apiClient.delete(`/admin/api/learning/courses/${encodeURIComponent(id)}`);
    return res.data;
  },

  async addLesson(courseId: string, data: Partial<AdminLessonItem>): Promise<AdminLessonItem> {
    if (isMock()) return { ...mockAdminCourseDetail.lessons[0], ...data, id: 'lesson-new' };
    const res = await apiClient.post(`/admin/api/learning/courses/${encodeURIComponent(courseId)}/lessons`, data);
    return res.data;
  },

  async updateLesson(courseId: string, lessonId: string, data: Partial<AdminLessonItem>): Promise<AdminLessonItem> {
    if (isMock()) return { ...mockAdminCourseDetail.lessons[0], ...data, id: lessonId };
    const res = await apiClient.put(
      `/admin/api/learning/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`,
      data
    );
    return res.data;
  },

  async deleteLesson(courseId: string, lessonId: string): Promise<{ success: boolean }> {
    if (isMock()) return { success: true };
    const res = await apiClient.delete(
      `/admin/api/learning/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`
    );
    return res.data;
  },

  async reorderLessons(courseId: string, lessonIds: string[]): Promise<{ success: boolean }> {
    if (isMock()) return { success: true };
    const res = await apiClient.put(
      `/admin/api/learning/courses/${encodeURIComponent(courseId)}/lessons/reorder`,
      { lessonIds }
    );
    return res.data;
  },

  async assignCourse(
    courseId: string,
    data: { targetType: TargetType; studentIds?: string[]; year?: number; section?: string }
  ): Promise<{ success: boolean; count?: number }> {
    if (isMock()) return { success: true, count: 42 };
    const res = await apiClient.post(`/admin/api/learning/courses/${encodeURIComponent(courseId)}/assign`, data);
    return res.data;
  },

  async getEnrollments(
    courseId: string,
    params?: { page?: number; limit?: number; search?: string; status?: string }
  ): Promise<{
    enrollments: AdminEnrollmentItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    if (isMock()) {
      return {
        enrollments: mockAdminEnrollments,
        pagination: { page: 1, limit: 20, total: mockAdminEnrollments.length, totalPages: 1 },
      };
    }
    const res = await apiClient.get(
      `/admin/api/learning/courses/${encodeURIComponent(courseId)}/enrollments`,
      { params }
    );
    return res.data;
  },

  async saveQuiz(courseId: string, data: AdminQuizItem): Promise<AdminQuizItem> {
    if (isMock()) return data;
    const res = await apiClient.post(`/admin/api/learning/courses/${encodeURIComponent(courseId)}/quizzes`, data);
    return res.data;
  },

  async getCourseReport(courseId: string): Promise<AdminLearningReport> {
    if (isMock()) return mockAdminReport;
    const res = await apiClient.get(`/admin/api/learning/reports/courses/${encodeURIComponent(courseId)}`);
    return res.data;
  },

  async exportReportCsv(courseId: string): Promise<Blob> {
    if (isMock()) return new Blob(['student,rollNo,progress\n'], { type: 'text/csv' });
    const res = await apiClient.get(
      `/admin/api/learning/reports/courses/${encodeURIComponent(courseId)}/export`,
      { responseType: 'blob' }
    );
    return res.data;
  },

  async previewYouTube(url: string): Promise<import('../types').YouTubePreviewResult> {
    if (isMock()) {
      return {
        videoId: 'dQw4w9WgXcQ',
        title: 'Mock Video Preview',
        description: 'Comprehensive overview and hands-on walkthrough of the core concepts.',
        thumbnailUrl: 'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        embeddable: true,
        authorName: 'Dr. Jane Doe',
        durationSec: 600,
      };
    }
    const res = await apiClient.get('/admin/api/learning/youtube/preview', { params: { url } });
    return res.data;
  },

  async previewYouTubePlaylist(url: string): Promise<import('../types').YouTubePlaylistResult> {
    if (isMock()) {
      return {
        playlistId: 'mock-pl',
        title: 'Mock YouTube Playlist',
        description: 'Sample playlist description',
        thumbnailUrl: 'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        videoCount: 2,
        videos: [
          { videoId: 'dQw4w9WgXcQ', title: 'Lesson 1: Introduction', durationSec: 300, durationText: '5:00', thumbnailUrl: 'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg' },
          { videoId: 'dQw4w9WgXcQ', title: 'Lesson 2: Advanced Concepts', durationSec: 600, durationText: '10:00', thumbnailUrl: 'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg' },
        ],
      };
    }
    const res = await apiClient.get('/admin/api/learning/youtube/playlist', { params: { url } });
    return res.data;
  },

  async bulkAddLessons(courseId: string, lessons: Partial<AdminLessonItem>[]): Promise<{ success: boolean; count: number }> {
    if (isMock()) return { success: true, count: lessons.length };
    const res = await apiClient.post(`/admin/api/learning/courses/${encodeURIComponent(courseId)}/lessons/bulk`, { lessons });
    return res.data;
  },

  async createCourseDriveFolder(
    courseId: string,
    payload?: CourseDriveFolderPayload | string
  ): Promise<CourseDriveFolderResult> {
    const body: CourseDriveFolderPayload =
      typeof payload === 'string' ? { driveFolderUrl: payload } : payload ?? {};
    if (isMock()) {
      return {
        courseId,
        driveFolderId: 'mock-folder-id',
        driveFolderUrl: 'https://drive.google.com/drive/folders/mock-folder-id',
        created: !body.driveFolderUrl && !body.driveFolderId,
      };
    }
    const res = await apiClient.post(
      `/admin/api/learning/courses/${encodeURIComponent(courseId)}/drive-folder`,
      body
    );
    return res.data;
  },

  async listCourseDriveVideos(courseId: string, pageToken?: string): Promise<DriveFolderVideosResponse> {
    if (isMock()) {
      return {
        courseId,
        driveFolderId: 'mock-folder-id',
        driveFolderUrl: 'https://drive.google.com/drive/folders/mock-folder-id',
        videos: [],
        nextPageToken: null,
      };
    }
    const res = await apiClient.get(
      `/admin/api/learning/courses/${encodeURIComponent(courseId)}/drive-folder/videos`,
      { params: pageToken ? { pageToken } : undefined }
    );
    return res.data;
  },

  async probeDriveVideo(url: string): Promise<DriveVideoProbeResult> {
    if (isMock()) {
      return {
        valid: true,
        driveFileId: 'mock-file-id',
        name: 'Lecture_01.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 120 * 1024 * 1024,
        durationSec: 600,
      };
    }
    const res = await apiClient.get('/admin/api/learning/drive/probe', { params: { url } });
    return res.data;
  },

  async createVideoUploadSession(
    courseId: string,
    payload: CourseVideoSessionPayload
  ): Promise<CourseVideoSessionResult> {
    const res = await apiClient.post(
      `/admin/api/learning/courses/${encodeURIComponent(courseId)}/videos/session`,
      payload
    );
    return res.data;
  },

  async completeVideoUpload(
    courseId: string,
    payload: CourseVideoCompletePayload
  ): Promise<CourseVideoUploadResult> {
    const res = await apiClient.post(
      `/admin/api/learning/courses/${encodeURIComponent(courseId)}/videos/complete`,
      payload
    );
    return res.data as CourseVideoUploadResult;
  },

  async streamVideoUpload(
    courseId: string,
    file: File,
    options?: {
      title?: string;
      durationSec?: number | null;
      notes?: string | null;
      order?: number;
      lessonId?: string;
      createLesson?: boolean;
      onProgress?: (progress: DriveUploadProgress) => void;
      signal?: AbortSignal;
    }
  ): Promise<CourseVideoUploadResult> {
    const result = await uploadCourseVideoViaStream({
      courseId,
      file,
      ...options,
    });
    return result as CourseVideoUploadResult;
  },

  async prewarmCourseVideos(
    courseId: string,
    lessonIds?: string[],
    limit?: number
  ): Promise<CoursePrewarmResult> {
    if (isMock()) {
      return {
        courseId,
        totalTargeted: lessonIds?.length ?? 0,
        readyCount: lessonIds?.length ?? 0,
        preparingCount: 0,
        skippedCount: 0,
        lessons: [],
      };
    }
    const res = await apiClient.post(
      `/admin/api/learning/courses/${encodeURIComponent(courseId)}/prewarm`,
      {
        ...(lessonIds && lessonIds.length > 0 ? { lessonIds } : {}),
        ...(limit !== undefined ? { limit } : {}),
      }
    );
    return res.data;
  },
};
