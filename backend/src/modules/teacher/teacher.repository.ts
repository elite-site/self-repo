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
  return prisma.reviewRemark.findMany({
    where: {
      OR: pairs.map((p) => ({ entityType: p.entityType, entityId: p.entityId })),
    },
    orderBy: { createdAt: 'asc' },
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
  });
}

export async function findTeacherAnnouncementById(id: string) {
  return prisma.announcement.findUnique({ where: { id } });
}

export async function getTeacherAnalyticsSnapshot() {
  const [totalStudents, totalProfiles, pendingVideos, pendingResumes, pendingProjects, pendingAchievements, pendingCertificates, activeCampaigns, totalAnnouncements, byYear] = await Promise.all([
    prisma.student.count(),
    prisma.studentProfile.count(),
    prisma.introVideo.count({ where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } } }),
    prisma.resume.count({ where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } } }),
    prisma.project.count({ where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } } }),
    prisma.achievement.count({ where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } } }),
    prisma.certificate.count({ where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } } }),
    prisma.votingCampaign.count({ where: { status: 'ACTIVE' } }),
    prisma.announcement.count({ where: { status: 'PUBLISHED' } }),
    prisma.student.groupBy({ by: ['year'], _count: { id: true }, orderBy: { year: 'asc' } }),
  ]);

  return {
    totalStudents,
    totalProfiles,
    pendingModeration: pendingVideos + pendingResumes + pendingProjects + pendingAchievements + pendingCertificates,
    pendingBreakdown: {
      videos: pendingVideos,
      resumes: pendingResumes,
      projects: pendingProjects,
      achievements: pendingAchievements,
      certificates: pendingCertificates,
    },
    activeCampaigns,
    publishedAnnouncements: totalAnnouncements,
    yearDistribution: byYear.map((row) => ({ year: row.year, count: row._count.id })),
  };
}
