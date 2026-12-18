import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import { CourseStatus, EnrolmentType, LessonType } from '@prisma/client';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    lesson: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    enrollment: {
      findUnique: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
    },
    lessonProgress: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      count: vi.fn(),
      findMany: vi.fn(),
    },
    videoLease: {
      deleteMany: vi.fn(),
    },
  },
}));

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: mockPrisma,
}));

import { env } from '../src/config/env';
import { errorHandler } from '../src/middleware/errorHandler';
import { studentProgressRouter } from '../src/modules/learning-progress/progress.routes';

const app = express();
app.use(cookieParser());
app.use(express.json());
app.use('/api/student/learning', studentProgressRouter);
app.use(errorHandler);

const studentPayload = {
  studentId: 'stud_sec_progress_1',
  rollNo: '23K61A1288',
  name: 'Security Test Student',
};
const studentToken = jwt.sign(studentPayload, env.STUDENT_JWT_SECRET);
const studentCookie = `pc_student_session=${studentToken}`;

describe('Learning Progress Security Regression Tests (SEC-6.6 & SEC-6.7)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('SEC-6.6: Authorization gate & server-derived completion in updateProgress', () => {
    it('returns 403 when an unenrolled student posts progress to an ASSIGNED_ONLY course lesson', async () => {
      mockPrisma.lesson.findUnique.mockResolvedValueOnce({
        id: 'lesson_assigned_only',
        courseId: 'course_assigned_only',
        type: LessonType.VIDEO,
        durationSec: 120,
        course: {
          id: 'course_assigned_only',
          title: 'Private Cohort Course',
          slug: 'private-cohort',
          status: CourseStatus.PUBLISHED,
          enrolment: EnrolmentType.ASSIGNED_ONLY,
        },
        quiz: null,
      });
      mockPrisma.enrollment.findUnique.mockResolvedValueOnce(null);

      const res = await request(app)
        .post('/api/student/learning/lessons/lesson_assigned_only/progress')
        .set('Cookie', studentCookie)
        .send({ secondsWatched: 120, maxPositionSec: 120, completed: true });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
      expect(mockPrisma.lessonProgress.upsert).not.toHaveBeenCalled();
    });

    it('returns 404 when a student posts progress to a DRAFT course lesson', async () => {
      mockPrisma.lesson.findUnique.mockResolvedValueOnce({
        id: 'lesson_draft_course',
        courseId: 'course_draft',
        type: LessonType.NOTES,
        durationSec: null,
        course: {
          id: 'course_draft',
          title: 'Draft Course',
          slug: 'draft-course',
          status: CourseStatus.DRAFT,
          enrolment: EnrolmentType.OPEN,
        },
        quiz: null,
      });

      const res = await request(app)
        .post('/api/student/learning/lessons/lesson_draft_course/progress')
        .set('Cookie', studentCookie)
        .send({ secondsWatched: 0, maxPositionSec: 0, completed: true });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('NOT_FOUND');
      expect(mockPrisma.lessonProgress.upsert).not.toHaveBeenCalled();
    });

    it('ignores spoofed completed: true on an unwatched VIDEO lesson', async () => {
      mockPrisma.lesson.findUnique.mockResolvedValueOnce({
        id: 'lesson_video_unwatched',
        courseId: 'course_open',
        type: LessonType.VIDEO,
        durationSec: 200,
        course: {
          id: 'course_open',
          title: 'Open Course',
          slug: 'open-course',
          status: CourseStatus.PUBLISHED,
          enrolment: EnrolmentType.OPEN,
        },
        quiz: null,
      });
      mockPrisma.enrollment.findUnique.mockResolvedValueOnce({
        id: 'enr_open_1',
        studentId: studentPayload.studentId,
        courseId: 'course_open',
        status: 'ACTIVE',
        lastAccessedAt: new Date(),
      });
      mockPrisma.lessonProgress.findUnique.mockResolvedValueOnce(null);
      mockPrisma.lessonProgress.upsert.mockResolvedValueOnce({});
      mockPrisma.lesson.count.mockResolvedValueOnce(3);
      mockPrisma.lessonProgress.count.mockResolvedValueOnce(0);

      const res = await request(app)
        .post('/api/student/learning/lessons/lesson_video_unwatched/progress')
        .set('Cookie', studentCookie)
        .send({
          secondsWatched: 10, // 5% (< 90%)
          maxPositionSec: 180,
          completed: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.completed).toBe(false);
      expect(mockPrisma.lessonProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ completed: false, completedAt: null }),
          update: expect.objectContaining({ completed: false, completedAt: null }),
        }),
      );
    });

    it('ignores spoofed completed: true on an unwatched YOUTUBE lesson', async () => {
      mockPrisma.lesson.findUnique.mockResolvedValueOnce({
        id: 'lesson_yt_unwatched',
        courseId: 'course_open',
        type: LessonType.YOUTUBE,
        durationSec: 300,
        course: {
          id: 'course_open',
          title: 'Open Course',
          slug: 'open-course',
          status: CourseStatus.PUBLISHED,
          enrolment: EnrolmentType.OPEN,
        },
        quiz: null,
      });
      mockPrisma.enrollment.findUnique.mockResolvedValueOnce({
        id: 'enr_open_1',
        studentId: studentPayload.studentId,
        courseId: 'course_open',
        status: 'ACTIVE',
        lastAccessedAt: new Date(),
      });
      mockPrisma.lessonProgress.findUnique.mockResolvedValueOnce(null);
      mockPrisma.lessonProgress.upsert.mockResolvedValueOnce({});
      mockPrisma.lesson.count.mockResolvedValueOnce(3);
      mockPrisma.lessonProgress.count.mockResolvedValueOnce(0);

      const res = await request(app)
        .post('/api/student/learning/lessons/lesson_yt_unwatched/progress')
        .set('Cookie', studentCookie)
        .send({
          secondsWatched: 0,
          maxPositionSec: 0,
          completed: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.completed).toBe(false);
      expect(mockPrisma.lessonProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ completed: false }),
          update: expect.objectContaining({ completed: false }),
        }),
      );
    });

    it('ignores spoofed completed: true on a QUIZ lesson', async () => {
      mockPrisma.lesson.findUnique.mockResolvedValueOnce({
        id: 'lesson_quiz_1',
        courseId: 'course_open',
        type: LessonType.QUIZ,
        durationSec: null,
        course: {
          id: 'course_open',
          title: 'Open Course',
          slug: 'open-course',
          status: CourseStatus.PUBLISHED,
          enrolment: EnrolmentType.OPEN,
        },
        quiz: { id: 'quiz_1', dueAt: null },
      });
      mockPrisma.enrollment.findUnique.mockResolvedValueOnce({
        id: 'enr_open_1',
        studentId: studentPayload.studentId,
        courseId: 'course_open',
        status: 'ACTIVE',
        lastAccessedAt: new Date(),
      });
      mockPrisma.lessonProgress.findUnique.mockResolvedValueOnce(null);
      mockPrisma.lessonProgress.upsert.mockResolvedValueOnce({});
      mockPrisma.lesson.count.mockResolvedValueOnce(3);
      mockPrisma.lessonProgress.count.mockResolvedValueOnce(0);

      const res = await request(app)
        .post('/api/student/learning/lessons/lesson_quiz_1/progress')
        .set('Cookie', studentCookie)
        .send({
          secondsWatched: 0,
          maxPositionSec: 0,
          completed: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.completed).toBe(false);
      expect(mockPrisma.lessonProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ completed: false }),
          update: expect.objectContaining({ completed: false }),
        }),
      );
    });

    it('still honors completed: true for NOTES lessons when authorized', async () => {
      mockPrisma.lesson.findUnique.mockResolvedValueOnce({
        id: 'lesson_notes_1',
        courseId: 'course_open',
        type: LessonType.NOTES,
        durationSec: null,
        course: {
          id: 'course_open',
          title: 'Open Course',
          slug: 'open-course',
          status: CourseStatus.PUBLISHED,
          enrolment: EnrolmentType.OPEN,
        },
        quiz: null,
      });
      mockPrisma.enrollment.findUnique.mockResolvedValueOnce({
        id: 'enr_open_1',
        studentId: studentPayload.studentId,
        courseId: 'course_open',
        status: 'ACTIVE',
        lastAccessedAt: new Date(),
      });
      mockPrisma.lessonProgress.findUnique.mockResolvedValueOnce(null);
      mockPrisma.lessonProgress.upsert.mockResolvedValueOnce({});
      mockPrisma.lesson.count.mockResolvedValueOnce(2);
      mockPrisma.lessonProgress.count.mockResolvedValueOnce(1);

      const res = await request(app)
        .post('/api/student/learning/lessons/lesson_notes_1/progress')
        .set('Cookie', studentCookie)
        .send({
          secondsWatched: 0,
          maxPositionSec: 0,
          completed: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.completed).toBe(true);
    });
  });

  describe('SEC-6.7: Reject ?token= query auth on requireStudentAuth', () => {
    it('returns 401 when JWT is passed only via ?token= query parameter', async () => {
      const getRes = await request(app).get(
        `/api/student/learning/my-learning?token=${encodeURIComponent(studentToken)}`,
      );
      expect(getRes.status).toBe(401);

      const progressRes = await request(app)
        .post(`/api/student/learning/lessons/l1/progress?token=${encodeURIComponent(studentToken)}`)
        .send({ secondsWatched: 10, maxPositionSec: 10 });
      expect(progressRes.status).toBe(401);

      const releaseRes = await request(app)
        .post(
          `/api/student/learning/lessons/l1/playback/release?token=${encodeURIComponent(studentToken)}`,
        )
        .send({ clientTabId: 'tab-1' });
      expect(releaseRes.status).toBe(401);
    });

    it('accepts Authorization: Bearer header for keepalive progress & release requests', async () => {
      mockPrisma.videoLease.deleteMany.mockResolvedValueOnce({ count: 1 });
      const releaseRes = await request(app)
        .post('/api/student/learning/lessons/l1/playback/release')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ clientTabId: 'tab-keepalive' });

      expect(releaseRes.status).toBe(200);
      expect(releaseRes.body).toEqual({ released: true });
      expect(mockPrisma.videoLease.deleteMany).toHaveBeenCalledWith({
        where: {
          studentId: studentPayload.studentId,
          lessonId: 'l1',
          clientTabId: 'tab-keepalive',
        },
      });
    });
  });
});
