import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    event: {
      findFirst: vi.fn(),
    },
    student: {
      findUnique: vi.fn(),
    },
    eventRegistration: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
    },
    registrationAnswer: {
      upsert: vi.fn(),
    },
    team: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock('../src/modules/admin', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/modules/admin')>();
  return {
    ...actual,
    ActivityService: {
      logNonBlocking: vi.fn(),
      log: vi.fn().mockResolvedValue(undefined),
    },
  };
});

const studentId = 'stud_123';
const token = jwt.sign(
  { studentId, rollNo: '23K61A1201', name: 'Test Student', email: 'test@sasi.ac.in' },
  env.STUDENT_JWT_SECRET,
);
const auth = { Cookie: `pc_student_session=${token}` };

const asMock = (fn: unknown) => fn as unknown as ReturnType<typeof vi.fn>;

describe('Event Registration & Team Attachment API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    asMock(prisma.student.findUnique).mockResolvedValue({
      id: studentId,
      name: 'Test Student',
      rollNo: '23K61A1201',
      email: 'test@sasi.ac.in',
      year: 3,
      status: 'ACTIVE',
      profile: { biography: 'Bio', photoDriveId: 'p1', githubUrl: null, linkedinUrl: null, skills: [] },
      introVideos: [],
      resumes: [],
    });
    asMock(prisma.$transaction).mockImplementation(async (cb: any) =>
      typeof cb === 'function' ? cb(prisma) : Promise.all(cb),
    );
  });

  it('registers a student solo for an OPEN event', async () => {
    asMock(prisma.event.findFirst).mockResolvedValue({
      id: 'hack-2026',
      name: 'Hackathon 2026',
      status: 'OPEN',
      eligibilityYears: [],
      minCompletion: 0,
      teamEnabled: true,
      teamMin: 2,
      teamMax: 4,
      registrationStart: null,
      registrationEnd: null,
      formFields: [],
    });
    asMock(prisma.eventRegistration.findUnique).mockResolvedValue(null);
    asMock(prisma.eventRegistration.upsert).mockResolvedValue({
      id: 'reg_1',
      eventId: 'hack-2026',
      studentId,
      status: 'PENDING',
      teamId: null,
      team: null,
      event: { id: 'hack-2026', name: 'Hackathon 2026' },
    });

    const res = await request(app)
      .post('/api/student/events/hack-2026/register')
      .set(auth)
      .send({ answers: {} });

    expect(res.status).toBe(201);
    expect(res.body.id).toBe('reg_1');
    expect(res.body.teamId).toBeNull();
  });

  it('registers a student using an existing standalone team (eventId = null)', async () => {
    asMock(prisma.event.findFirst).mockResolvedValue({
      id: 'hack-2026',
      name: 'Hackathon 2026',
      status: 'OPEN',
      eligibilityYears: [3],
      minCompletion: 0,
      teamEnabled: true,
      teamMin: 2,
      teamMax: 6,
      registrationStart: null,
      registrationEnd: null,
      formFields: [],
    });
    asMock(prisma.eventRegistration.findUnique).mockResolvedValue(null);
    asMock(prisma.team.findUnique).mockResolvedValue({
      id: 'team_standalone',
      name: 'Project Pioneers',
      eventId: null,
      leaderId: studentId,
      status: 'ACTIVE',
      members: [{ studentId }, { studentId: 'stud_456' }],
    });
    asMock(prisma.eventRegistration.upsert).mockResolvedValue({
      id: 'reg_2',
      eventId: 'hack-2026',
      studentId,
      status: 'PENDING',
      teamId: 'team_standalone',
      team: { id: 'team_standalone', name: 'Project Pioneers', status: 'ACTIVE' },
      event: { id: 'hack-2026', name: 'Hackathon 2026' },
    });

    const res = await request(app)
      .post('/api/student/events/hack-2026/register')
      .set(auth)
      .send({ answers: {}, teamId: 'team_standalone' });

    expect(res.status).toBe(201);
    expect(res.body.teamId).toBe('team_standalone');
    expect(res.body.team.name).toBe('Project Pioneers');
  });

  it('attaches a standalone team to an existing registration via PATCH /api/student/registrations/:id/team', async () => {
    asMock(prisma.eventRegistration.findUnique).mockResolvedValue({
      id: 'reg_1',
      eventId: 'hack-2026',
      studentId,
      status: 'PENDING',
      teamId: null,
      event: { id: 'hack-2026', name: 'Hackathon 2026', teamEnabled: true, teamMax: 6 },
    });
    asMock(prisma.team.findUnique).mockResolvedValue({
      id: 'team_standalone',
      name: 'Project Pioneers',
      eventId: null,
      leaderId: studentId,
      status: 'ACTIVE',
      members: [{ studentId }, { studentId: 'stud_456' }],
    });
    asMock(prisma.eventRegistration.update).mockResolvedValue({
      id: 'reg_1',
      eventId: 'hack-2026',
      studentId,
      status: 'PENDING',
      teamId: 'team_standalone',
      event: { id: 'hack-2026', name: 'Hackathon 2026' },
      team: { id: 'team_standalone', name: 'Project Pioneers', status: 'ACTIVE', eventId: null },
    });

    const res = await request(app)
      .patch('/api/student/registrations/reg_1/team')
      .set(auth)
      .send({ teamId: 'team_standalone' });

    expect(res.status).toBe(200);
    expect(res.body.teamId).toBe('team_standalone');
  });
});
