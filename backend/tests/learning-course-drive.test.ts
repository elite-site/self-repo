import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { CourseStatus, EnrolmentType, LessonType, VideoCacheStatus } from '@prisma/client';
import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';
import { driveService } from '../src/modules/media';
import { cacheService } from '../src/modules/video-cache';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    course: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    lesson: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      createMany: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    enrollment: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      upsert: vi.fn(),
      groupBy: vi.fn(),
    },
    lessonProgress: {
      findMany: vi.fn(),
    },
    videoCache: {
      findMany: vi.fn(),
    },
    submission: { count: vi.fn() },
    introVideo: { count: vi.fn() },
    resume: { count: vi.fn() },
    certificate: { count: vi.fn() },
    achievement: { count: vi.fn() },
    studentProfile: { count: vi.fn() },
    driveFolderCache: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
    activityLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn((promises) => Promise.all(promises)),
  },
}));

vi.mock('../src/modules/admin/services/activity.service', () => ({
  ActivityService: {
    log: vi.fn().mockResolvedValue(undefined),
    logNonBlocking: vi.fn(),
  },
}));

const studentToken = jwt.sign(
  {
    studentId: 'stud_drive_1',
    rollNo: '23K61A1201',
    name: 'Drive Student',
    email: 'stud@sasi.ac.in',
  },
  env.STUDENT_JWT_SECRET,
);
const studentCookie = `pc_student_session=${studentToken}`;

const adminToken = jwt.sign(
  {
    userId: 'admin_drive_1',
    email: 'admin@sasi.ac.in',
    username: 'admin_drive',
    role: 'ADMIN',
  },
  env.JWT_SECRET,
);
const adminCookie = `${env.ADMIN_SESSION_COOKIE_NAME}=${adminToken}`;

describe('LearningHub - Course Drive Folders, Direct Upload, Pre-Warm & Storage Quota', () => {
  beforeEach(() => {
    env.FEATURE_LEARNINGHUB = true;
    env.FEATURE_VIDEO_CACHE = true;
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (prisma.videoCache.findMany as any).mockResolvedValue([]);
    (prisma.enrollment.groupBy as any).mockResolvedValue([]);
  });

  describe('SEC-4 Enforcement (Student vs Admin DTOs)', () => {
    it('omits driveFolderId, driveFolderUrl, and driveFileId from student course list and detail', async () => {
      (prisma.course.findMany as any).mockResolvedValue([
        {
          id: 'c_sec',
          title: 'Systems Engineering',
          slug: 'systems-engineering',
          description: 'Core systems',
          thumbnailUrl: null,
          category: 'Systems',
          level: 'INTERMEDIATE',
          estimatedHours: 8,
          status: CourseStatus.PUBLISHED,
          enrolment: EnrolmentType.OPEN,
          featured: false,
          dueAt: null,
          driveFolderId: 'secret_folder_123',
          createdAt: new Date('2026-01-01'),
          updatedAt: new Date('2026-01-02'),
          lessons: [{ id: 'l_vid', durationSec: 600 }],
          _count: { lessons: 1, enrollments: 3 },
        },
      ]);
      (prisma.course.count as any).mockResolvedValue(1);
      (prisma.enrollment.findMany as any).mockResolvedValue([]);

      const listRes = await request(app)
        .get('/api/student/learning/courses')
        .set('Cookie', studentCookie);

      expect(listRes.status).toBe(200);
      expect(listRes.body.courses[0]).not.toHaveProperty('driveFolderId');
      expect(listRes.body.courses[0]).not.toHaveProperty('driveFolderUrl');
      expect(listRes.body.courses[0]).not.toHaveProperty('hasDriveFolder');

      (prisma.course.findFirst as any).mockResolvedValue({
        id: 'c_sec',
        title: 'Systems Engineering',
        slug: 'systems-engineering',
        description: 'Core systems',
        thumbnailUrl: null,
        category: 'Systems',
        level: 'INTERMEDIATE',
        estimatedHours: 8,
        status: CourseStatus.PUBLISHED,
        enrolment: EnrolmentType.OPEN,
        featured: false,
        dueAt: null,
        driveFolderId: 'secret_folder_123',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
        lessons: [
          {
            id: 'l_vid',
            courseId: 'c_sec',
            title: 'Lecture 1',
            order: 1,
            type: LessonType.VIDEO,
            driveFileId: 'secret_drive_file_999',
            durationSec: 600,
          },
        ],
        _count: { lessons: 1, enrollments: 3 },
      });
      (prisma.enrollment.findUnique as any).mockResolvedValue(null);
      (prisma.lessonProgress.findMany as any).mockResolvedValue([]);

      const detailRes = await request(app)
        .get('/api/student/learning/courses/systems-engineering')
        .set('Cookie', studentCookie);

      expect(detailRes.status).toBe(200);
      expect(detailRes.body.course).not.toHaveProperty('driveFolderId');
      expect(detailRes.body.course).not.toHaveProperty('driveFolderUrl');
      expect(detailRes.body.course.lessons[0]).toMatchObject({
        id: 'l_vid',
        hasVideo: true,
      });
      expect(detailRes.body.course.lessons[0]).not.toHaveProperty('driveFileId');
      expect(detailRes.body.course.lessons[0]).not.toHaveProperty('cacheStatus');
    });

    it('returns driveFolderId/driveFolderUrl and R2 cacheStatus/cacheSizeMb on admin detail while stripping driveFileId', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'c_adm',
        title: 'Compilers',
        slug: 'compilers',
        description: 'Compilers',
        status: CourseStatus.DRAFT,
        driveFolderId: 'folder_abc',
        lessons: [
          {
            id: 'l_ready',
            courseId: 'c_adm',
            title: 'Lexer',
            order: 1,
            type: LessonType.VIDEO,
            youtubeVideoId: null,
            url: null,
            driveFileId: 'drive_f1',
            notes: null,
            durationSec: 420,
          },
          {
            id: 'l_uncached',
            courseId: 'c_adm',
            title: 'Parser',
            order: 2,
            type: LessonType.VIDEO,
            youtubeVideoId: null,
            url: null,
            driveFileId: 'drive_f2',
            notes: null,
            durationSec: 500,
          },
          {
            id: 'l_yt',
            courseId: 'c_adm',
            title: 'Overview',
            order: 3,
            type: LessonType.YOUTUBE,
            youtubeVideoId: 'dQw4w9WgXcQ',
            url: null,
            driveFileId: null,
            notes: null,
            durationSec: 120,
          },
        ],
        targets: [],
      });
      (prisma.videoCache.findMany as any).mockResolvedValue([
        {
          driveFileId: 'drive_f1',
          status: VideoCacheStatus.READY,
          sizeBytes: BigInt(10 * 1024 * 1024),
        },
      ]);

      const res = await request(app)
        .get('/admin/api/learning/courses/c_adm')
        .set('Cookie', adminCookie);

      expect(res.status).toBe(200);
      expect(res.body.driveFolderId).toBe('folder_abc');
      expect(res.body.driveFolderUrl).toContain('folder_abc');
      expect(res.body.hasDriveFolder).toBe(true);
      expect(res.body.lessons[0]).toMatchObject({
        id: 'l_ready',
        hasVideo: true,
        cacheStatus: 'READY',
        cacheSizeMb: 10,
      });
      expect(res.body.lessons[0]).not.toHaveProperty('driveFileId');
      expect(res.body.lessons[1]).toMatchObject({
        id: 'l_uncached',
        hasVideo: true,
        cacheStatus: 'UNCACHED',
        cacheSizeMb: null,
      });
      expect(res.body.lessons[1]).not.toHaveProperty('driveFileId');
      expect(res.body.lessons[2]).toMatchObject({
        id: 'l_yt',
        hasVideo: false,
        cacheStatus: null,
        cacheSizeMb: null,
      });
    });
  });

  describe('Course Create/Update & POST /courses/:id/drive-folder', () => {
    it('creates a dedicated Drive folder when createDriveFolder=true on POST /courses', async () => {
      const resolveSpy = vi
        .spyOn(driveService, 'resolveCourseFolder')
        .mockResolvedValue({ folderId: 'folder_created_1', relativePath: 'Courses/cloud-101' });

      (prisma.course.create as any).mockResolvedValue({
        id: 'c_new_drive',
        title: 'Cloud 101',
        slug: 'cloud-101',
        description: 'Cloud basics',
        driveFolderId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      (prisma.course.update as any).mockResolvedValue({
        id: 'c_new_drive',
        title: 'Cloud 101',
        slug: 'cloud-101',
        description: 'Cloud basics',
        driveFolderId: 'folder_created_1',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await request(app)
        .post('/admin/api/learning/courses')
        .set('Cookie', adminCookie)
        .send({
          title: 'Cloud 101',
          description: 'Cloud basics',
          createDriveFolder: true,
        });

      expect(res.status).toBe(201);
      expect(resolveSpy).toHaveBeenCalled();
      expect(prisma.course.update).toHaveBeenCalledWith({
        where: { id: 'c_new_drive' },
        data: { driveFolderId: 'folder_created_1' },
      });
      expect(res.body.driveFolderId).toBe('folder_created_1');
      expect(res.body.hasDriveFolder).toBe(true);
    });

    it('binds an admin-supplied driveFolderUrl via POST /courses/:id/drive-folder', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'c_bind',
        slug: 'bind-course',
        driveFolderId: null,
        lessons: [],
      });
      vi.spyOn(driveService, 'validateDriveFolder').mockResolvedValue({
        id: '1AbCdEfGhIjKlMnOp',
        name: 'Shared Course Videos',
      });
      (prisma.course.update as any).mockResolvedValue({
        id: 'c_bind',
        driveFolderId: '1AbCdEfGhIjKlMnOp',
      });

      const res = await request(app)
        .post('/admin/api/learning/courses/c_bind/drive-folder')
        .set('Cookie', adminCookie)
        .send({
          driveFolderUrl: 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing',
        });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        courseId: 'c_bind',
        driveFolderId: '1AbCdEfGhIjKlMnOp',
        created: false,
      });
      expect(res.body.driveFolderUrl).toContain('1AbCdEfGhIjKlMnOp');
    });

    it('rejects inaccessible Drive folders on POST /courses/:id/drive-folder', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'c_bind',
        slug: 'bind-course',
        driveFolderId: null,
        lessons: [],
      });
      vi.spyOn(driveService, 'validateDriveFolder').mockResolvedValue(null);

      const res = await request(app)
        .post('/admin/api/learning/courses/c_bind/drive-folder')
        .set('Cookie', adminCookie)
        .send({ driveFolderId: 'bad_folder_id' });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /courses/:id/drive-folder/videos & GET /drive/probe', () => {
    it('lists folder videos with linked lesson & cache status metadata', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'c_list',
        slug: 'list-course',
        driveFolderId: 'folder_xyz',
        lessons: [
          {
            id: 'lesson_1',
            title: 'Intro Lecture',
            driveFileId: 'vid_1',
          },
        ],
      });
      const listSpy = vi.spyOn(driveService, 'listFolderVideos').mockResolvedValue({
        files: [
          {
            id: 'vid_1',
            name: '01_intro.mp4',
            mimeType: 'video/mp4',
            sizeBytes: 50 * 1024 * 1024,
            durationSec: 320,
            thumbnailLink: null,
            modifiedTime: '2026-12-01T10:00:00Z',
          },
          {
            id: 'vid_2',
            name: '02_deep_dive.mp4',
            mimeType: 'video/mp4',
            sizeBytes: 120 * 1024 * 1024,
            durationSec: 900,
            thumbnailLink: null,
            modifiedTime: '2026-12-02T10:00:00Z',
          },
        ],
        nextPageToken: 'next_page_2',
      });
      (prisma.videoCache.findMany as any).mockResolvedValue([
        {
          driveFileId: 'vid_1',
          status: VideoCacheStatus.READY,
          sizeBytes: BigInt(50 * 1024 * 1024),
        },
      ]);

      const res = await request(app)
        .get('/admin/api/learning/courses/c_list/drive-folder/videos?pageToken=tok1')
        .set('Cookie', adminCookie);

      expect(res.status).toBe(200);
      expect(listSpy).toHaveBeenCalledWith('folder_xyz', 'tok1');
      expect(res.body.nextPageToken).toBe('next_page_2');
      expect(res.body.videos).toHaveLength(2);
      expect(res.body.videos[0]).toMatchObject({
        driveFileId: 'vid_1',
        alreadyLinked: true,
        linkedLessonId: 'lesson_1',
        linkedLessonTitle: 'Intro Lecture',
        cacheStatus: 'READY',
        cacheSizeMb: 50,
      });
      expect(res.body.videos[1]).toMatchObject({
        driveFileId: 'vid_2',
        alreadyLinked: false,
        linkedLessonId: null,
        cacheStatus: null,
      });
    });

    it('probes valid and invalid Drive video URLs via GET /drive/probe', async () => {
      vi.spyOn(driveService, 'getFileMetadata').mockResolvedValue({
        id: '1VideoProbeId',
        name: 'Lecture_03.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 24_000_000,
        durationSec: 645,
      } as any);

      const okRes = await request(app)
        .get('/admin/api/learning/drive/probe')
        .query({ url: 'https://drive.google.com/file/d/1VideoProbeId/view' })
        .set('Cookie', adminCookie);

      expect(okRes.status).toBe(200);
      expect(okRes.body).toEqual({
        valid: true,
        driveFileId: '1VideoProbeId',
        name: 'Lecture_03.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 24_000_000,
        durationSec: 645,
      });

      vi.spyOn(driveService, 'getFileMetadata').mockResolvedValue({
        id: '1PdfId',
        name: 'Slides.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 500_000,
      } as any);

      const pdfRes = await request(app)
        .get('/admin/api/learning/drive/probe')
        .query({ url: '1PdfId' })
        .set('Cookie', adminCookie);

      expect(pdfRes.status).toBe(200);
      expect(pdfRes.body.valid).toBe(false);
      expect(pdfRes.body.error).toMatch(/not a video/i);
    });
  });

  describe('Direct Resumable Session, Complete & Piped Stream Upload', () => {
    it('creates an origin-validated resumable session and auto-provisions course driveFolderId', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'c_up',
        slug: 'upload-course',
        driveFolderId: null,
        lessons: [],
      });
      vi.spyOn(driveService, 'isUsingMock', 'get').mockReturnValue(false);
      vi.spyOn(driveService, 'resolveCourseFolder').mockResolvedValue({
        folderId: 'folder_auto_1',
        relativePath: 'Courses/upload-course',
      });
      (prisma.course.update as any).mockResolvedValue({ id: 'c_up', driveFolderId: 'folder_auto_1' });
      const sessionSpy = vi
        .spyOn(driveService, 'createResumableUploadSession')
        .mockResolvedValue('https://www.googleapis.com/upload/drive/v3/files?upload_id=abc');

      const res = await request(app)
        .post('/admin/api/learning/courses/c_up/videos/session')
        .set('Cookie', adminCookie)
        .set('Origin', 'http://localhost:5173')
        .send({
          fileName: 'lecture_01.mp4',
          fileSize: 5 * 1024 * 1024,
          mimeType: 'video/mp4',
        });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        sessionUrl: 'https://www.googleapis.com/upload/drive/v3/files?upload_id=abc',
        chunkSize: 8 * 1024 * 1024,
        driveFolderId: 'folder_auto_1',
      });
      expect(sessionSpy).toHaveBeenCalledWith(
        'lecture_01.mp4',
        'video/mp4',
        5 * 1024 * 1024,
        'folder_auto_1',
        { clientOrigin: 'http://localhost:5173', replaceExisting: false },
      );
    });

    it('verifies uploaded video on POST /videos/complete and creates sanitized Lesson', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'c_up',
        slug: 'upload-course',
        driveFolderId: 'folder_auto_1',
        lessons: [],
      });
      vi.spyOn(driveService, 'verifyUploadedVideoFile').mockResolvedValue({
        valid: true,
        fileMeta: {
          id: 'drive_vid_123',
          name: 'lecture_01.mp4',
          size: 5_242_880,
          sizeBytes: 5_242_880,
          mimeType: 'video/mp4',
          durationSec: 410,
        },
      });
      (prisma.lesson.findFirst as any).mockResolvedValue({ order: 2 });
      (prisma.lesson.create as any).mockResolvedValue({
        id: 'lesson_created_1',
        courseId: 'c_up',
        title: 'Lecture 01',
        order: 3,
        type: LessonType.VIDEO,
        youtubeVideoId: null,
        url: null,
        driveFileId: 'drive_vid_123',
        notes: null,
        durationSec: 410,
      });

      const res = await request(app)
        .post('/admin/api/learning/courses/c_up/videos/complete')
        .set('Cookie', adminCookie)
        .send({
          driveFileId: 'drive_vid_123',
          title: 'Lecture 01',
          createLesson: true,
        });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        success: true,
        driveFileId: 'drive_vid_123',
        fileName: 'lecture_01.mp4',
        sizeBytes: 5_242_880,
        durationSec: 410,
      });
      expect(res.body.lesson).toMatchObject({
        id: 'lesson_created_1',
        title: 'Lecture 01',
        hasVideo: true,
        cacheStatus: 'UNCACHED',
      });
      expect(res.body.lesson).not.toHaveProperty('driveFileId');
    });

    it('streams upload directly to Drive via POST /videos/stream without RAM buffering', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'c_stream',
        slug: 'stream-course',
        driveFolderId: 'folder_stream_1',
        lessons: [],
      });
      vi.spyOn(driveService, 'createResumableUploadSession').mockResolvedValue('https://upload.example/session');
      const streamSpy = vi
        .spyOn(driveService, 'streamUploadToDrive')
        .mockImplementation(async (_url, _mime, _len, inputStream) => {
          // Consume stream directly as a pipe destination would
          for await (const _chunk of inputStream) {
            // noop
          }
          return 'drive_streamed_99';
        });
      vi.spyOn(driveService, 'verifyUploadedVideoFile').mockResolvedValue({
        valid: true,
        fileMeta: {
          id: 'drive_streamed_99',
          name: 'streamed.mp4',
          size: 16,
          sizeBytes: 16,
          mimeType: 'video/mp4',
          durationSec: null,
        },
      });
      vi.spyOn(driveService, 'getFileMetadata').mockResolvedValue({
        id: 'drive_streamed_99',
        mimeType: 'video/mp4',
        sizeBytes: 16,
        durationSec: 185,
      } as any);
      (prisma.lesson.findFirst as any).mockResolvedValue(null);
      (prisma.lesson.create as any).mockResolvedValue({
        id: 'lesson_stream_1',
        courseId: 'c_stream',
        title: 'Streamed Lecture',
        order: 0,
        type: LessonType.VIDEO,
        youtubeVideoId: null,
        url: null,
        driveFileId: 'drive_streamed_99',
        notes: null,
        durationSec: 185,
      });

      const payload = Buffer.from('0123456789abcdef');
      const res = await request(app)
        .post('/admin/api/learning/courses/c_stream/videos/stream')
        .set('Cookie', adminCookie)
        .set('Content-Type', 'video/mp4')
        .set('Content-Length', String(payload.length))
        .set('x-file-name', 'streamed.mp4')
        .set('x-mime-type', 'video/mp4')
        .set('x-lesson-title', 'Streamed Lecture')
        .set('x-create-lesson', 'true')
        .send(payload);

      expect(res.status).toBe(201);
      expect(streamSpy).toHaveBeenCalledTimes(1);
      expect(res.body).toMatchObject({
        success: true,
        driveFileId: 'drive_streamed_99',
        durationSec: 185,
      });
      expect(res.body.lesson).toMatchObject({
        id: 'lesson_stream_1',
        hasVideo: true,
      });
      expect(res.body.lesson).not.toHaveProperty('driveFileId');
    });

    it('rejects unauthenticated requests to Drive course endpoints with 401', async () => {
      const res = await request(app).get('/admin/api/learning/drive/probe?url=123');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /courses/:id/prewarm & Admin Storage Drive Quota', () => {
    it('pre-warms VIDEO lessons via cacheService.ensureCached with { prewarm: true }', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'c_warm',
        lessons: [
          { id: 'l1', title: 'Video 1', type: LessonType.VIDEO, driveFileId: 'df_1' },
          { id: 'l2', title: 'Notes 1', type: LessonType.NOTES, driveFileId: null },
          { id: 'l3', title: 'Video 2', type: LessonType.VIDEO, driveFileId: 'df_2' },
        ],
      });

      const ensureSpy = vi
        .spyOn(cacheService, 'ensureCached')
        .mockResolvedValueOnce({ status: 'READY', r2Key: 'lesson-cache/1' })
        .mockResolvedValueOnce({ status: 'PREPARING' });

      const res = await request(app)
        .post('/admin/api/learning/courses/c_warm/prewarm')
        .set('Cookie', adminCookie)
        .send({ limit: 5 });

      expect(res.status).toBe(200);
      expect(ensureSpy).toHaveBeenCalledTimes(2);
      expect(ensureSpy).toHaveBeenNthCalledWith(1, 'df_1', { prewarm: true });
      expect(ensureSpy).toHaveBeenNthCalledWith(2, 'df_2', { prewarm: true });
      expect(res.body).toEqual({
        courseId: 'c_warm',
        totalTargeted: 2,
        readyCount: 1,
        preparingCount: 1,
        skippedCount: 0,
        lessons: [
          { lessonId: 'l1', title: 'Video 1', status: 'READY' },
          { lessonId: 'l3', title: 'Video 2', status: 'PREPARING' },
        ],
      });
    });

    it('wires driveService.getStorageQuota() into GET /admin/api/storage cleanly', async () => {
      (prisma.submission.count as any).mockResolvedValue(4);
      (prisma.introVideo.count as any).mockResolvedValue(2);
      (prisma.resume.count as any).mockResolvedValue(3);
      (prisma.certificate.count as any).mockResolvedValue(5);
      (prisma.achievement.count as any).mockResolvedValue(1);
      (prisma.studentProfile.count as any).mockResolvedValue(6);
      (prisma.driveFolderCache.count as any).mockResolvedValue(2);
      (prisma.driveFolderCache.findMany as any).mockResolvedValue([]);

      vi.spyOn(driveService, 'getStorageQuota').mockResolvedValue({
        limitBytes: 15_000_000_000,
        usageBytes: 5_000_000_000,
        usageInDriveBytes: 4_500_000_000,
        availableBytes: 10_000_000_000,
      });

      const res = await request(app)
        .get('/admin/api/storage')
        .set('Cookie', adminCookie);

      expect(res.status).toBe(200);
      expect(res.body.drive.quota).toEqual({
        limitBytes: 15_000_000_000,
        usageBytes: 5_000_000_000,
        usageInDriveBytes: 4_500_000_000,
        availableBytes: 10_000_000_000,
      });
      expect(res.body.inventory.totalFiles).toBe(21);
    });
  });
});
