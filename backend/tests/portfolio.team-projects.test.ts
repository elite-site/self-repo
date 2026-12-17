import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    project: {
      count: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    team: {
      findUnique: vi.fn(),
    },
  },
}));

const leaderId = 'stud_leader';
const memberId = 'stud_member';
const outsiderId = 'stud_outsider';

const leaderToken = jwt.sign({ studentId: leaderId, rollNo: '23K61A0001', name: 'Lead' }, env.STUDENT_JWT_SECRET);
const memberToken = jwt.sign({ studentId: memberId, rollNo: '23K61A0002', name: 'Member' }, env.STUDENT_JWT_SECRET);
const outsiderToken = jwt.sign({ studentId: outsiderId, rollNo: '23K61A0003', name: 'Outsider' }, env.STUDENT_JWT_SECRET);

const asMock = (fn: unknown) => fn as unknown as ReturnType<typeof vi.fn>;

describe('Portfolio Team-Linked Projects API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows a team member to create a project linked to their team', async () => {
    asMock(prisma.project.count).mockResolvedValue(0);
    asMock(prisma.project.findFirst).mockResolvedValue(null);
    asMock(prisma.team.findUnique).mockResolvedValue({
      id: 'team_1',
      name: 'AlgoRhythms',
      leaderId,
      status: 'ACTIVE',
      members: [{ id: 'tm_2' }],
    });
    asMock(prisma.project.create).mockResolvedValue({
      id: 'proj_1',
      studentId: memberId,
      teamId: 'team_1',
      title: 'Campus Pulse',
      description: 'Real-time campus dashboard',
      technologies: ['React', 'Postgres'],
      githubUrl: 'https://github.com/org/campus-pulse',
      driveVideoUrl: null,
      status: 'PENDING',
      isPublic: false,
      team: { id: 'team_1', name: 'AlgoRhythms', leaderId, members: [] },
    });

    const res = await request(app)
      .post('/api/student/portfolio/projects')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        title: 'Campus Pulse',
        description: 'Real-time campus dashboard',
        techStack: ['React', 'Postgres'],
        githubUrl: 'https://github.com/org/campus-pulse',
        teamId: 'team_1',
      });

    expect(res.status).toBe(201);
    expect(res.body.teamId).toBe('team_1');
    expect(res.body.isOwner).toBe(true);
    expect(res.body.canManage).toBe(true);
  });

  it('rejects linking a project to a team the student is not a member of', async () => {
    asMock(prisma.project.count).mockResolvedValue(0);
    asMock(prisma.project.findFirst).mockResolvedValue(null);
    asMock(prisma.team.findUnique).mockResolvedValue({
      id: 'team_1',
      name: 'AlgoRhythms',
      leaderId,
      status: 'ACTIVE',
      members: [],
    });

    const res = await request(app)
      .post('/api/student/portfolio/projects')
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ title: 'Unauthorized Project', teamId: 'team_1' });

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('FORBIDDEN');
    expect(prisma.project.create).not.toHaveBeenCalled();
  });

  it('allows the team leader to edit a teammate project, while blocking unrelated teammates/outsiders', async () => {
    asMock(prisma.project.findUnique).mockResolvedValue({
      id: 'proj_1',
      studentId: memberId,
      teamId: 'team_1',
      title: 'Campus Pulse',
      team: { id: 'team_1', name: 'AlgoRhythms', leaderId },
    });
    asMock(prisma.project.update).mockResolvedValue({
      id: 'proj_1',
      studentId: memberId,
      teamId: 'team_1',
      title: 'Campus Pulse v2',
      technologies: [],
      driveVideoUrl: null,
      team: { id: 'team_1', name: 'AlgoRhythms', leaderId },
    });

    // Outsider denied
    const denied = await request(app)
      .put('/api/student/portfolio/projects/proj_1')
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ title: 'Hacked' });
    expect(denied.status).toBe(403);

    // Team leader allowed
    const allowed = await request(app)
      .put('/api/student/portfolio/projects/proj_1')
      .set('Authorization', `Bearer ${leaderToken}`)
      .send({ title: 'Campus Pulse v2' });
    expect(allowed.status).toBe(200);
    expect(allowed.body.project.title).toBe('Campus Pulse v2');
  });
});
