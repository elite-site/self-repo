import { prisma } from '../../../infrastructure/prisma';
import { INTERNAL_EVENT_ID } from '../../../config/constants';

interface AdminStatsScalarRow {
  totalVideos: number;
  totalRated: number;
  totalStudents: number;
  totalProfiles: number;
  totalProjects: number;
  totalAchievements: number;
  totalCertificates: number;
  totalResumes: number;
  totalEvents: number;
  totalRegistrations: number;
  totalCampaigns: number;
  totalVotes: number;
  pendingProjects: number;
  pendingAchievements: number;
  pendingCertificates: number;
  pendingResumes: number;
}

interface AnalyticsScalarRow {
  totalStudents: number;
  totalSubmissions: number;
  totalRated: number;
  totalProfiles: number;
  totalProjects: number;
  totalAchievements: number;
  totalCertificates: number;
  totalResumes: number;
  totalEvents: number;
  totalRegistrations: number;
  totalCampaigns: number;
  totalVotes: number;
  pendingModerationVideos: number;
  pendingModerationResumes: number;
  pendingModerationAchievements: number;
  pendingModerationCerts: number;
  byRatingGood: number;
  byRatingAverage: number;
  byRatingPoor: number;
}

export async function getAdminStatsCounts(eventId: string) {
  // Collapse 16 independent COUNT(*) roundtrips into a single SQL statement so
  // one cache miss no longer queues 4x past connection_limit=5.
  const [scalarRows, videoGroups, ratingGroups, overTimeRows] = await Promise.all([
    prisma.$queryRaw<AdminStatsScalarRow[]>`
      SELECT
        (SELECT count(*)::int FROM "Submission" WHERE "eventId" = ${eventId} AND "videoDriveId" IS NOT NULL) AS "totalVideos",
        (SELECT count(*)::int FROM "Submission" WHERE "eventId" = ${eventId} AND "rating" IS NOT NULL) AS "totalRated",
        (SELECT count(*)::int FROM "Student") AS "totalStudents",
        (SELECT count(*)::int FROM "StudentProfile") AS "totalProfiles",
        (SELECT count(*)::int FROM "Project") AS "totalProjects",
        (SELECT count(*)::int FROM "Achievement") AS "totalAchievements",
        (SELECT count(*)::int FROM "Certificate") AS "totalCertificates",
        (SELECT count(*)::int FROM "Resume") AS "totalResumes",
        (SELECT count(*)::int FROM "Event" WHERE "id" <> ${INTERNAL_EVENT_ID}) AS "totalEvents",
        (SELECT count(*)::int FROM "EventRegistration") AS "totalRegistrations",
        (SELECT count(*)::int FROM "VotingCampaign") AS "totalCampaigns",
        (SELECT count(*)::int FROM "Vote") AS "totalVotes",
        (SELECT count(*)::int FROM "Project" WHERE "status" = 'PENDING') AS "pendingProjects",
        (SELECT count(*)::int FROM "Achievement" WHERE "status" = 'PENDING') AS "pendingAchievements",
        (SELECT count(*)::int FROM "Certificate" WHERE "status" = 'PENDING') AS "pendingCertificates",
        (SELECT count(*)::int FROM "Resume" WHERE "status" = 'PENDING') AS "pendingResumes"
    `,
    prisma.submission.groupBy({
      by: ['branch', 'section', 'year'],
      where: { eventId, videoDriveId: { not: null } },
      _count: { _all: true },
    }),
    prisma.submission.groupBy({
      by: ['rating'],
      where: { eventId, rating: { not: null } },
      _count: { _all: true },
    }),
    // Aggregated in the database rather than by streaming every submission row
    // into the process to bucket dates in JavaScript.
    // `to_char` keeps the UTC day bucket the JS version produced via toISOString.
    prisma.$queryRaw<Array<{ date: string; count: number }>>`
      SELECT to_char(date_trunc('day', "submittedAt"), 'YYYY-MM-DD') AS date,
             count(*)::int AS count
      FROM "Submission"
      WHERE "eventId" = ${eventId} AND "videoDriveId" IS NOT NULL
      GROUP BY 1
      ORDER BY 1 ASC
    `,
  ]);

  const counts = scalarRows[0];

  return {
    totalVideos: Number(counts?.totalVideos ?? 0),
    totalRated: Number(counts?.totalRated ?? 0),
    videoGroups,
    ratingGroups,
    overTimeRows,
    totalStudents: Number(counts?.totalStudents ?? 0),
    totalProfiles: Number(counts?.totalProfiles ?? 0),
    totalProjects: Number(counts?.totalProjects ?? 0),
    totalAchievements: Number(counts?.totalAchievements ?? 0),
    totalCertificates: Number(counts?.totalCertificates ?? 0),
    totalResumes: Number(counts?.totalResumes ?? 0),
    totalEvents: Number(counts?.totalEvents ?? 0),
    totalRegistrations: Number(counts?.totalRegistrations ?? 0),
    totalCampaigns: Number(counts?.totalCampaigns ?? 0),
    totalVotes: Number(counts?.totalVotes ?? 0),
    pendingProjects: Number(counts?.pendingProjects ?? 0),
    pendingAchievements: Number(counts?.pendingAchievements ?? 0),
    pendingCertificates: Number(counts?.pendingCertificates ?? 0),
    pendingResumes: Number(counts?.pendingResumes ?? 0),
  };
}

export async function getAnalyticsCounts() {
  // Collapse 19 independent COUNT(*) roundtrips into one scalar SQL query +
  // one year-distribution groupBy (2 queries total instead of 20).
  const [scalarRows, byYearSubmissions] = await Promise.all([
    prisma.$queryRaw<AnalyticsScalarRow[]>`
      SELECT
        (SELECT count(*)::int FROM "Student") AS "totalStudents",
        (SELECT count(*)::int FROM "Submission") AS "totalSubmissions",
        (SELECT count(*)::int FROM "Submission" WHERE "rating" IS NOT NULL) AS "totalRated",
        (SELECT count(*)::int FROM "StudentProfile") AS "totalProfiles",
        (SELECT count(*)::int FROM "Project") AS "totalProjects",
        (SELECT count(*)::int FROM "Achievement") AS "totalAchievements",
        (SELECT count(*)::int FROM "Certificate") AS "totalCertificates",
        (SELECT count(*)::int FROM "Resume") AS "totalResumes",
        (SELECT count(*)::int FROM "Event" WHERE "id" <> ${INTERNAL_EVENT_ID}) AS "totalEvents",
        (SELECT count(*)::int FROM "EventRegistration") AS "totalRegistrations",
        (SELECT count(*)::int FROM "VotingCampaign") AS "totalCampaigns",
        (SELECT count(*)::int FROM "Vote") AS "totalVotes",
        (SELECT count(*)::int FROM "IntroVideo" WHERE "status" = 'PENDING') AS "pendingModerationVideos",
        (SELECT count(*)::int FROM "Resume" WHERE "status" = 'PENDING') AS "pendingModerationResumes",
        (SELECT count(*)::int FROM "Achievement" WHERE "status" = 'PENDING') AS "pendingModerationAchievements",
        (SELECT count(*)::int FROM "Certificate" WHERE "status" = 'PENDING') AS "pendingModerationCerts",
        (SELECT count(*)::int FROM "Submission" WHERE "rating" = 'GOOD') AS "byRatingGood",
        (SELECT count(*)::int FROM "Submission" WHERE "rating" = 'AVERAGE') AS "byRatingAverage",
        (SELECT count(*)::int FROM "Submission" WHERE "rating" = 'POOR') AS "byRatingPoor"
    `,
    prisma.submission.groupBy({ by: ['year'], _count: { id: true } }),
  ]);

  const counts = scalarRows[0];

  return {
    summary: {
      totalStudents: Number(counts?.totalStudents ?? 0),
      totalSubmissions: Number(counts?.totalSubmissions ?? 0),
      totalRated: Number(counts?.totalRated ?? 0),
      totalProfiles: Number(counts?.totalProfiles ?? 0),
      totalProjects: Number(counts?.totalProjects ?? 0),
      totalAchievements: Number(counts?.totalAchievements ?? 0),
      totalCertificates: Number(counts?.totalCertificates ?? 0),
      totalResumes: Number(counts?.totalResumes ?? 0),
      totalEvents: Number(counts?.totalEvents ?? 0),
      totalRegistrations: Number(counts?.totalRegistrations ?? 0),
      totalCampaigns: Number(counts?.totalCampaigns ?? 0),
      totalVotes: Number(counts?.totalVotes ?? 0),
      pendingModeration:
        Number(counts?.pendingModerationVideos ?? 0) +
        Number(counts?.pendingModerationResumes ?? 0) +
        Number(counts?.pendingModerationAchievements ?? 0) +
        Number(counts?.pendingModerationCerts ?? 0),
    },
    ratings: {
      good: Number(counts?.byRatingGood ?? 0),
      average: Number(counts?.byRatingAverage ?? 0),
      poor: Number(counts?.byRatingPoor ?? 0),
    },
    yearDistribution: byYearSubmissions.map((y) => ({
      year: y.year,
      count: y._count.id,
    })),
    timestamp: new Date().toISOString(),
  };
}

interface SubAdminHomeScalarRow {
  totalStudents: number;
  pendingVideos: number;
  pendingResumes: number;
  pendingAchievements: number;
  pendingCertificates: number;
  pendingProjects: number;
  openEvents: number;
  activeCampaigns: number;
  reviewedByMe: number;
}

export async function getSubAdminHomeRaw(params: {
  identifiers: string[];
  includeEvents: boolean;
  includeModeration: boolean;
  sinceDate: Date;
}) {
  const { identifiers, includeEvents, includeModeration, sinceDate } = params;
  const safeIds = identifiers.filter(Boolean);

  const [scalarRows, heatmapRows, recentLogs] = await Promise.all([
    prisma.$queryRaw<SubAdminHomeScalarRow[]>`
      SELECT
        (SELECT count(*)::int FROM "Student") AS "totalStudents",
        CASE WHEN ${includeModeration} THEN (SELECT count(*)::int FROM "IntroVideo" WHERE "status" IN ('PENDING', 'UNDER_REVIEW', 'CHANGES_REQUESTED')) ELSE 0 END AS "pendingVideos",
        CASE WHEN ${includeModeration} THEN (SELECT count(*)::int FROM "Resume" WHERE "status" IN ('PENDING', 'UNDER_REVIEW')) ELSE 0 END AS "pendingResumes",
        CASE WHEN ${includeModeration} THEN (SELECT count(*)::int FROM "Achievement" WHERE "status" IN ('PENDING', 'UNDER_REVIEW')) ELSE 0 END AS "pendingAchievements",
        CASE WHEN ${includeModeration} THEN (SELECT count(*)::int FROM "Certificate" WHERE "status" IN ('PENDING', 'UNDER_REVIEW')) ELSE 0 END AS "pendingCertificates",
        CASE WHEN ${includeModeration} THEN (SELECT count(*)::int FROM "Project" WHERE "status" IN ('PENDING', 'UNDER_REVIEW')) ELSE 0 END AS "pendingProjects",
        CASE WHEN ${includeEvents} THEN (SELECT count(*)::int FROM "Event" WHERE "status" = 'OPEN' AND "id" <> ${INTERNAL_EVENT_ID}) ELSE 0 END AS "openEvents",
        CASE WHEN ${includeEvents} THEN (SELECT count(*)::int FROM "VotingCampaign" WHERE "status" = 'ACTIVE') ELSE 0 END AS "activeCampaigns",
        CASE WHEN ${safeIds.length > 0} THEN (SELECT count(*)::int FROM "Submission" WHERE "reviewedBy" = ANY(${safeIds}::text[])) ELSE 0 END AS "reviewedByMe"
    `,
    safeIds.length > 0
      ? prisma.$queryRaw<Array<{ date: string; count: number }>>`
          SELECT to_char(date_trunc('day', day_ts), 'YYYY-MM-DD') AS date,
                 count(*)::int AS count
          FROM (
            SELECT "createdAt" AS day_ts
            FROM "ActivityLog"
            WHERE "createdAt" >= ${sinceDate}
              AND "userEmail" = ANY(${safeIds}::text[])
            UNION ALL
            SELECT "reviewedAt" AS day_ts
            FROM "Submission"
            WHERE "reviewedAt" IS NOT NULL
              AND "reviewedAt" >= ${sinceDate}
              AND "reviewedBy" = ANY(${safeIds}::text[])
            UNION ALL
            SELECT "reviewedAt" AS day_ts
            FROM "IntroVideo"
            WHERE "reviewedAt" IS NOT NULL
              AND "reviewedAt" >= ${sinceDate}
              AND "reviewedBy" = ANY(${safeIds}::text[])
          ) combined
          GROUP BY 1
          ORDER BY 1 ASC
        `
      : Promise.resolve([]),
    safeIds.length > 0
      ? prisma.activityLog.findMany({
          where: { userEmail: { in: safeIds } },
          orderBy: { createdAt: 'desc' },
          take: 8,
          select: {
            id: true,
            category: true,
            action: true,
            details: true,
            status: true,
            createdAt: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const row = scalarRows[0];

  return {
    totalStudents: Number(row?.totalStudents ?? 0),
    pendingVideos: includeModeration ? Number(row?.pendingVideos ?? 0) : 0,
    pendingResumes: includeModeration ? Number(row?.pendingResumes ?? 0) : 0,
    pendingAchievements: includeModeration ? Number(row?.pendingAchievements ?? 0) : 0,
    pendingCertificates: includeModeration ? Number(row?.pendingCertificates ?? 0) : 0,
    pendingProjects: includeModeration ? Number(row?.pendingProjects ?? 0) : 0,
    openEvents: includeEvents ? Number(row?.openEvents ?? 0) : 0,
    activeCampaigns: includeEvents ? Number(row?.activeCampaigns ?? 0) : 0,
    reviewedByMe: Number(row?.reviewedByMe ?? 0),
    dailyContributions: heatmapRows.map((h) => ({
      date: h.date,
      count: Number(h.count ?? 0),
    })),
    recentActivity: recentLogs.map((l) => ({
      id: l.id,
      category: l.category,
      action: l.action,
      details: l.details,
      status: l.status,
      createdAt: l.createdAt.toISOString(),
    })),
  };
}
