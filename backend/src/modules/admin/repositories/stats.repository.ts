import { prisma } from '../../../infrastructure/prisma';
import { EXCLUDE_INTERNAL_EVENT } from '../../../config/constants';

export async function getAdminStatsCounts(eventId: string) {
  const [totalVideos, totalRated, videoGroups, ratingGroups] = await Promise.all([
    prisma.submission.count({ where: { eventId, videoDriveId: { not: null } } }),
    prisma.submission.count({ where: { eventId, rating: { not: null } } }),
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
  ]);

  // Aggregated in the database rather than by streaming every submission row
  // into the process to bucket dates in JavaScript. That unbounded findMany was
  // the largest thing this endpoint did and grew with the submission count.
  // `to_char` keeps the UTC day bucket the JS version produced via toISOString.
  const overTimeRows = await prisma.$queryRaw<Array<{ date: string; count: number }>>`
    SELECT to_char(date_trunc('day', "submittedAt"), 'YYYY-MM-DD') AS date,
           count(*)::int AS count
    FROM "Submission"
    WHERE "eventId" = ${eventId} AND "videoDriveId" IS NOT NULL
    GROUP BY 1
    ORDER BY 1 ASC
  `;

  const [
    totalStudents,
    totalProfiles,
    totalProjects,
    totalAchievements,
    totalCertificates,
    totalResumes,
    totalEvents,
    totalRegistrations,
    totalCampaigns,
    totalVotes,
    pendingProjects,
    pendingAchievements,
    pendingCertificates,
    pendingResumes,
  ] = await Promise.all([
    prisma.student.count(),
    prisma.studentProfile.count(),
    prisma.project.count(),
    prisma.achievement.count(),
    prisma.certificate.count(),
    prisma.resume.count(),
    prisma.event.count({ where: EXCLUDE_INTERNAL_EVENT }),
    prisma.eventRegistration.count(),
    prisma.votingCampaign.count(),
    prisma.vote.count(),
    prisma.project.count({ where: { status: 'PENDING' } }),
    prisma.achievement.count({ where: { status: 'PENDING' } }),
    prisma.certificate.count({ where: { status: 'PENDING' } }),
    prisma.resume.count({ where: { status: 'PENDING' } }),
  ]);

  return {
    totalVideos,
    totalRated,
    videoGroups,
    ratingGroups,
    overTimeRows,
    totalStudents,
    totalProfiles,
    totalProjects,
    totalAchievements,
    totalCertificates,
    totalResumes,
    totalEvents,
    totalRegistrations,
    totalCampaigns,
    totalVotes,
    pendingProjects,
    pendingAchievements,
    pendingCertificates,
    pendingResumes,
  };
}

export async function getAnalyticsCounts() {
  const [
    totalStudents,
    totalSubmissions,
    totalRated,
    totalProfiles,
    totalProjects,
    totalAchievements,
    totalCertificates,
    totalResumes,
    totalEvents,
    totalRegistrations,
    totalCampaigns,
    totalVotes,
    pendingModerationVideos,
    pendingModerationResumes,
    pendingModerationAchievements,
    pendingModerationCerts,
    byYearSubmissions,
    byRatingGood,
    byRatingAverage,
    byRatingPoor,
  ] = await Promise.all([
    prisma.student.count(),
    prisma.submission.count(),
    prisma.submission.count({ where: { rating: { not: null } } }),
    prisma.studentProfile.count(),
    prisma.project.count(),
    prisma.achievement.count(),
    prisma.certificate.count(),
    prisma.resume.count(),
    prisma.event.count({ where: EXCLUDE_INTERNAL_EVENT }),
    prisma.eventRegistration.count(),
    prisma.votingCampaign.count(),
    prisma.vote.count(),
    prisma.introVideo.count({ where: { status: 'PENDING' } }),
    prisma.resume.count({ where: { status: 'PENDING' } }),
    prisma.achievement.count({ where: { status: 'PENDING' } }),
    prisma.certificate.count({ where: { status: 'PENDING' } }),
    prisma.submission.groupBy({ by: ['year'], _count: { id: true } }),
    prisma.submission.count({ where: { rating: 'GOOD' } }),
    prisma.submission.count({ where: { rating: 'AVERAGE' } }),
    prisma.submission.count({ where: { rating: 'POOR' } }),
  ]);

  return {
    summary: {
      totalStudents,
      totalSubmissions,
      totalRated,
      totalProfiles,
      totalProjects,
      totalAchievements,
      totalCertificates,
      totalResumes,
      totalEvents,
      totalRegistrations,
      totalCampaigns,
      totalVotes,
      pendingModeration:
        pendingModerationVideos +
        pendingModerationResumes +
        pendingModerationAchievements +
        pendingModerationCerts,
    },
    ratings: {
      good: byRatingGood,
      average: byRatingAverage,
      poor: byRatingPoor,
    },
    yearDistribution: byYearSubmissions.map((y) => ({
      year: y.year,
      count: y._count.id,
    })),
    timestamp: new Date().toISOString(),
  };
}
