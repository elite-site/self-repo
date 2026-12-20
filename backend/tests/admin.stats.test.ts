import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    // Scalar counts and the over-time series each execute as a single grouped query.
    $queryRaw: vi.fn(),
    submission: {
      count: vi.fn(),
      groupBy: vi.fn(),
    },
  },
}));

const adminToken = jwt.sign(
  { userId: 'admin-1', username: 'admin', role: 'SUPER_ADMIN' },
  env.JWT_SECRET,
  { expiresIn: '1h' }
);

describe('Admin Stats API (GET /admin/api/stats)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/admin/api/stats');
    expect(res.status).toBe(401);
  });

  it('returns properly formatted stats payload including bySection, portal, and byRating', async () => {
    (prisma.submission.groupBy as unknown as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce([
        { branch: 'IT', section: 'A', year: 3, _count: { _all: 6 } },
        { branch: 'IT', section: 'B', year: 3, _count: { _all: 4 } },
      ]) // videoGroups
      .mockResolvedValueOnce([
        { rating: 'GOOD', _count: { _all: 3 } },
        { rating: 'AVERAGE', _count: { _all: 2 } },
      ]); // ratingGroups

    (prisma.$queryRaw as unknown as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce([
        {
          totalVideos: 10,
          totalRated: 5,
          totalStudents: 100,
          totalProfiles: 80,
          totalProjects: 45,
          totalAchievements: 20,
          totalCertificates: 15,
          totalResumes: 30,
          totalEvents: 5,
          totalRegistrations: 150,
          totalCampaigns: 2,
          totalVotes: 75,
          pendingProjects: 2,
          pendingAchievements: 1,
          pendingCertificates: 0,
          pendingResumes: 3,
        },
      ]) // scalarCounts
      .mockResolvedValueOnce([
        { date: '2026-10-01', count: 2 },
      ]); // overTimeRows

    const res = await request(app)
      .get('/admin/api/stats?eventId=test-event')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('totalVideos', 10);
    expect(res.body).toHaveProperty('totalRated', 5);

    // Verify bySection is an array with expected structure
    expect(Array.isArray(res.body.bySection)).toBe(true);
    expect(res.body.bySection).toHaveLength(2);
    expect(res.body.bySection[0]).toEqual({
      label: '3rd Year · IT-A',
      year: 3,
      branch: 'IT',
      section: 'A',
      submitted: 6,
    });

    // Verify byYear and byRating maps
    expect(res.body.byYear).toEqual({ 'Year 3': 10 });
    expect(res.body.byRating).toEqual({ GOOD: 3, AVERAGE: 2 });

    // Verify overTime array
    expect(Array.isArray(res.body.overTime)).toBe(true);
    expect(res.body.overTime[0]).toEqual({ date: '2026-10-01', count: 2 });

    // Verify portal summary
    expect(res.body.portal).toEqual({
      totalStudents: 100,
      totalProfiles: 80,
      totalProjects: 45,
      totalAchievements: 20,
      totalCertificates: 15,
      totalResumes: 30,
      totalEvents: 5,
      totalRegistrations: 150,
      totalCampaigns: 2,
      totalVotes: 75,
      pendingModeration: 6, // 2 + 1 + 0 + 3
    });
  });
});
