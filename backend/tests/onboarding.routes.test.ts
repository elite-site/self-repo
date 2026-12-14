import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    $transaction: vi.fn(),
    student: { findUnique: vi.fn(), update: vi.fn() },
    studentProfile: { upsert: vi.fn() },
    studentSkill: { deleteMany: vi.fn(), createMany: vi.fn() },
    skill: { findMany: vi.fn() },
    skillSourceMap: { findMany: vi.fn() },
    course: { findMany: vi.fn() },
    enrollment: { findMany: vi.fn() },
    githubRepo: { findMany: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
    resume: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    activityLog: { create: vi.fn() },
  },
}));

vi.mock('../src/modules/media', () => ({
  driveService: {
    uploadFile: vi.fn().mockResolvedValue('secret_drive_resume_999'),
    generateThumbnail: vi.fn().mockResolvedValue(null),
    deleteFileById: vi.fn().mockResolvedValue(undefined),
    deleteFilesByPrefix: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('pdf-parse', () => ({
  default: vi.fn().mockResolvedValue({
    text: 'SUMMARY\nSynthetic student building React and TypeScript systems. github.com/synth-user',
  }),
}));

import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';

const mock = (fn: unknown) => fn as unknown as ReturnType<typeof vi.fn>;

const STUDENT = {
  studentId: 'stud_route_1',
  rollNo: '24XX1A1288',
  name: 'Synthetic Route User',
  email: 'route@sasi.ac.in',
};

const RATE_LIMIT_STUDENT = {
  studentId: 'stud_rate_limit_1',
  rollNo: '24XX1A1289',
  name: 'Rate Limit User',
  email: 'rate@sasi.ac.in',
};

const TOKEN = jwt.sign(STUDENT, env.STUDENT_JWT_SECRET);
const RATE_TOKEN = jwt.sign(RATE_LIMIT_STUDENT, env.STUDENT_JWT_SECRET);

function stubFullStudentRecord(overrides: Record<string, unknown> = {}) {
  mock(prisma.student.findUnique).mockResolvedValue({
    id: STUDENT.studentId,
    rollNo: STUDENT.rollNo,
    name: STUDENT.name,
    year: 3,
    branch: 'IT',
    onboardingStatus: 'PENDING',
    onboardingStep: 1,
    onboardingCompletedAt: null,
    onboardingDismissedAt: null,
    focusIntent: 'PLACEMENT',
    createdAt: new Date('2026-10-01T00:00:00Z'),
    profile: {
      id: 'prof_route_1',
      biography: 'Builder',
      photoDriveId: 'secret_photo_drive_123',
      photoUrl: null,
      photoOffsetX: 0,
      photoOffsetY: 0,
      photoZoom: 1,
      githubUrl: 'https://github.com/synth-user',
      linkedinUrl: '',
      codechefUrl: '',
      leetcodeUrl: '',
      hackerrankUrl: '',
      codeforcesUrl: '',
      portfolioUrl: '',
      isPublic: true,
      skills: [{ skill: { id: 'sk_1', name: 'React', category: 'Frontend' } }],
    },
    githubAccount: { id: 'gh_1', login: 'synth-user', syncStatus: 'IDLE' },
    githubRepos: [],
    githubSkills: [],
    codechefAccount: null,
    resumes: [{ id: 'res_route_1', status: 'PENDING', driveFileId: 'secret_resume_drive_123' }],
    introVideos: [],
    ...overrides,
  });
}

describe('Onboarding API routes (/api/student/onboarding*)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mock(prisma.skill.findMany).mockResolvedValue([
      { id: 'sk_1', name: 'React', category: 'Frontend' },
      { id: 'sk_2', name: 'TypeScript', category: 'Languages' },
    ]);
    mock(prisma.skillSourceMap.findMany).mockResolvedValue([]);
    mock(prisma.course.findMany).mockResolvedValue([]);
    mock(prisma.enrollment.findMany).mockResolvedValue([]);
    mock(prisma.activityLog.create).mockResolvedValue({});
  });

  it('returns 401 when unauthenticated on every onboarding endpoint', async () => {
    const endpoints: Array<{ method: 'get' | 'post' | 'patch'; path: string }> = [
      { method: 'get', path: '/api/student/onboarding' },
      { method: 'patch', path: '/api/student/onboarding/progress' },
      { method: 'post', path: '/api/student/onboarding/apply-draft' },
      { method: 'post', path: '/api/student/onboarding/complete' },
      { method: 'post', path: '/api/student/onboarding/dismiss' },
      { method: 'post', path: '/api/student/onboarding/resume-extract' },
    ];

    for (const ep of endpoints) {
      const res = await (request(app) as any)[ep.method](ep.path);
      expect(res.status).toBe(401);
      expect(res.body.requestId).toBeTruthy();
    }
  });

  it('GET /api/student/onboarding returns hydrated DTO with zero driveFileId leakage (SEC-4)', async () => {
    stubFullStudentRecord();

    const res = await request(app)
      .get('/api/student/onboarding')
      .set('Cookie', `pc_student_session=${TOKEN}`);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.body.student.photoUrl).toBe('/api/public/media/photo/prof_route_1');
    expect(res.body.assets.resumeViewUrl).toBe('/api/public/media/resume/res_route_1');
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('secret_photo_drive_123');
    expect(serialized).not.toContain('secret_resume_drive_123');
    expect(serialized).not.toContain('driveFileId');
    expect(serialized).not.toContain('drive.google.com');
  });

  it('PATCH /api/student/onboarding/progress validates step & focusIntent with requestId envelope', async () => {
    const badStep = await request(app)
      .patch('/api/student/onboarding/progress')
      .set('Cookie', `pc_student_session=${TOKEN}`)
      .send({ step: 9 });
    expect(badStep.status).toBe(400);
    expect(badStep.body.error).toBe('ONBOARDING_INVALID_STEP');
    expect(badStep.body.requestId).toBeTruthy();

    const badIntent = await request(app)
      .patch('/api/student/onboarding/progress')
      .set('Cookie', `pc_student_session=${TOKEN}`)
      .send({ step: 1, focusIntent: 'INVALID_MODE' });
    expect(badIntent.status).toBe(400);
    expect(badIntent.body.error).toBe('ONBOARDING_INVALID_INTENT');
    expect(badIntent.body.requestId).toBeTruthy();

    mock(prisma.student.findUnique).mockResolvedValue({ id: STUDENT.studentId });
    mock(prisma.student.update).mockResolvedValue({
      id: STUDENT.studentId,
      onboardingStatus: 'PENDING',
      onboardingStep: 2,
      onboardingCompletedAt: null,
      onboardingDismissedAt: null,
      focusIntent: 'HACKATHONS',
    });

    const ok = await request(app)
      .patch('/api/student/onboarding/progress')
      .set('Cookie', `pc_student_session=${TOKEN}`)
      .send({ step: 2, focusIntent: 'HACKATHONS' });
    expect(ok.status).toBe(200);
    expect(ok.body.onboarding.currentStep).toBe(2);
    expect(ok.body.onboarding.focusIntent).toBe('HACKATHONS');
  });

  it('POST /api/student/onboarding/apply-draft returns 400 with field details for invalid payload', async () => {
    const res = await request(app)
      .post('/api/student/onboarding/apply-draft')
      .set('Cookie', `pc_student_session=${TOKEN}`)
      .send({
        biography: 'a'.repeat(301),
        linkedinUrl: 'javascript:alert(1)',
        featuredRepoIds: ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'],
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_ERROR');
    expect(res.body.requestId).toBeTruthy();
    expect(Array.isArray(res.body.details)).toBe(true);
    expect(res.body.details.map((d: any) => d.field)).toEqual(
      expect.arrayContaining(['biography', 'linkedinUrl', 'featuredRepoIds'])
    );
  });

  it('POST /api/student/onboarding/resume-extract rejects non-PDF magic bytes and accepts valid PDF', async () => {
    const pngBytes = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(64)]);
    const badRes = await request(app)
      .post('/api/student/onboarding/resume-extract')
      .set('Cookie', `pc_student_session=${TOKEN}`)
      .attach('resume', pngBytes, { filename: 'spoof.pdf', contentType: 'application/pdf' });

    expect(badRes.status).toBe(400);
    expect(badRes.body.error).toBe('RESUME_EXTRACTION_UNSUPPORTED');
    expect(badRes.body.requestId).toBeTruthy();

    stubFullStudentRecord();
    mock(prisma.resume.findFirst).mockResolvedValue(null);
    mock(prisma.resume.create).mockResolvedValue({
      id: 'res_created_1',
      studentId: STUDENT.studentId,
      driveFileId: 'secret_drive_resume_999',
      filename: 'resume.pdf',
      sizeMb: 0.01,
      status: 'PENDING',
      isPublic: false,
    });

    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
    const okRes = await request(app)
      .post('/api/student/onboarding/resume-extract')
      .set('Cookie', `pc_student_session=${TOKEN}`)
      .attach('resume', validPdf, { filename: 'resume.pdf', contentType: 'application/pdf' });

    expect(okRes.status).toBe(201);
    expect(okRes.body.resume.id).toBe('res_created_1');
    expect(okRes.body.resume.viewUrl).toBe('/api/public/media/resume/res_created_1');
    expect(okRes.body.extraction.status).toBe('EXTRACTED');
    expect(okRes.body.extraction.matchedSkills.map((s: any) => s.name)).toContain('React');
    expect(okRes.body.extraction.detectedLinks.githubUrl).toBe('https://github.com/synth-user');
    expect(okRes.body.extraction.draftBio).not.toContain('synth-user');
    const serialized = JSON.stringify(okRes.body);
    expect(serialized).not.toContain('secret_drive_resume_999');
    expect(serialized).not.toContain('driveFileId');
  });

  it('POST /api/student/onboarding/resume-extract enforces 10 req/min rate limit (429)', async () => {
    const pngBytes = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(32)]);
    for (let i = 0; i < 10; i += 1) {
      const r = await request(app)
        .post('/api/student/onboarding/resume-extract')
        .set('Cookie', `pc_student_session=${RATE_TOKEN}`)
        .attach('resume', pngBytes, { filename: 'test.pdf', contentType: 'application/pdf' });
      expect(r.status).toBe(400);
    }

    const limited = await request(app)
      .post('/api/student/onboarding/resume-extract')
      .set('Cookie', `pc_student_session=${RATE_TOKEN}`)
      .attach('resume', pngBytes, { filename: 'test.pdf', contentType: 'application/pdf' });
    expect(limited.status).toBe(429);
  });
});
