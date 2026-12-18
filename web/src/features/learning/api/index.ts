import { client } from '@/shared/api/client';
import {
  HomeFeedResponse,
  CourseCardSummary,
  CourseDetailResponse,
  LessonDetailResponse,
  QuizDetailResponse,
  QuizStartResponse,
  QuizAttemptResult,
  LessonTranscriptResponse,
  PlaybackResponse,
  PlaybackHeartbeatResponse,
  PrewarmLessonResponse,
} from '../types';
import {
  mockHomeFeed,
  mockCourses,
  mockCourseDetail,
  mockLessonDetail,
  mockQuizDetail,
  mockQuizResult,
  mockTranscript,
} from './fixtures';

const isMock = (): boolean => {
  // Fixtures are development-only. A production build must never render fake
  // courses even if VITE_LEARNING_MOCK was left set in the environment.
  return import.meta.env.DEV && import.meta.env.VITE_LEARNING_MOCK === 'true';
};

export const learningApi = {
  async getHomeFeed(): Promise<HomeFeedResponse> {
    if (isMock()) return mockHomeFeed;
    const res = await client.get('/student/learning/home');
    return res.data;
  },

  async getCourses(params?: {
    page?: number;
    limit?: number;
    category?: string;
    level?: string;
    filter?: string;
    search?: string;
  }): Promise<{
    courses: CourseCardSummary[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    if (isMock()) {
      const filtered = mockCourses.filter((c) => {
        if (params?.filter === 'assigned' && !c.isAssigned) return false;
        if (params?.filter === 'top' && !c.featured) return false;
        if (params?.category && params.category !== 'All' && c.category?.toLowerCase() !== params.category.toLowerCase()) {
          return false;
        }
        if (params?.level && params.level !== 'All' && c.level?.toUpperCase() !== params.level.toUpperCase()) {
          return false;
        }
        if (params?.search) {
          const q = params.search.toLowerCase();
          if (!c.title.toLowerCase().includes(q) && !c.description?.toLowerCase().includes(q)) {
            return false;
          }
        }
        return true;
      });
      return {
        courses: filtered,
        pagination: { page: 1, limit: 20, total: filtered.length, totalPages: 1 },
      };
    }
    const res = await client.get('/student/learning/courses', { params });
    const raw = res.data;
    const courses: CourseCardSummary[] = Array.isArray(raw?.courses) ? raw.courses : [];
    const filtered = courses.filter((c) => {
      if (params?.filter === 'assigned' && !c.isAssigned) return false;
      if (params?.filter === 'top' && !c.featured) return false;
      if (params?.category && params.category !== 'All' && c.category && c.category.toLowerCase() !== params.category.toLowerCase()) {
        return false;
      }
      if (params?.level && params.level !== 'All' && c.level && c.level.toUpperCase() !== params.level.toUpperCase()) {
        return false;
      }
      if (params?.search) {
        const q = params.search.toLowerCase();
        if (!c.title.toLowerCase().includes(q) && !(c.description || '').toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
    const limit = params?.limit ?? raw?.pagination?.limit ?? 12;
    const clientDroppedRows = filtered.length < courses.length;
    const pagination = raw?.pagination && !clientDroppedRows
      ? raw.pagination
      : {
          page: raw?.pagination?.page ?? raw?.page ?? 1,
          limit,
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
        };
    return { courses: filtered, pagination };
  },

  async getCourse(slugOrId: string): Promise<CourseDetailResponse> {
    if (isMock()) return mockCourseDetail;
    const res = await client.get(`/student/learning/courses/${slugOrId}`);
    return res.data;
  },

  async enrollCourse(courseId: string): Promise<{ success: boolean; enrolledAt: string }> {
    if (isMock()) return { success: true, enrolledAt: new Date().toISOString() };
    const res = await client.post(`/student/learning/courses/${courseId}/enroll`);
    return res.data;
  },

  async getMyLearning(): Promise<{
    inProgress: CourseCardSummary[];
    completed: CourseCardSummary[];
    deadlines: any[];
  }> {
    if (isMock()) {
      return {
        inProgress: [mockCourses[0], mockCourses[1]],
        completed: [],
        deadlines: [
          {
            courseId: 'course-2',
            courseTitle: mockCourses[1].title,
            courseSlug: mockCourses[1].slug,
            title: 'Assignment Deadline',
            dueAt: new Date(Date.now() + 86400000 * 2).toISOString(),
            type: 'COURSE' as const,
          },
        ],
      };
    }
    const res = await client.get('/student/learning/my-learning');
    return res.data;
  },

  async getLesson(id: string): Promise<LessonDetailResponse> {
    if (isMock()) return mockLessonDetail;
    const res = await client.get(`/student/learning/lessons/${id}`);
    return res.data;
  },

  async saveProgress(
    lessonId: string,
    data: { secondsWatched: number; maxPositionSec: number; completed?: boolean }
  ): Promise<{ success: boolean; completed: boolean; courseProgressPercent: number }> {
    if (isMock()) return { success: true, completed: !!data.completed, courseProgressPercent: 60 };
    const res = await client.post(`/student/learning/lessons/${lessonId}/progress`, data);
    return res.data;
  },

  async getQuiz(quizId: string): Promise<QuizDetailResponse> {
    if (isMock()) return mockQuizDetail;
    const res = await client.get(`/student/learning/quizzes/${quizId}`);
    return res.data;
  },

  async startQuiz(quizId: string): Promise<QuizStartResponse> {
    if (isMock()) {
      return {
        attemptId: `attempt-${quizId}`,
        startedAt: new Date().toISOString(),
        timeLimitMin: mockQuizDetail.timeLimitMin,
        serverTime: new Date().toISOString(),
      };
    }
    const res = await client.post(`/student/learning/quizzes/${quizId}/start`);
    return res.data;
  },

  async submitQuiz(
    quizId: string,
    data: { attemptId: string; answers: Array<{ questionId: string; selectedOptionIds: string[] }> }
  ): Promise<QuizAttemptResult> {
    if (isMock()) return mockQuizResult;
    const res = await client.post(`/student/learning/quizzes/${quizId}/submit`, data);
    return res.data;
  },

  async getQuizAttempts(quizId: string): Promise<{ attempts: any[] }> {
    if (isMock()) return { attempts: [mockQuizResult] };
    const res = await client.get(`/student/learning/quizzes/${quizId}/attempts`);
    return res.data;
  },

  async getLessonTranscript(lessonId: string): Promise<LessonTranscriptResponse> {
    if (isMock()) return mockTranscript;
    const res = await client.get(`/student/learning/lessons/${lessonId}/transcript`);
    return res.data;
  },

  async getPlayback(
    lessonId: string,
    clientTabId?: string,
    signal?: AbortSignal,
  ): Promise<PlaybackResponse> {
    if (isMock()) {
      return {
        status: 'READY',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        leaseId: 'mock-lease-1',
        ...(clientTabId ? { clientTabId } : {}),
      };
    }
    const res = await client.post(
      `/student/learning/lessons/${lessonId}/playback`,
      clientTabId ? { clientTabId } : undefined,
      signal ? { signal } : undefined,
    );
    return res.data;
  },

  async heartbeatPlayback(
    lessonId: string,
    clientTabId?: string,
    signal?: AbortSignal,
  ): Promise<PlaybackHeartbeatResponse> {
    if (isMock()) {
      return {
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        ...(clientTabId ? { clientTabId } : {}),
      };
    }
    const res = await client.post(
      `/student/learning/lessons/${lessonId}/playback/heartbeat`,
      clientTabId ? { clientTabId } : undefined,
      signal ? { signal } : undefined,
    );
    return res.data;
  },

  async releasePlayback(lessonId: string, clientTabId?: string): Promise<{ released: boolean }> {
    if (isMock()) return { released: true };
    const res = await client.delete(
      `/student/learning/lessons/${lessonId}/playback`,
      clientTabId ? { params: { clientTabId } } : undefined,
    );
    return res.data;
  },

  async prewarmLesson(lessonId: string): Promise<PrewarmLessonResponse> {
    if (isMock()) return { status: 'READY' };
    const res = await client.post(`/student/learning/lessons/${lessonId}/prewarm`);
    return res.data;
  },
};
