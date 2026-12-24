import { prisma } from '../../infrastructure/prisma';
import { logger } from '../../utils/logger';
import type { ModerationUpdate } from './moderation.types';

const studentSelect = {
  name: true,
  rollNo: true,
  year: true,
  section: true,
  branch: true,
};

export async function findVideos(whereClause: any, take: number = 200) {
  return prisma.introVideo.findMany({
    where: {
      isActive: true,
      driveFileId: { not: null },
      ...whereClause,
    },
    select: {
      id: true,
      studentId: true,
      driveFileId: true,
      status: true,
      submittedAt: true,
      isPublic: true,
      reviewNote: true,
      student: { select: studentSelect },
    },
    take,
    orderBy: { submittedAt: 'desc' },
  });
}

export async function findResumes(whereClause: any, take: number = 200) {
  return prisma.resume.findMany({
    where: whereClause,
    select: {
      id: true,
      studentId: true,
      driveFileId: true,
      filename: true,
      status: true,
      submittedAt: true,
      isPublic: true,
      reviewNote: true,
      student: { select: studentSelect },
    },
    take,
    orderBy: { submittedAt: 'desc' },
  });
}

export async function findAchievements(whereClause: any, take: number = 200) {
  return prisma.achievement.findMany({
    where: whereClause,
    select: {
      id: true,
      studentId: true,
      title: true,
      description: true,
      organization: true,
      proofUrl: true,
      proofDriveId: true,
      status: true,
      isPublic: true,
      reviewNote: true,
      createdAt: true,
      student: { select: studentSelect },
      category: { select: { name: true } },
    },
    take,
    orderBy: { createdAt: 'desc' },
  });
}

export async function findCertificates(whereClause: any, take: number = 200) {
  return prisma.certificate.findMany({
    where: whereClause,
    select: {
      id: true,
      studentId: true,
      title: true,
      issuer: true,
      fileDriveId: true,
      status: true,
      createdAt: true,
      isPublic: true,
      reviewNote: true,
      student: { select: studentSelect },
    },
    take,
    orderBy: { createdAt: 'desc' },
  });
}

export async function findProjects(whereClause: any, take: number = 200) {
  return prisma.project.findMany({
    where: whereClause,
    select: {
      id: true,
      studentId: true,
      title: true,
      description: true,
      githubUrl: true,
      driveVideoUrl: true,
      status: true,
      isPublic: true,
      reviewNote: true,
      createdAt: true,
      student: { select: studentSelect },
      team: {
        select: {
          id: true,
          name: true,
          status: true,
          leaderId: true,
          event: { select: { id: true, name: true } },
          members: {
            select: {
              studentId: true,
              student: { select: studentSelect },
            },
          },
        },
      },
    },
    take,
    orderBy: { createdAt: 'desc' },
  });
}

export async function findVideosQueue(take: number = 200) {
  return prisma.introVideo.findMany({
    where: { status: { in: ['PENDING', 'UNDER_REVIEW', 'CHANGES_REQUESTED'] } },
    select: {
      id: true,
      studentId: true,
      driveFileId: true,
      status: true,
      submittedAt: true,
      isPublic: true,
      reviewNote: true,
      student: {
        select: studentSelect,
      },
    },
    take,
    orderBy: { submittedAt: 'desc' },
  });
}

export async function findResumesQueue(take: number = 200) {
  return prisma.resume.findMany({
    where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } },
    select: {
      id: true,
      studentId: true,
      driveFileId: true,
      filename: true,
      status: true,
      submittedAt: true,
      student: {
        select: studentSelect,
      },
    },
    take,
    orderBy: { submittedAt: 'desc' },
  });
}

export async function findAchievementsQueue(take: number = 200) {
  return prisma.achievement.findMany({
    where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } },
    select: {
      id: true,
      studentId: true,
      categoryId: true,
      title: true,
      description: true,
      organization: true,
      achievedAt: true,
      proofDriveId: true,
      proofUrl: true,
      status: true,
      reviewNote: true,
      reviewedBy: true,
      reviewedAt: true,
      isPublic: true,
      createdAt: true,
      updatedAt: true,
      student: { select: studentSelect },
      category: true,
    },
    take,
    orderBy: { createdAt: 'desc' },
  });
}

export async function findCertificatesQueue(take: number = 200) {
  return prisma.certificate.findMany({
    where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } },
    select: {
      id: true,
      studentId: true,
      title: true,
      issuer: true,
      issuedAt: true,
      fileDriveId: true,
      status: true,
      reviewNote: true,
      reviewedBy: true,
      reviewedAt: true,
      isPublic: true,
      createdAt: true,
      updatedAt: true,
      student: { select: studentSelect },
    },
    take,
    orderBy: { createdAt: 'desc' },
  });
}

export async function findVideoById(id: string) {
  return prisma.introVideo.findUnique({
    where: { id },
    select: {
      id: true,
      studentId: true,
      driveFileId: true,
      mimeType: true,
      sizeMb: true,
      filename: true,
      status: true,
      reviewNote: true,
      reviewedBy: true,
      reviewedAt: true,
      isActive: true,
      submittedAt: true,
      updatedAt: true,
      isPublic: true,
      publishedAt: true,
      changeRequestedAt: true,
      changeRequestNote: true,
      student: {
        select: { id: true, name: true, rollNo: true, email: true, branch: true, year: true, section: true },
      },
    },
  });
}

export async function findResumeById(id: string) {
  return prisma.resume.findUnique({
    where: { id },
    select: { id: true, status: true, isPublic: true, driveFileId: true },
  });
}

export async function findAchievementById(id: string) {
  return prisma.achievement.findUnique({
    where: { id },
    select: { id: true, status: true, isPublic: true, proofDriveId: true },
  });
}

export async function findCertificateById(id: string) {
  return prisma.certificate.findUnique({
    where: { id },
    select: { id: true, status: true, isPublic: true, fileDriveId: true },
  });
}

export async function findProjectById(id: string) {
  return prisma.project.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      studentId: true,
      teamId: true,
      status: true,
      isPublic: true,
      team: {
        select: {
          id: true,
          name: true,
          members: { select: { studentId: true } },
        },
      },
    },
  });
}

export async function updateVideo(id: string, data: ModerationUpdate) {
  return prisma.introVideo.update({
    where: { id },
    data,
    select: {
      id: true,
      studentId: true,
      mimeType: true,
      sizeMb: true,
      filename: true,
      status: true,
      reviewNote: true,
      reviewedBy: true,
      reviewedAt: true,
      isActive: true,
      isPublic: true,
      submittedAt: true,
      publishedAt: true,
      changeRequestedAt: true,
      changeRequestNote: true,
      updatedAt: true,
    },
  });
}

export async function updateSubmissionStatusByRollNo(rollNo: string, status: any) {
  return prisma.submission.updateMany({
    where: { rollNo },
    data: { status },
  }).catch((err) => {
    // Mirrors a moderation decision onto legacy submissions; the authoritative
    // record is updated elsewhere, so this must not fail the request.
    logger.warn('[Moderation] Legacy submission mirror failed', { err: String(err), rollNo });
  });
}

export async function updateResume(id: string, data: ModerationUpdate) {
  return prisma.resume.update({
    where: { id },
    data,
    select: {
      id: true,
      studentId: true,
      filename: true,
      sizeMb: true,
      status: true,
      reviewNote: true,
      reviewedBy: true,
      reviewedAt: true,
      isActive: true,
      isPublic: true,
      submittedAt: true,
      updatedAt: true,
    },
  });
}

export async function updateAchievement(id: string, data: ModerationUpdate) {
  return prisma.achievement.update({
    where: { id },
    data,
    select: {
      id: true,
      studentId: true,
      title: true,
      description: true,
      organization: true,
      categoryId: true,
      achievedAt: true,
      proofUrl: true,
      status: true,
      reviewNote: true,
      reviewedBy: true,
      reviewedAt: true,
      isPublic: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function updateCertificate(id: string, data: ModerationUpdate) {
  return prisma.certificate.update({
    where: { id },
    data,
    select: {
      id: true,
      studentId: true,
      title: true,
      issuer: true,
      issuedAt: true,
      status: true,
      reviewNote: true,
      reviewedBy: true,
      reviewedAt: true,
      isPublic: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function updateProject(id: string, data: ModerationUpdate) {
  return prisma.project.update({
    where: { id },
    data,
    select: {
      id: true,
      studentId: true,
      title: true,
      description: true,
      technologies: true,
      githubUrl: true,
      driveVideoUrl: true,
      displayOrder: true,
      source: true,
      githubRepoId: true,
      teamId: true,
      status: true,
      reviewNote: true,
      reviewedBy: true,
      reviewedAt: true,
      isPublic: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function deleteVideo(id: string) {
  return prisma.introVideo.delete({ where: { id }, select: { id: true } });
}

export async function deleteResume(id: string) {
  return prisma.resume.delete({ where: { id }, select: { id: true } });
}

export async function deleteAchievement(id: string) {
  return prisma.achievement.delete({ where: { id }, select: { id: true } });
}

export async function deleteCertificate(id: string) {
  return prisma.certificate.delete({ where: { id }, select: { id: true } });
}

export async function deleteProject(id: string) {
  return prisma.project.delete({ where: { id }, select: { id: true } });
}
