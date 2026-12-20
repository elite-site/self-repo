import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';
import { INTERNAL_EVENT_ID } from '../src/config/constants';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    event: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    team: {
      create: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    teamMember: {
      create: vi.fn(),
      findFirst: vi.fn(),
      delete: vi.fn(),
    },
    teamInvitation: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    student: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock('../src/modules/admin', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/modules/admin')>();
  return {
    ...actual,
    ActivityService: {
      log: vi.fn().mockResolvedValue(undefined),
    },
  };
});

const studentPayload = {
  studentId: 'stud_123',
  rollNo: '23K61A1201',
  name: 'Test Student',
  email: 'test@sasi.ac.in',
};

const token = jwt.sign(studentPayload, env.STUDENT_JWT_SECRET);

describe('Team Creation API (POST /api/student/teams)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (prisma.student.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: studentPayload.studentId,
      status: 'ACTIVE',
    });
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app)
      .post('/api/student/teams')
      .send({ name: 'Alpha Squad', eventId: 'event-1' });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('UNAUTHORIZED');
    expect(prisma.team.create).not.toHaveBeenCalled();
  });

  it('rejects creation when team name is missing or blank', async () => {
    const res = await request(app)
      .post('/api/student/teams')
      .set('Cookie', `pc_student_session=${token}`)
      .send({ name: '   ', eventId: 'event-1' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_ERROR');
    expect(res.body.message).toBe('Team name is required');
    expect(prisma.team.create).not.toHaveBeenCalled();
  });

  it('successfully creates a team when a valid eventId is provided', async () => {
    const mockEvent = {
      id: 'event-1',
      name: 'Hackathon 2026',
      status: 'OPEN',
    };
    const mockCreatedTeam = {
      id: 'team-1',
      name: 'Alpha Squad',
      eventId: 'event-1',
      leaderId: 'stud_123',
      status: 'FORMING',
      event: mockEvent,
      members: [
        {
          id: 'member-1',
          teamId: 'team-1',
          studentId: 'stud_123',
          student: studentPayload,
        },
      ],
    };

    (prisma.event.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockEvent);
    (prisma.team.findFirst as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    (prisma.team.create as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockCreatedTeam);

    const res = await request(app)
      .post('/api/student/teams')
      .set('Cookie', `pc_student_session=${token}`)
      .send({ name: 'Alpha Squad', eventId: 'event-1' });

    expect(res.status).toBe(201);
    expect(res.body.id).toBe('team-1');
    expect(res.body.name).toBe('Alpha Squad');
    expect(res.body.eventId).toBe('event-1');
    expect(prisma.event.findUnique).toHaveBeenCalledWith({
      where: { id: 'event-1' },
    });
    expect(prisma.team.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Alpha Squad',
          eventId: 'event-1',
          leaderId: 'stud_123',
        }),
      })
    );
  });

  it('creates a standalone team (eventId = null, min 2, max 6) when eventId is omitted', async () => {
    const mockCreatedTeam = {
      id: 'team-standalone-1',
      name: 'Beta Builders',
      description: 'Building an AI campus assistant',
      eventId: null,
      leaderId: 'stud_123',
      status: 'FORMING',
      minMembers: 2,
      maxMembers: 6,
      event: null,
      members: [
        {
          id: 'member-1',
          teamId: 'team-standalone-1',
          studentId: 'stud_123',
          student: studentPayload,
        },
      ],
      projects: [],
    };

    (prisma.team.create as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockCreatedTeam);

    const res = await request(app)
      .post('/api/student/teams')
      .set('Cookie', `pc_student_session=${token}`)
      .send({ name: 'Beta Builders', description: 'Building an AI campus assistant' });

    expect(res.status).toBe(201);
    expect(res.body.id).toBe('team-standalone-1');
    expect(res.body.eventId).toBeNull();
    expect(res.body.isStandalone).toBe(true);
    expect(res.body.minMembers).toBe(2);
    expect(res.body.maxMembers).toBe(6);
    expect(prisma.event.findFirst).not.toHaveBeenCalled();
    expect(prisma.team.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Beta Builders',
          eventId: null,
          leaderId: 'stud_123',
          minMembers: 2,
          maxMembers: 6,
        }),
      })
    );
  });

  it('rejects standalone team bounds outside 2..6', async () => {
    const res = await request(app)
      .post('/api/student/teams')
      .set('Cookie', `pc_student_session=${token}`)
      .send({ name: 'Huge Squad', maxMembers: 8 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_ERROR');
    expect(prisma.team.create).not.toHaveBeenCalled();
  });

  it('rejects explicit eventId when team formation is disabled on that event', async () => {
    (prisma.event.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'solo-event',
      name: 'Solo Seminar',
      status: 'OPEN',
      teamEnabled: false,
    });

    const res = await request(app)
      .post('/api/student/teams')
      .set('Cookie', `pc_student_session=${token}`)
      .send({ name: 'Not Allowed', eventId: 'solo-event' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('TEAM_NOT_ENABLED');
    expect(prisma.team.create).not.toHaveBeenCalled();
  });

  it('returns 404 when an explicit eventId is provided but not found', async () => {
    (prisma.event.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const res = await request(app)
      .post('/api/student/teams')
      .set('Cookie', `pc_student_session=${token}`)
      .send({ name: 'Nonexistent Team', eventId: 'nonexistent-event-id' });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('NOT_FOUND');
    expect(res.body.message).toBe('Event not found');
    expect(prisma.team.create).not.toHaveBeenCalled();
  });

  it('rejects team creation if student is not ACTIVE (e.g. GRADUATED)', async () => {
    (prisma.student.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: studentPayload.studentId,
      status: 'GRADUATED',
    });

    const res = await request(app)
      .post('/api/student/teams')
      .set('Cookie', `pc_student_session=${token}`)
      .send({ name: 'Grad Squad', eventId: 'event-1' });

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('NOT_ACTIVE');
    expect(prisma.team.create).not.toHaveBeenCalled();
  });
});
