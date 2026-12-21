import type { Prisma } from '@prisma/client';
import { prisma } from '../../infrastructure/prisma';
import type { TeacherModerationEntityType } from './teacher.types';

export async function findTeacherById(userId: string) {
  return prisma.adminUser.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      assignedYear: true,
      assignedSection: true,
    },
  });
}

export async function findStudentsForTeacher(
  where: Prisma.StudentWhereInput,
  skip: number,
  take: number,
) {
  const [total, students] = await Promise.all([
    prisma.student.count({ where }),
    prisma.student.findMany({
      where,
      orderBy: [{ year: 'asc' }, { section: 'asc' }, { rollNo: 'asc' }],
      skip,
      take,
      select: {
        id: true,
        rollNo: true,
        name: true,
        email: true,
        year: true,
        section: true,
        branch: true,
        status: true,
        profile: {
          select: {
            id: true,
            biography: true,
            photoDriveId: true,
            photoUrl: true,
          },
        },
        introVideos: {
          where: { isActive: true },
          take: 1,
          orderBy: { submittedAt: 'desc' },
          select: { id: true, status: true, isPublic: true, submittedAt: true },
        },
        resumes: {
          where: { isActive: true },
          take: 1,
          orderBy: { submittedAt: 'desc' },
          select: { id: true, status: true, isPublic: true, submittedAt: true },
        },
        _count: {
          select: {
            projects: true,
            achievements: true,
            certificates: true,
          },
        },
      },
    }),
  ]);

  return { total, students };
}

export async function findStudentDetailForTeacher(id: string) {
  return prisma.student.findUnique({
    where: { id },
    select: {
      id: true,
      rollNo: true,
      name: true,
      email: true,
      year: true,
      section: true,
      branch: true,
      status: true,
      profile: {
        select: {
          id: true,
          biography: true,
          specialQualities: true,
          linkedinUrl: true,
          githubUrl: true,
          portfolioUrl: true,
          photoDriveId: true,
          photoUrl: true,
          skills: {
            select: {
              skill: { select: { name: true, category: true } },
            },
          },
        },
      },
      introVideos: {
        orderBy: { submittedAt: 'desc' },
        select: {
          id: true,
          driveFileId: true,
          filename: true,
          sizeMb: true,
          mimeType: true,
          status: true,
          isActive: true,
          isPublic: true,
          reviewNote: true,
          reviewedBy: true,
          reviewedAt: true,
          submittedAt: true,
          changeRequestNote: true,
          changeRequestedAt: true,
        },
      },
      resumes: {
        orderBy: { submittedAt: 'desc' },
        select: {
          id: true,
          driveFileId: true,
          filename: true,
          sizeMb: true,
          status: true,
          isActive: true,
          isPublic: true,
          reviewNote: true,
          reviewedBy: true,
          reviewedAt: true,
          submittedAt: true,
        },
      },
      projects: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          description: true,
          technologies: true,
          githubUrl: true,
          driveVideoUrl: true,
          status: true,
          isPublic: true,
          reviewNote: true,
          reviewedBy: true,
          reviewedAt: true,
          createdAt: true,
        },
      },
      achievements: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          description: true,
          organization: true,
          proofUrl: true,
          proofDriveId: true,
          status: true,
          isPublic: true,
          reviewNote: true,
          reviewedBy: true,
          reviewedAt: true,
          createdAt: true,
        },
      },
      certificates: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          issuer: true,
          issuedAt: true,
          fileDriveId: true,
          status: true,
          isPublic: true,
          reviewNote: true,
          reviewedBy: true,
          reviewedAt: true,
          createdAt: true,
        },
      },
      githubAccount: {
        select: {
          login: true,
          avatarUrl: true,
          lastSyncedAt: true,
          syncStatus: true,
        },
      },
      githubRepos: {
        where: { isShowcased: true, removedFromGithub: false },
        orderBy: { showcaseRank: 'asc' },
        take: 5,
        select: {
          id: true,
          name: true,
          fullName: true,
          description: true,
          htmlUrl: true,
          primaryLanguage: true,
          stars: true,
          pushedAt: true,
        },
      },
      codechefAccount: {
        select: {
          handle: true,
          verified: true,
          displayName: true,
          currentRating: true,
          maxRating: true,
          stars: true,
          globalRank: true,
          totalSolved: true,
          totalContests: true,
          lastSyncedAt: true,
          status: true,
        },
      },
      leetcodeAccount: {
        select: {
          handle: true,
          displayName: true,
          easySolved: true,
          mediumSolved: true,
          hardSolved: true,
          totalSolved: true,
          contestRating: true,
          globalRanking: true,
          contestsAttended: true,
          badgesCount: true,
          lastSyncedAt: true,
        },
      },
    },
  });
}

export async function findSubmissionsForTeacherByRoll(rollNo: string) {
  return prisma.submission.findMany({
    where: { rollNo },
    orderBy: { submittedAt: 'desc' },
    take: 25,
    select: {
      id: true,
      eventId: true,
      status: true,
      rating: true,
      reviewText: true,
      reviewedBy: true,
      reviewedAt: true,
      submittedAt: true,
      videoDriveId: true,
    },
  });
}

export async function findRemarksForEntities(
  pairs: Array<{ entityType: string; entityId: string }>,
) {
  if (pairs.length === 0) return [];
  const boundedPairs = pairs.slice(0, 100);
  return prisma.reviewRemark.findMany({
    where: {
      OR: boundedPairs.map((p) => ({ entityType: p.entityType, entityId: p.entityId })),
    },
    orderBy: { createdAt: 'asc' },
    take: 500,
    select: {
      id: true,
      entityType: true,
      entityId: true,
      authorId: true,
      authorName: true,
      note: true,
      createdAt: true,
    },
  });
}

export async function createReviewRemark(data: {
  entityType: TeacherModerationEntityType;
  entityId: string;
  authorId: string;
  authorName: string;
  note: string;
}) {
  return prisma.reviewRemark.create({
    data,
    select: {
      id: true,
      entityType: true,
      entityId: true,
      authorId: true,
      authorName: true,
      note: true,
      createdAt: true,
    },
  });
}

export async function findModerationItemStatus(type: TeacherModerationEntityType, id: string) {
  switch (type) {
    case 'videos':
      return prisma.introVideo.findUnique({ where: { id }, select: { id: true, status: true } });
    case 'resumes':
      return prisma.resume.findUnique({ where: { id }, select: { id: true, status: true } });
    case 'achievements':
      return prisma.achievement.findUnique({ where: { id }, select: { id: true, status: true } });
    case 'certificates':
      return prisma.certificate.findUnique({ where: { id }, select: { id: true, status: true } });
    case 'projects':
      return prisma.project.findUnique({ where: { id }, select: { id: true, status: true } });
    case 'submissions':
      return prisma.submission.findUnique({ where: { id }, select: { id: true, status: true, rating: true } });
    default:
      return null;
  }
}

export async function findTeacherCampaigns() {
  return prisma.votingCampaign.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      candidates: {
        orderBy: { displayOrder: 'asc' },
        include: {
          _count: { select: { votes: true } },
        },
      },
      _count: { select: { votes: true } },
    },
  });
}

export async function findTeacherCampaignById(id: string) {
  return prisma.votingCampaign.findUnique({
    where: { id },
    include: {
      candidates: {
        orderBy: { displayOrder: 'asc' },
        include: {
          _count: { select: { votes: true } },
        },
      },
      _count: { select: { votes: true } },
    },
  });
}

export async function findStudentsBriefByIds(ids: string[]) {
  if (ids.length === 0) return [];
  return prisma.student.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, rollNo: true, year: true, section: true, branch: true },
  });
}

export async function findTeacherAnnouncements() {
  return prisma.announcement.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
}

export async function findTeacherAnnouncementById(id: string) {
  return prisma.announcement.findUnique({ where: { id } });
}

export async function getTeacherAnalyticsSnapshot() {
  // Collapse 9 scalar counts into 1 round-trip to avoid saturating connection_limit=5.
  const [scalarRows, byYear] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        total_students: bigint;
        total_profiles: bigint;
        pending_videos: bigint;
        pending_resumes: bigint;
        pending_projects: bigint;
        pending_achievements: bigint;
        pending_certificates: bigint;
        active_campaigns: bigint;
        published_announcements: bigint;
      }>
    >`
      SELECT
        (SELECT COUNT(*) FROM "Student") AS total_students,
        (SELECT COUNT(*) FROM "StudentProfile") AS total_profiles,
        (SELECT COUNT(*) FROM "IntroVideo" WHERE "status" IN ('PENDING', 'UNDER_REVIEW')) AS pending_videos,
        (SELECT COUNT(*) FROM "Resume" WHERE "status" IN ('PENDING', 'UNDER_REVIEW')) AS pending_resumes,
        (SELECT COUNT(*) FROM "Project" WHERE "status" IN ('PENDING', 'UNDER_REVIEW')) AS pending_projects,
        (SELECT COUNT(*) FROM "Achievement" WHERE "status" IN ('PENDING', 'UNDER_REVIEW')) AS pending_achievements,
        (SELECT COUNT(*) FROM "Certificate" WHERE "status" IN ('PENDING', 'UNDER_REVIEW')) AS pending_certificates,
        (SELECT COUNT(*) FROM "VotingCampaign" WHERE "status" = 'ACTIVE') AS active_campaigns,
        (SELECT COUNT(*) FROM "Announcement" WHERE "status" = 'PUBLISHED') AS published_announcements
    `,
    prisma.student.groupBy({ by: ['year'], _count: { id: true }, orderBy: { year: 'asc' } }),
  ]);

  const row = scalarRows[0];
  const pendingVideos = Number(row?.pending_videos ?? 0);
  const pendingResumes = Number(row?.pending_resumes ?? 0);
  const pendingProjects = Number(row?.pending_projects ?? 0);
  const pendingAchievements = Number(row?.pending_achievements ?? 0);
  const pendingCertificates = Number(row?.pending_certificates ?? 0);

  return {
    totalStudents: Number(row?.total_students ?? 0),
    totalProfiles: Number(row?.total_profiles ?? 0),
    pendingModeration: pendingVideos + pendingResumes + pendingProjects + pendingAchievements + pendingCertificates,
    pendingBreakdown: {
      videos: pendingVideos,
      resumes: pendingResumes,
      projects: pendingProjects,
      achievements: pendingAchievements,
      certificates: pendingCertificates,
    },
    activeCampaigns: Number(row?.active_campaigns ?? 0),
    publishedAnnouncements: Number(row?.published_announcements ?? 0),
    yearDistribution: byYear.map((r) => ({ year: r.year, count: r._count.id })),
  };
}
