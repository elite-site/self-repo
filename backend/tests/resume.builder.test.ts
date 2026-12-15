import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    student: { findUnique: vi.fn() },
    resumeDraft: {
      upsert: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    resumeJob: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
    emailLog: { create: vi.fn() },
  },
}));

vi.mock('../src/modules/media/drive', () => ({
  driveService: {
    uploadFile: vi.fn(),
    streamDriveFile: vi.fn(),
    deleteFileById: vi.fn(),
  },
}));

const studentPayload = {
  studentId: 'stud_resume_1',
  rollNo: '23K61A1201',
  name: 'Resume Tester',
  email: 'tester@sasi.ac.in',
};
const token = jwt.sign(studentPayload, env.STUDENT_JWT_SECRET);

const validPayload = {
  personal: {
    fullName: 'Resume Tester',
    rollNumber: '23K61A1201',
    collegeEmail: 'tester@sasi.ac.in',
    phone: '9398459542',
    city: 'Hyderabad',
    linkedin: 'https://linkedin.com/in/tester',
    github: 'https://github.com/tester',
    portfolioUrl: 'https://tester.example.com',
  },
  summary: { careerObjective: 'Seeking a software engineering internship.' },
  education: {
    degree: 'B.Tech',
    specialization: 'Information Technology',
    college: 'Sasi Institute',
    startYear: '2024',
    endYear: '2028',
    cgpas: [{ value: '8.01', max: '10' }],
    currentSemester: '5',
  },
  skills: {
    languages: ['C++', 'Python'],
    web: ['React', 'Node.js'],
    databases: ['MySQL'],
    tools: ['Git'],
    ai: [],
    other: [],
  },
  projects: [
    {
      title: 'Capstone Project',
      techStack: ['React', 'Node.js'],
      bullets: ['Built a full-stack platform.'],
      link: 'https://github.com/tester/capstone',
      startDate: '2025-01',
      endDate: '2025-06',
    },
  ],
  experience: [],
  achievements: [],
  template: 'ats-1',
};

describe('Resume Builder API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (prisma.student.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(studentPayload);
  });

  it('saves a draft step and returns it', async () => {
    (prisma.resumeDraft.upsert as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'draft_1',
      studentId: 'stud_resume_1',
      step: 1,
      data: validPayload.personal,
      updatedAt: new Date(),
    });

    const res = await request(app)
      .post('/api/student/resume/draft')
      .set('Cookie', `pc_student_session=${token}`)
      .send({ step: 1, data: validPayload.personal });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(prisma.resumeDraft.upsert).toHaveBeenCalledTimes(1);
    const call = prisma.resumeDraft.upsert.mock.calls[0][0];
    expect(call.create).toEqual(
      expect.objectContaining({
        studentId: 'stud_resume_1',
        step: 1,
        data: validPayload.personal,
      }),
    );
    expect(call.update.data).toEqual(validPayload.personal);
  });

  it('rejects a draft with an invalid step', async () => {
    const res = await request(app)
      .post('/api/student/resume/draft')
      .set('Cookie', `pc_student_session=${token}`)
      .send({ step: 9, data: {} });

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('RESUME_DRAFT_INVALID_STEP');
  });

  it('creates a job and returns 202', async () => {
    (prisma.resumeJob.count as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(0);
    (prisma.resumeJob.create as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'job_1',
      studentId: 'stud_resume_1',
      status: 'QUEUED',
      template: 'ats-1',
    });

    const res = await request(app)
      .post('/api/student/resume/jobs')
      .set('Cookie', `pc_student_session=${token}`)
      .send(validPayload);

    expect(res.status).toBe(202);
    expect(res.body.ok).toBe(true);
    expect(res.body.jobId).toBe('job_1');
    expect(prisma.resumeJob.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        studentId: 'stud_resume_1',
        template: 'ats-1',
        status: 'QUEUED',
        data: expect.anything(),
      }),
    });
  });

  it('rejects an incomplete resume with field-level errors', async () => {
    const res = await request(app)
      .post('/api/student/resume/jobs')
      .set('Cookie', `pc_student_session=${token}`)
      .send({ ...validPayload, projects: [] });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.details)).toBe(true);
    expect(res.body.details.length).toBeGreaterThan(0);
  });

  it('enforces the daily generation rate limit', async () => {
    (prisma.resumeJob.count as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(5);
    const res = await request(app)
      .post('/api/student/resume/jobs')
      .set('Cookie', `pc_student_session=${token}`)
      .send(validPayload);

    expect(res.status).toBe(429);
    expect(res.body.error).toBe('RESUME_RATE_LIMITED');
  });

  it('returns job status and download url when done', async () => {
    (prisma.resumeJob.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'job_1',
      studentId: 'stud_resume_1',
      status: 'DONE',
      template: 'ats-1',
      filePath: 'job_1.pdf',
      errorSummary: null,
      attempt: 1,
      maxAttempts: 3,
      retryAt: null,
      emailedAt: null,
      data: validPayload,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    (prisma.resumeJob.count as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(0);

    const res = await request(app)
      .get('/api/student/resume/jobs/job_1')
      .set('Cookie', `pc_student_session=${token}`);

    expect(res.status).toBe(200);
    expect(res.body.job.status).toBe('DONE');
    expect(res.body.job.downloadUrl).toBe('/api/student/resume/jobs/job_1/download');
  });

  it('returns 404 for a job the student does not own', async () => {
    (prisma.resumeJob.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const res = await request(app)
      .get('/api/student/resume/jobs/other_job')
      .set('Cookie', `pc_student_session=${token}`);

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('RESUME_JOB_NOT_FOUND');
  });
});
