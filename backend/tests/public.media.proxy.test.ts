import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Readable } from 'stream';
import app from '../src/server';
import { prisma } from '../src/infrastructure/prisma';
import { driveService } from '../src/modules/media/drive';
import { buildMediaVersionToken, mediaDriveIdCache } from '../src/modules/public';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    certificate: {
      findFirst: vi.fn(),
    },
    achievement: {
      findFirst: vi.fn(),
    },
    resume: {
      findFirst: vi.fn(),
    },
    studentProfile: {
      findFirst: vi.fn(),
    },
    introVideo: {
      findFirst: vi.fn(),
    },
    submission: {
      findFirst: vi.fn(),
    },
  },
}));

vi.mock('../src/modules/media/drive', () => ({
  driveService: {
    streamDriveFile: vi.fn(),
    // Videos are served by redirect when Drive can serve them anonymously.
    // Defaulting this off keeps the existing assertions exercising the
    // streaming proxy, which is what this suite is about.
    canRedirectToDrive: vi.fn(() => false),
    getDirectLink: vi.fn(() => null),
    isPubliclyReadable: vi.fn(async () => false),
  },
}));

describe('Public Media Streaming Proxy & Drive Masking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mediaDriveIdCache.clear();
  });

  function mockDriveStream(mimeType = 'application/pdf', content = 'mock content') {
    const stream = new Readable({
      read() {
        this.push(Buffer.from(content));
        this.push(null);
      },
    });
    (driveService.streamDriveFile as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      stream,
      mimeType,
      size: content.length,
      contentRange: undefined,
    });
  }

  it('resolves certificate by internal DB cuid and streams drive file with opaque ETag and cache headers', async () => {
    (prisma.certificate.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'cert_cuid_123',
      fileDriveId: 'raw_drive_cert_xyz',
      title: 'AWS Certified',
      status: 'APPROVED',
      isPublic: true,
    });
    mockDriveStream('application/pdf', 'mock certificate content');

    const res = await request(app).get('/api/public/media/certificate/cert_cuid_123');

    expect(res.status).toBe(200);
    expect(prisma.certificate.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'cert_cuid_123',
        status: 'APPROVED',
        isPublic: true,
        student: { status: { in: ['ACTIVE', 'GRADUATED'] } },
      },
    });
    expect(driveService.streamDriveFile).toHaveBeenCalledWith('raw_drive_cert_xyz', undefined, undefined);
    expect(res.headers['cache-control']).toBe('private, max-age=3600');
    expect(res.headers['etag']).toBe(`"${buildMediaVersionToken('raw_drive_cert_xyz')}"`);
    expect(res.headers['etag']).not.toContain('raw_drive_cert_xyz');
    expect(res.headers['content-type']).toContain('application/pdf');
  });

  it('resolves achievement by internal DB cuid and streams proof file', async () => {
    (prisma.achievement.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'ach_cuid_456',
      proofDriveId: 'raw_drive_ach_proof_abc',
      title: 'Hackathon Winner',
      status: 'APPROVED',
      isPublic: true,
    });
    mockDriveStream('image/png', 'fake image bytes');

    const res = await request(app).get('/api/public/media/achievement/ach_cuid_456');

    expect(res.status).toBe(200);
    expect(prisma.achievement.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'ach_cuid_456',
        status: 'APPROVED',
        isPublic: true,
        student: { status: { in: ['ACTIVE', 'GRADUATED'] } },
      },
    });
    expect(driveService.streamDriveFile).toHaveBeenCalledWith('raw_drive_ach_proof_abc', undefined, undefined);
    expect(res.headers['cache-control']).toBe('private, max-age=3600');
    expect(res.headers['etag']).toBe(`"${buildMediaVersionToken('raw_drive_ach_proof_abc')}"`);
  });

  it('resolves resume by internal DB cuid and streams resume PDF', async () => {
    (prisma.resume.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'resume_cuid_789',
      driveFileId: 'raw_drive_resume_def',
      filename: 'resume.pdf',
      status: 'APPROVED',
    });
    mockDriveStream('application/pdf', '%PDF-1.4 mock resume');

    const res = await request(app).get('/api/public/media/resume/resume_cuid_789');

    expect(res.status).toBe(200);
    expect(prisma.resume.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'resume_cuid_789',
        status: 'APPROVED',
        isPublic: true,
        student: { status: { in: ['ACTIVE', 'GRADUATED'] } },
      },
    });
    expect(driveService.streamDriveFile).toHaveBeenCalledWith('raw_drive_resume_def', undefined, undefined);
    expect(res.headers['cache-control']).toBe('private, max-age=3600');
    expect(res.headers['etag']).toBe(`"${buildMediaVersionToken('raw_drive_resume_def')}"`);
  });

  it('resolves profile photo by profileId or studentId', async () => {
    (prisma.studentProfile.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'prof_cuid_999',
      studentId: 'student_123',
      photoDriveId: 'raw_drive_photo_ghi',
      isPublic: true,
    });
    mockDriveStream('image/jpeg', 'fake avatar bytes');

    const res = await request(app).get('/api/public/media/photo/student_123');

    expect(res.status).toBe(200);
    expect(prisma.studentProfile.findFirst).toHaveBeenCalledWith({
      where: {
        isPublic: true,
        student: { status: { in: ['ACTIVE', 'GRADUATED'] } },
        OR: [{ id: 'student_123' }, { studentId: 'student_123' }],
      },
    });
    expect(driveService.streamDriveFile).toHaveBeenCalledWith('raw_drive_photo_ghi', undefined, undefined);
    expect(res.headers['cache-control']).toBe('private, max-age=3600');
    expect(res.headers['etag']).toBe(`"${buildMediaVersionToken('raw_drive_photo_ghi')}"`);
  });

  it('resolves video by videoId or studentId', async () => {
    (prisma.introVideo.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'video_cuid_555',
      studentId: 'student_123',
      driveFileId: 'raw_drive_video_jkl',
      status: 'APPROVED',
      isPublic: true,
    });
    mockDriveStream('video/mp4', 'fake mp4 bytes');

    const res = await request(app).get('/api/public/media/video/video_cuid_555');

    expect(res.status).toBe(200);
    expect(driveService.streamDriveFile).toHaveBeenCalledWith('raw_drive_video_jkl', undefined, undefined);
    expect(res.headers['cache-control']).toBe('private, max-age=3600');
    expect(res.headers['etag']).toBe(`"${buildMediaVersionToken('raw_drive_video_jkl')}"`);
  });

  it('returns 404 when record is not found in database (no raw driveFileId fallback)', async () => {
    (prisma.certificate.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const res = await request(app).get('/api/public/media/certificate/raw_drive_direct_id');

    expect(res.status).toBe(404);
    expect(driveService.streamDriveFile).not.toHaveBeenCalled();
  });

  it('responds with 304 when client sends matching If-None-Match opaque ETag header', async () => {
    (prisma.resume.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'resume_123',
      driveFileId: 'raw_drive_resume_def',
      status: 'APPROVED',
    });

    const expectedEtag = `"${buildMediaVersionToken('raw_drive_resume_def')}"`;
    const res = await request(app)
      .get('/api/public/media/resume/resume_123')
      .set('If-None-Match', expectedEtag);

    expect(res.status).toBe(304);
    expect(driveService.streamDriveFile).not.toHaveBeenCalled();
  });
});
