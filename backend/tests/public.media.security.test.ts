import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { Readable } from 'stream';
import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';
import { driveService } from '../src/modules/media/drive';
import {
  clearPublicStudentCaches,
  clearVideoListCache,
  mediaDriveIdCache,
  videoFileIdCache,
} from '../src/modules/public';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    student: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    studentProfile: {
      findFirst: vi.fn(),
    },
    certificate: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
    },
    achievement: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
    },
    resume: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    introVideo: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    submission: {
      findFirst: vi.fn(),
    },
    event: {
      findMany: vi.fn(),
    },
    eventRegistration: {
      findMany: vi.fn(),
    },
    votingCampaign: {
      findMany: vi.fn(),
    },
    notification: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
    enrollment: {
      findMany: vi.fn(),
    },
    githubCommit: {
      aggregate: vi.fn(),
    },
    activityLog: {
      create: vi.fn(),
    },
  },
}));

vi.mock('../src/modules/media/drive', () => ({
  driveService: {
    uploadFile: vi.fn(),
    deleteFileById: vi.fn(),
    deleteFilesByPrefix: vi.fn().mockResolvedValue(0),
    cleanupFailedUpload: vi.fn(),
    generateThumbnail: vi.fn().mockResolvedValue(null),
    streamDriveFile: vi.fn(),
    resolveStudentFolder: vi.fn(),
    createResumableUploadSession: vi.fn(),
    streamUploadToDrive: vi.fn(),
    canRedirectToDrive: vi.fn(() => false),
    getDirectLink: vi.fn(() => null),
    isPubliclyReadable: vi.fn(async () => false),
    getPreviewUrl: vi.fn((id?: string | null) => (id ? `https://drive.google.com/file/d/${id}/preview` : null)),
  },
}));

const STUDENT = {
  studentId: 'stud_sec_1',
  rollNo: '23K61A1290',
  name: 'Security Test Student',
  email: 'sec@sasi.ac.in',
};

const studentToken = jwt.sign(STUDENT, env.STUDENT_JWT_SECRET, { expiresIn: '1h' });

function mockDriveStream(mimeType: string, content = 'payload') {
  (driveService.streamDriveFile as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
    stream: Readable.from([Buffer.from(content)]),
    mimeType,
    size: content.length,
    contentRange: undefined,
  });
}

describe('SEC-6.5 & SEC-6.9 Public Media & Upload Security Regressions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mediaDriveIdCache.clear();
    videoFileIdCache.clear();
    clearPublicStudentCaches();
    clearVideoListCache();
  });

  describe('SEC-6.5: Media Proxy Bypass & Approval/Visibility Gating', () => {
    it('returns 404 for GET /api/public/media/resume/mock_123 and never calls Drive', async () => {
      (prisma.resume.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const res = await request(app).get('/api/public/media/resume/mock_123');

      expect(res.status).toBe(404);
      expect(driveService.streamDriveFile).not.toHaveBeenCalled();
    });

    it('returns 404 for GET /api/public/media/certificate/drive_secret_id when not in DB', async () => {
      (prisma.certificate.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const res = await request(app).get('/api/public/media/certificate/drive_secret_id');

      expect(res.status).toBe(404);
      expect(driveService.streamDriveFile).not.toHaveBeenCalled();
    });

    it('returns 404 for PENDING or isPublic=false certificate, achievement, and video', async () => {
      (prisma.certificate.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (prisma.achievement.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (prisma.introVideo.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (prisma.submission.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const certRes = await request(app).get('/api/public/media/certificate/cert_pending_or_private');
      const achRes = await request(app).get('/api/public/media/achievement/ach_pending_or_private');
      const vidRes = await request(app).get('/api/public/media/video/vid_pending_or_private');

      expect(certRes.status).toBe(404);
      expect(achRes.status).toBe(404);
      expect(vidRes.status).toBe(404);

      expect(prisma.certificate.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'cert_pending_or_private',
          status: 'APPROVED',
          isPublic: true,
          student: { status: { in: ['ACTIVE', 'GRADUATED'] } },
        },
      });
      expect(prisma.achievement.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'ach_pending_or_private',
          status: 'APPROVED',
          isPublic: true,
          student: { status: { in: ['ACTIVE', 'GRADUATED'] } },
        },
      });
      expect(prisma.introVideo.findFirst).toHaveBeenCalledWith({
        where: {
          status: 'APPROVED',
          isPublic: true,
          isActive: true,
          student: { status: { in: ['ACTIVE', 'GRADUATED'] } },
          OR: [
            { id: 'vid_pending_or_private' },
            { studentId: 'vid_pending_or_private' },
            { student: { rollNo: 'vid_pending_or_private' } },
          ],
        },
      });
      expect(driveService.streamDriveFile).not.toHaveBeenCalled();
    });

    it('blocks legacy Submission video fallback when IntroVideo exists and is PENDING or isPublic=false', async () => {
      (prisma.introVideo.findFirst as unknown as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce(null) // findIntroVideoForPublicMedia returns null (not approved/public)
        .mockResolvedValueOnce({ id: 'iv_1', status: 'PENDING', isPublic: false }); // findIntroVideoByRollNo
      (prisma.submission.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: 'sub_1',
        rollNo: '23K61A1290',
        videoDriveId: 'secret_old_drive_vid',
        status: 'REVIEWED',
      });

      const res = await request(app).get('/api/public/media/video/23K61A1290');

      expect(res.status).toBe(404);
      expect(driveService.streamDriveFile).not.toHaveBeenCalled();
    });

    it('does not allow ?v= query parameter to override video driveFileId in getMediaThumbnail', async () => {
      (prisma.introVideo.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (prisma.submission.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const res = await request(app).get('/api/public/media/thumbnail/video/vid_1?v=attacker_drive_id');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('image/svg+xml');
      expect(driveService.generateThumbnail).not.toHaveBeenCalled();
    });
  });

  describe('SEC-6.5: Zero raw driveFileId / previewUrl leakage in public & student DTOs', () => {
    it('GET /api/public/students/:rollNo contains zero raw driveFileId or drive.google.com previewUrl', async () => {
      (prisma.student.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: 'stud_1',
        rollNo: '23K61A1290',
        name: 'Public Student',
        year: 3,
        section: 'A',
        status: 'ACTIVE',
        profile: {
          id: 'prof_1',
          photoDriveId: 'SECRET_PHOTO_DRIVE_ID_001',
          photoUrl: '/api/public/media/photo/prof_1',
          skills: [],
        },
        projects: [],
        teamMemberships: [],
        achievements: [
          {
            id: 'ach_1',
            title: 'Winner',
            proofDriveId: 'SECRET_ACH_DRIVE_ID_002',
            status: 'APPROVED',
            isPublic: true,
          },
        ],
        certificates: [
          {
            id: 'cert_1',
            title: 'AWS Cert',
            fileDriveId: 'SECRET_CERT_DRIVE_ID_003',
            status: 'APPROVED',
            isPublic: true,
          },
        ],
        resumes: [
          {
            id: 'res_1',
            driveFileId: 'SECRET_RESUME_DRIVE_ID_004',
            filename: 'cv.pdf',
            status: 'APPROVED',
          },
        ],
        introVideos: [
          {
            id: 'vid_1',
            driveFileId: 'SECRET_VIDEO_DRIVE_ID_005',
            submittedAt: new Date(),
            publishedAt: new Date(),
            sizeMb: 5,
            status: 'APPROVED',
            isPublic: true,
          },
        ],
        githubAccount: null,
        githubRepos: [],
        githubSkills: [],
        codechefAccount: null,
      });

      const res = await request(app).get('/api/public/students/23K61A1290');

      expect(res.status).toBe(200);
      const serialized = JSON.stringify(res.body);
      expect(serialized).not.toContain('SECRET_PHOTO_DRIVE_ID_001');
      expect(serialized).not.toContain('SECRET_ACH_DRIVE_ID_002');
      expect(serialized).not.toContain('SECRET_CERT_DRIVE_ID_003');
      expect(serialized).not.toContain('SECRET_RESUME_DRIVE_ID_004');
      expect(serialized).not.toContain('SECRET_VIDEO_DRIVE_ID_005');
      expect(serialized).not.toContain('driveFileId');
      expect(serialized).not.toContain('previewUrl');
      expect(serialized).not.toContain('drive.google.com');
    });

    it('student portfolio & me endpoints strip raw driveFileId and previewUrl', async () => {
      (prisma.certificate.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([
        {
          id: 'cert_priv_1',
          studentId: STUDENT.studentId,
          title: 'Pending Cert',
          issuer: 'Org',
          issuedAt: new Date(),
          fileDriveId: 'SECRET_CERT_ID',
          status: 'PENDING',
          isPublic: false,
        },
      ]);
      (prisma.achievement.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([
        {
          id: 'ach_priv_1',
          studentId: STUDENT.studentId,
          title: 'Pending Ach',
          achievedAt: new Date(),
          organization: 'Org',
          proofDriveId: 'SECRET_ACH_ID',
          proofUrl: null,
          status: 'PENDING',
          isPublic: false,
        },
      ]);

      const certsRes = await request(app)
        .get('/api/student/portfolio/certificates')
        .set('Cookie', `pc_student_session=${studentToken}`);
      const achsRes = await request(app)
        .get('/api/student/portfolio/achievements')
        .set('Cookie', `pc_student_session=${studentToken}`);

      expect(certsRes.status).toBe(200);
      expect(achsRes.status).toBe(200);
      const certJson = JSON.stringify(certsRes.body);
      const achJson = JSON.stringify(achsRes.body);
      expect(certJson).not.toContain('SECRET_CERT_ID');
      expect(certJson).not.toContain('driveFileId');
      expect(certJson).not.toContain('previewUrl');
      expect(achJson).not.toContain('SECRET_ACH_ID');
      expect(achJson).not.toContain('driveFileId');
      expect(achJson).not.toContain('previewUrl');
    });
  });

  describe('SEC-6.9: Magic-Byte Validation on Uploads & Streaming MIME Allowlist', () => {
    const htmlPolyglot = Buffer.from('<html><script>alert(1)</script></html>');
    const svgPolyglot = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>');

    it('rejects HTML polyglot disguised as PDF on POST /api/student/resume with 400', async () => {
      const res = await request(app)
        .post('/api/student/resume')
        .set('Cookie', `pc_student_session=${studentToken}`)
        .attach('resume', htmlPolyglot, { filename: 'evil.pdf', contentType: 'application/pdf' });

      expect(res.status).toBe(400);
      expect(driveService.uploadFile).not.toHaveBeenCalled();
    });

    it('rejects SVG polyglot disguised as PNG on POST /api/student/profile/photo with 400', async () => {
      const res = await request(app)
        .post('/api/student/profile/photo')
        .set('Cookie', `pc_student_session=${studentToken}`)
        .attach('photo', svgPolyglot, { filename: 'avatar.png', contentType: 'image/png' });

      expect(res.status).toBe(400);
      expect(driveService.uploadFile).not.toHaveBeenCalled();
    });

    it('rejects SVG/HTML polyglots on POST /api/student/portfolio/certificates and /achievements with 400', async () => {
      (prisma.student.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
        rollNo: STUDENT.rollNo,
      });

      const certRes = await request(app)
        .post('/api/student/portfolio/certificates')
        .set('Cookie', `pc_student_session=${studentToken}`)
        .field('title', 'Polyglot Cert')
        .attach('file', svgPolyglot, { filename: 'cert.png', contentType: 'image/png' });

      const achRes = await request(app)
        .post('/api/student/portfolio/achievements')
        .set('Cookie', `pc_student_session=${studentToken}`)
        .field('title', 'Polyglot Ach')
        .attach('proof', htmlPolyglot, { filename: 'proof.pdf', contentType: 'application/pdf' });

      expect(certRes.status).toBe(400);
      expect(achRes.status).toBe(400);
      expect(driveService.uploadFile).not.toHaveBeenCalled();
      expect(prisma.certificate.create).not.toHaveBeenCalled();
      expect(prisma.achievement.create).not.toHaveBeenCalled();
    });

    it('rejects HTML/SVG polyglot disguised as video/mp4 on POST /api/student/submission/video-stream with 400', async () => {
      (prisma.student.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: STUDENT.studentId,
        rollNo: STUDENT.rollNo,
        name: STUDENT.name,
        year: 3,
        section: 'A',
        branch: 'IT',
      });

      const res = await request(app)
        .post('/api/student/submission/video-stream')
        .set('Cookie', `pc_student_session=${studentToken}`)
        .set('Content-Type', 'video/mp4')
        .set('Content-Length', String(htmlPolyglot.length))
        .set('X-Filename', 'evil.mp4')
        .send(htmlPolyglot);

      expect(res.status).toBe(400);
      expect(driveService.createResumableUploadSession).not.toHaveBeenCalled();
      expect(driveService.streamUploadToDrive).not.toHaveBeenCalled();
    });

    it('forces application/octet-stream and attachment disposition for unexpected Drive mimeType in streamPublicMedia', async () => {
      (prisma.certificate.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: 'cert_html_mime',
        fileDriveId: 'drive_unexpected_html',
        status: 'APPROVED',
        isPublic: true,
      });
      mockDriveStream('text/html', '<script>alert(1)</script>');

      const res = await request(app).get('/api/public/media/certificate/cert_html_mime');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/octet-stream');
      expect(res.headers['content-disposition']).toMatch(/^attachment; filename="certificate-cert_html_mime"/);
      expect(res.headers['x-content-type-options']).toBe('nosniff');

      mediaDriveIdCache.clear();
      (prisma.achievement.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: 'ach_svg_mime',
        proofDriveId: 'drive_unexpected_svg',
        status: 'APPROVED',
        isPublic: true,
      });
      mockDriveStream('image/svg+xml', '<svg onload="alert(1)"/>');

      const svgRes = await request(app).get('/api/public/media/achievement/ach_svg_mime');

      expect(svgRes.status).toBe(200);
      expect(svgRes.headers['content-type']).toContain('application/octet-stream');
      expect(svgRes.headers['content-disposition']).toMatch(/^attachment; filename="achievement-ach_svg_mime"/);
      expect(svgRes.headers['x-content-type-options']).toBe('nosniff');
    });
  });

  describe('Authenticated Owner Preview Routes', () => {
    it('requires student authentication and streams pending owner files safely', async () => {
      const unauth = await request(app).get('/api/student/resume/media');
      expect(unauth.status).toBe(401);

      (prisma.resume.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: 'res_owner_1',
        driveFileId: 'drive_owner_res_1',
        status: 'PENDING',
      });
      mockDriveStream('application/pdf', '%PDF-1.4 owner');

      const authRes = await request(app)
        .get('/api/student/resume/media')
        .set('Cookie', `pc_student_session=${studentToken}`);

      expect(authRes.status).toBe(200);
      expect(authRes.headers['content-type']).toContain('application/pdf');
      expect(authRes.headers['etag']).not.toContain('drive_owner_res_1');
    });
  });
});
