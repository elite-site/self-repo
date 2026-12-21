import { prisma } from '../../infrastructure/prisma';
import { onPrismaModelMutation } from '../../infrastructure/prismaMutationHook';
import { isTestEnv } from '../../config/env';
import { TtlCache } from '../../utils/ttlCache';
import type { OnboardingStatus, Prisma } from '@prisma/client';
import { AppError } from '../../utils/appError';
import { ONBOARDING_INVALID_SKILLS } from './students.errors';

export async function findStudentById(id: string, includeProfile: boolean = false) {
  return prisma.student.findUnique({
    where: { id },
    include: includeProfile ? { profile: true } : undefined,
  });
}

export async function upsertStudentProfile(studentId: string, data: Prisma.StudentProfileUpdateInput | Prisma.StudentProfileUncheckedUpdateInput, createData: Prisma.StudentProfileCreateInput | Prisma.StudentProfileUncheckedCreateInput) {
  return prisma.studentProfile.upsert({
    where: { studentId },
    update: data,
    create: createData,
  });
}

// Notifications
export async function countUnreadNotifications(studentId: string) {
  return prisma.notification.count({
    where: {
      studentId,
      status: 'UNREAD',
      NOT: [
        { type: 'EVENT' },
        { title: { contains: 'Spring Boot', mode: 'insensitive' } },
        { message: { contains: 'Spring Boot', mode: 'insensitive' } },
      ],
    },
  });
}

export async function markAllNotificationsAsRead(studentId: string) {
  return prisma.notification.updateMany({
    where: { studentId, status: 'UNREAD' },
    data: { status: 'READ', readAt: new Date() },
  });
}

export async function markNotificationAsRead(id: string, studentId: string) {
  return prisma.notification.updateMany({
    where: { id, studentId },
    data: { status: 'READ', readAt: new Date() },
  });
}

export async function deleteNotification(id: string, studentId: string) {
  return prisma.notification.deleteMany({
    where: { id, studentId },
  });
}

export async function deleteNotificationsByQuery(studentId: string, search: string) {
  return prisma.notification.deleteMany({
    where: {
      studentId,
      OR: [
        { title: { contains: search, mode: 'insensitive' } },
        { message: { contains: search, mode: 'insensitive' } },
      ],
    },
  });
}

// Videos
export async function findStudentResume(studentId: string) {
  return prisma.resume.findFirst({
    where: { studentId },
    orderBy: { submittedAt: 'desc' },
  });
}

// --- Video Operations ---
export async function findStudentRollNoAndName(id: string) {
  return prisma.student.findUnique({
    where: { id },
    select: { rollNo: true, name: true },
  });
}

export async function findSubmissionsForRollNo(rollNo: string) {
  return prisma.submission.findMany({
    where: { rollNo },
    select: { id: true, videoDriveId: true, driveFolderPath: true },
  });
}

export async function findIntroVideosForStudent(studentId: string) {
  return prisma.introVideo.findMany({
    where: { studentId },
    select: { id: true, driveFileId: true },
  });
}

export async function deleteStudentVideoRecordsTransaction(submissionIds: string[], introVideoIds: string[]) {
  return prisma.$transaction([
    prisma.submission.deleteMany({ where: { id: { in: submissionIds } } }),
    prisma.introVideo.deleteMany({ where: { id: { in: introVideoIds } } }),
  ]);
}

export async function findLatestIntroVideo(studentId: string) {
  return prisma.introVideo.findFirst({
    where: { studentId },
    orderBy: { submittedAt: 'desc' },
  });
}

export async function updateIntroVideoVisibility(id: string, isPublic: boolean) {
  return prisma.introVideo.update({
    where: { id },
    data: {
      isPublic,
      publishedAt: isPublic ? new Date() : null,
    },
    select: { id: true, isPublic: true, publishedAt: true, status: true },
  });
}

export async function findStudentForSession(studentId: string) {
  return prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true, rollNo: true, name: true, email: true, year: true, section: true, branch: true },
  });
}

export async function findSupersededIntroVideos(studentId: string, keepId: string) {
  return prisma.introVideo.findMany({
    where: { studentId, id: { not: keepId } },
    select: { id: true, driveFileId: true },
  });
}

export async function deleteSupersededIntroVideos(ids: string[]) {
  return prisma.introVideo.deleteMany({ where: { id: { in: ids } } });
}

export async function findLatestSubmissionByRollNo(rollNo: string) {
  return prisma.submission.findFirst({
    where: { rollNo },
    orderBy: { submittedAt: 'desc' },
  });
}

export async function ensureDefaultEventExists(eventId: string, eventName: string, eventYear: number) {
  const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
  if (!dbEvent) {
    await prisma.event.create({
      data: {
        id: eventId,
        name: eventName,
        slug: 'self-introduction',
        year: eventYear,
        status: 'OPEN',
      },
    });
  }
}

export async function upsertSubmission(existingId: string | undefined, data: any, createEventId?: string) {
  return existingId
    ? prisma.submission.update({ where: { id: existingId }, data })
    : prisma.submission.create({ data: { eventId: createEventId!, ...data } });
}

export async function upsertIntroVideo(existingId: string | undefined, studentId: string, data: any) {
  return existingId
    ? prisma.introVideo.update({ where: { id: existingId }, data })
    : prisma.introVideo.create({ data: { studentId, ...data } });
}

export async function updateIntroVideoThumbnail(id: string, thumbnail: Buffer) {
  return prisma.introVideo.update({ where: { id }, data: { thumbnail } });
}

export async function findSubmissionStreamData(rollNo: string) {
  return prisma.submission.findFirst({
    where: { rollNo },
    orderBy: { submittedAt: 'desc' },
    select: { videoDriveId: true, driveFolderPath: true },
  });
}

export async function findStudentRollNoOnly(id: string) {
  return prisma.student.findUnique({
    where: { id },
    select: { rollNo: true },
  });
}

export async function findIntroVideoStreamData(studentId: string) {
  return prisma.introVideo.findFirst({
    where: { studentId },
    orderBy: { submittedAt: 'desc' },
    select: { driveFileId: true },
  });
}

// --- Profile & Photo Operations ---
export async function findStudentProfileWithDetails(studentId: string) {
  return prisma.student.findUnique({
    where: { id: studentId },
    include: {
      profile: {
        include: {
          skills: { include: { skill: true } },
        },
      },
      codechefAccount: {
        select: {
          handle: true,
          verified: true,
        },
      },
      changeRequests: {
        take: 5,
        orderBy: { createdAt: 'desc' },
      },
    },
  });
}

export async function findSubmissionReview(rollNo: string) {
  return prisma.submission.findFirst({
    where: { rollNo },
    orderBy: { submittedAt: 'desc' },
    select: {
      id: true,
      status: true,
      submittedAt: true,
      videoDriveId: true,
      reviewText: true,
      reviewPros: true,
      reviewCons: true,
      reviewedAt: true,
    },
  });
}

export async function findIntroVideoReview(studentId: string) {
  return prisma.introVideo.findFirst({
    where: { studentId },
    orderBy: { submittedAt: 'desc' },
    select: {
      id: true,
      status: true,
      reviewNote: true,
      isPublic: true,
      submittedAt: true,
      driveFileId: true,
    },
  });
}

export async function upsertStudentProfileFromInput(studentId: string, updateData: any, createData: any) {
  return prisma.studentProfile.upsert({
    where: { studentId },
    update: updateData,
    create: { studentId, ...createData },
  });
}

export async function findStudentPhotoProfile(studentId: string) {
  return prisma.student.findUnique({
    where: { id: studentId },
    select: { rollNo: true, name: true, profile: { select: { id: true, photoDriveId: true } } },
  });
}

export async function upsertStudentPhoto(studentId: string, updateData: any) {
  return prisma.studentProfile.upsert({
    where: { studentId },
    update: updateData,
    create: { studentId, isPublic: true, ...updateData },
  });
}

export async function clearStudentPhoto(studentId: string) {
  return prisma.studentProfile.updateMany({
    where: { studentId },
    data: { photoDriveId: null, photoUrl: null },
  });
}

// --- Skills & Change Requests ---
export async function findActiveSkillsList() {
  return prisma.skill.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
}

export async function findSkillsByNames(names: string[]) {
  return prisma.skill.findMany({ where: { name: { in: names } } });
}

export async function createSkillsBulk(names: string[]) {
  return prisma.skill.createMany({
    data: names.map((name) => ({ name, isActive: true })),
    skipDuplicates: true,
  });
}

export async function updateStudentSkillsInTransaction(profileId: string, resolvedSkillIds: string[]) {
  return prisma.$transaction(async (tx) => {
    await tx.studentSkill.deleteMany({ where: { profileId } });
    if (resolvedSkillIds.length > 0) {
      await tx.studentSkill.createMany({
        data: resolvedSkillIds.map((skillId) => ({ profileId, skillId })),
        skipDuplicates: true,
      });
    }
    return tx.studentSkill.findMany({
      where: { profileId },
      include: { skill: true },
    });
  });
}

export async function createSkillRequestRecord(data: { studentId: string; skillName: string; reason?: string; category: string }) {
  return prisma.skillRequest.create({ data });
}

export async function createAcademicChangeRequestRecord(data: { studentId: string; fieldName: string; currentValue: string; requestedValue: string; reason?: string }) {
  return prisma.changeRequest.create({ data });
}

export async function findStudentAcademicAndSkillChangeRequests(studentId: string) {
  const [academic, skills] = await Promise.all([
    prisma.changeRequest.findMany({ where: { studentId } }),
    prisma.skillRequest.findMany({ where: { studentId } }),
  ]);
  return { changeRequests: academic, skillRequests: skills };
}

// --- Dashboard & Me Operations ---
export async function findStudentLearningStats(studentId: string) {
  const rows = await prisma.enrollment.groupBy({
    by: ['status'],
    where: { studentId, status: { in: ['ACTIVE', 'COMPLETED'] } },
    _count: { _all: true },
  });

  let activeCount = 0;
  let completedCount = 0;
  for (const row of rows) {
    if (row.status === 'ACTIVE') activeCount = row._count._all;
    else if (row.status === 'COMPLETED') completedCount = row._count._all;
  }

  return {
    activeCount,
    completedCount,
    totalCount: activeCount + completedCount,
  };
}

export async function findStudentGithubStats(studentId: string) {
  const repos = await prisma.githubRepo.findMany({
    where: { studentId, removedFromGithub: false },
    select: {
      lastCommitAt: true,
      pushedAt: true,
      commitCount: true,
    },
    orderBy: { pushedAt: 'desc' },
    take: 10,
  });

  const totalCommits = repos.reduce((sum, r) => sum + (r.commitCount || 0), 0);
  const latestActivity = repos[0]?.lastCommitAt || repos[0]?.pushedAt || null;

  let streakDays = 0;
  if (latestActivity) {
    const diffMs = Date.now() - new Date(latestActivity).getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays <= 2) {
      streakDays = Math.min(Math.max(1, Math.ceil(totalCommits / 2)), 30);
    }
  }

  return {
    totalCommits,
    streakDays,
    lastCommitAt: latestActivity ? latestActivity.toISOString() : null,
  };
}

export async function findStudentDashboardDetails(studentId: string) {
  return prisma.student.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      rollNo: true,
      name: true,
      year: true,
      githubReminderSnoozedUntil: true,
      githubAccount: { select: { id: true } },
      codechefAccount: {
        select: {
          id: true,
          handle: true,
          verified: true,
          currentRating: true,
          stars: true,
          totalSolved: true,
        },
      },
      introVideos: {
        orderBy: { submittedAt: 'desc' },
        take: 1,
        select: {
          id: true,
          status: true,
          reviewNote: true,
          isPublic: true,
          submittedAt: true,
          driveFileId: true,
        },
      },
      resumes: {
        orderBy: { submittedAt: 'desc' },
        take: 1,
        select: {
          id: true,
          status: true,
          driveFileId: true,
        },
      },
      _count: {
        select: {
          projects: true,
          achievements: true,
          certificates: true,
        },
      },
      profile: {
        select: {
          id: true,
          biography: true,
          photoDriveId: true,
          photoUrl: true,
          skills: {
            take: 30,
            select: {
              skill: { select: { name: true } },
            },
          },
        },
      },
    },
  });
}

const dashboardEventsCache = new TtlCache<any[]>(5 * 60_000, 5);
const votingCampaignsCache = new TtlCache<any[]>(5 * 60_000, 5);

onPrismaModelMutation(['Event'], () => {
  dashboardEventsCache.clear();
});

onPrismaModelMutation(['VotingCampaign', 'Vote'], () => {
  votingCampaignsCache.clear();
});

export async function findOpenEventsForDashboard(excludeInternalClause: any) {
  const fetcher = () =>
    prisma.event.findMany({
      where: { status: 'OPEN', ...excludeInternalClause },
      orderBy: [{ eventDate: 'asc' }, { createdAt: 'desc' }],
      take: 5,
      select: {
        id: true,
        name: true,
        type: true,
        eventDate: true,
        createdAt: true,
        year: true,
      },
    });

  if (isTestEnv()) return fetcher();
  return dashboardEventsCache.wrap('open_events', fetcher);
}

export async function findStudentRegistrations(studentId: string) {
  return prisma.eventRegistration.findMany({
    where: {
      studentId,
      status: { notIn: ['CANCELLED', 'REJECTED'] },
      event: { status: { notIn: ['CLOSED', 'ARCHIVED'] } },
    },
    select: { id: true, eventId: true, status: true },
  });
}

export async function findActiveVotingCampaigns() {
  const fetcher = () =>
    prisma.votingCampaign.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, title: true, description: true },
    });

  if (isTestEnv()) return fetcher();
  return votingCampaignsCache.wrap('active_campaigns', fetcher);
}

export async function findDashboardNotifications(studentId: string, take: number = 8) {
  return prisma.notification.findMany({
    where: {
      studentId,
      status: 'UNREAD',
      NOT: [
        { type: 'EVENT' },
        { title: { contains: 'Spring Boot', mode: 'insensitive' } },
        { message: { contains: 'Spring Boot', mode: 'insensitive' } },
      ],
    },
    orderBy: { createdAt: 'desc' },
    take,
    select: {
      id: true,
      title: true,
      message: true,
      status: true,
      type: true,
      actionUrl: true,
      createdAt: true,
    },
  });
}

export async function findStudentForMe(studentId: string) {
  return prisma.student.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      rollNo: true,
      email: true,
      name: true,
      year: true,
      semester: true,
      section: true,
      branch: true,
      status: true,
      graduatedAt: true,
      onboardingStatus: true,
      onboardingStep: true,
      focusIntent: true,
      profile: {
        select: {
          id: true,
          photoDriveId: true,
          photoUrl: true,
          photoOffsetX: true,
          photoOffsetY: true,
          photoZoom: true,
          biography: true,
        },
      },
    },
  });
}

export async function findIntroVideoForMe(studentId: string) {
  return prisma.introVideo.findFirst({
    where: { studentId },
    orderBy: { submittedAt: 'desc' },
    select: {
      id: true,
      status: true,
      reviewNote: true,
      isPublic: true,
      publishedAt: true,
      changeRequestedAt: true,
      changeRequestNote: true,
      submittedAt: true,
      filename: true,
      mimeType: true,
      sizeMb: true,
      driveFileId: true,
    },
  });
}

// --- Notifications ---
const publishedAnnouncementCache = new TtlCache<any>(5 * 60_000, 100);
onPrismaModelMutation(['Announcement'], () => {
  publishedAnnouncementCache.clear();
});

export async function findNotificationsPaginated(studentId: string, limit: number, offset: number) {
  const notCriteria: any[] = [
    { type: 'EVENT' },
    { title: { contains: 'Spring Boot', mode: 'insensitive' as const } },
    { message: { contains: 'Spring Boot', mode: 'insensitive' as const } },
  ];
  const items = await prisma.notification.findMany({
    where: {
      studentId,
      NOT: notCriteria,
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    skip: offset,
  });

  // When all notifications fit on page 1, derive totals without two extra COUNT round-trips.
  if (offset === 0 && items.length < limit) {
    const unreadCount = items.reduce((acc, item) => acc + (item.status === 'UNREAD' ? 1 : 0), 0);
    return { items, total: items.length, unreadCount };
  }

  const [total, unreadCount] = await Promise.all([
    prisma.notification.count({
      where: {
        studentId,
        NOT: notCriteria,
      },
    }),
    prisma.notification.count({
      where: {
        studentId,
        status: 'UNREAD',
        NOT: notCriteria,
      },
    }),
  ]);
  return { items, total, unreadCount };
}

export async function findPublishedAnnouncement(id: string) {
  const fetcher = () =>
    prisma.announcement.findFirst({
      where: { id, status: 'PUBLISHED' },
    });

  if (isTestEnv()) return fetcher();
  return publishedAnnouncementCache.wrap(id, fetcher);
}

export async function findStudentYearAndSection(studentId: string) {
  return prisma.student.findUnique({
    where: { id: studentId },
    select: { year: true, section: true },
  });
}

// --- Team Invitations ---
export async function findTeamById(id: string) {
  return prisma.team.findUnique({ where: { id } });
}

export async function findTeamWithDetails(id: string) {
  return prisma.team.findUnique({
    where: { id },
    include: {
      event: {
        select: {
          id: true,
          name: true,
          status: true,
          teamEnabled: true,
          teamMin: true,
          teamMax: true,
          eligibilityYears: true,
        },
      },
      members: {
        include: {
          student: { select: { id: true, name: true, rollNo: true, year: true, section: true, status: true } },
        },
        orderBy: { joinedAt: 'asc' },
      },
      projects: {
        select: {
          id: true,
          title: true,
          description: true,
          technologies: true,
          githubUrl: true,
          driveVideoUrl: true,
          status: true,
          isPublic: true,
          studentId: true,
        },
      },
    },
  });
}

export async function findStudentByRollNoOnly(rollNo: string) {
  return prisma.student.findUnique({ where: { rollNo } });
}

export async function findTeamInvitation(teamId: string, studentId: string) {
  return prisma.teamInvitation.findUnique({
    where: { teamId_studentId: { teamId, studentId } },
  });
}

export async function upsertTeamInvitationRecord(teamId: string, studentId: string) {
  return prisma.teamInvitation.upsert({
    where: { teamId_studentId: { teamId, studentId } },
    update: { status: 'PENDING', declineNote: null, respondedAt: null, invitedAt: new Date() },
    create: { teamId, studentId, status: 'PENDING' },
  });
}

export async function findStudentPendingInvitations(studentId: string) {
  return prisma.teamInvitation.findMany({
    where: { studentId, status: 'PENDING' },
    include: {
      team: {
        include: {
          event: { select: { id: true, name: true } },
          members: { select: { id: true } },
        },
      },
    },
    orderBy: { invitedAt: 'desc' },
  });
}

export async function findStudentStatus(studentId: string) {
  return prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true, status: true, year: true, name: true, rollNo: true },
  });
}

export async function findTeamInvitationById(id: string, studentId: string) {
  return prisma.teamInvitation.findFirst({ where: { id, studentId } });
}

export async function acceptTeamInvitationTransaction(inviteId: string, teamId: string, studentId: string) {
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.teamInvitation.updateMany({
      where: { id: inviteId, studentId, status: 'PENDING' },
      data: { status: 'ACCEPTED', respondedAt: new Date() },
    });
    if (claimed.count === 0) {
      return null;
    }
    const member = await tx.teamMember.upsert({
      where: { teamId_studentId: { teamId, studentId } },
      update: {},
      create: { teamId, studentId },
    });
    return { claimed, member };
  });
}

export async function declineTeamInvitationRecord(inviteId: string, studentId: string) {
  return prisma.teamInvitation.updateMany({
    where: { id: inviteId, studentId, status: 'PENDING' },
    data: { status: 'DECLINED', respondedAt: new Date() },
  });
}

// --- Resume Operations ---
export async function findStudentResumes(studentId: string) {
  return prisma.resume.findMany({
    where: { studentId },
    orderBy: { submittedAt: 'desc' },
    take: 100,
    select: {
      id: true,
      studentId: true,
      driveFileId: true,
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

export async function upsertResume(existingId: string | undefined, studentId: string, data: any) {
  return existingId
    ? prisma.resume.update({ where: { id: existingId }, data })
    : prisma.resume.create({ data: { studentId, ...data } });
}

export async function deleteResume(id: string) {
  return prisma.resume.delete({ where: { id } });
}

// --- Registration Operations ---
export async function findStudentEventRegistrations(studentId: string, internalEventId: string) {
  return prisma.eventRegistration.findMany({
    where: {
      studentId,
      eventId: { not: internalEventId },
      status: { notIn: ['CANCELLED', 'REJECTED'] },
      event: { status: { notIn: ['CLOSED', 'ARCHIVED'] } },
    },
    include: {
      event: {
        select: {
          id: true,
          name: true,
          type: true,
          eventDate: true,
          registrationEnd: true,
          status: true,
        },
      },
      team: {
        select: {
          id: true,
          name: true,
          status: true,
        },
      },
    },
    orderBy: { registeredAt: 'desc' },
  });
}

export async function findRegistrationById(id: string) {
  return prisma.eventRegistration.findUnique({
    where: { id },
    include: {
      event: true,
      student: true,
      team: true,
      answers: { include: { field: true } },
    },
  });
}

export async function findRegistrationForCancel(id: string, studentId: string) {
  return prisma.eventRegistration.findFirst({
    where: { id, studentId },
    include: { event: true, student: true },
  });
}

export async function updateRegistrationStatus(id: string, status: any) {
  return prisma.eventRegistration.update({
    where: { id },
    data: { status },
  });
}

export async function updateRegistrationTeam(id: string, teamId: string | null) {
  return prisma.eventRegistration.update({
    where: { id },
    data: { teamId },
    include: {
      event: {
        select: { id: true, name: true, type: true, eventDate: true, registrationEnd: true, status: true },
      },
      team: {
        select: { id: true, name: true, status: true, eventId: true },
      },
    },
  });
}

export async function linkRegistrationTeamIfUnset(eventId: string, studentId: string, teamId: string) {
  if (!(prisma as any).eventRegistration?.updateMany) return { count: 0 };
  return prisma.eventRegistration.updateMany({
    where: { eventId, studentId, teamId: null, status: { in: ['PENDING', 'CONFIRMED'] } },
    data: { teamId },
  });
}

// --- Notification Dispatch Operations ---
export async function createNotification(data: any) {
  return prisma.notification.create({ data });
}

export async function findStudentsForEventNotification(where: any) {
  return prisma.student.findMany({
    where,
    select: { id: true },
  });
}

export async function createManyNotifications(data: any[]) {
  return prisma.notification.createMany({ data, skipDuplicates: true });
}

// --- Teams Operations ---
export async function findTeamsForStudent(studentId: string, internalEventId: string) {
  return prisma.team.findMany({
    where: {
      AND: [
        { OR: [{ eventId: null }, { eventId: { not: internalEventId } }] },
        { OR: [{ leaderId: studentId }, { members: { some: { studentId } } }] },
      ],
    },
    include: {
      members: {
        include: {
          student: {
            select: { id: true, name: true, rollNo: true, year: true, section: true, status: true },
          },
        },
        orderBy: { joinedAt: 'asc' },
      },
      event: {
        select: {
          id: true,
          name: true,
          status: true,
          teamEnabled: true,
          teamMin: true,
          teamMax: true,
        },
      },
      invitations: {
        where: { status: 'PENDING' },
        include: {
          student: { select: { id: true, name: true, rollNo: true } },
        },
      },
      projects: {
        select: {
          id: true,
          title: true,
          description: true,
          technologies: true,
          githubUrl: true,
          driveVideoUrl: true,
          status: true,
          isPublic: true,
          studentId: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function findActiveEventForTeam(internalEventId: string) {
  return prisma.event.findFirst({
    where: {
      status: 'OPEN',
      id: { not: internalEventId },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function findEventById(id: string) {
  return prisma.event.findUnique({ where: { id } });
}

export async function findStudentTeamInEvent(studentId: string, eventId: string) {
  return prisma.team.findFirst({
    where: {
      eventId,
      OR: [{ leaderId: studentId }, { members: { some: { studentId } } }],
    },
    select: { id: true, name: true },
  });
}

export async function createTeamWithMember(data: {
  name: string;
  eventId?: string | null;
  leaderId: string;
  description?: string | null;
  minMembers?: number;
  maxMembers?: number;
}) {
  return prisma.team.create({
    data: {
      name: data.name,
      eventId: data.eventId ?? null,
      description: data.description ?? null,
      leaderId: data.leaderId,
      minMembers: data.minMembers ?? 2,
      maxMembers: data.maxMembers ?? 6,
      members: {
        create: { studentId: data.leaderId },
      },
    },
    include: {
      event: true,
      members: { include: { student: true } },
      projects: true,
    },
  });
}

export async function updateTeamRecord(
  id: string,
  data: {
    name?: string;
    description?: string | null;
    eventId?: string | null;
    minMembers?: number;
    maxMembers?: number;
    status?: 'FORMING' | 'ACTIVE' | 'COMPLETE' | 'REJECTED';
  }
) {
  return prisma.team.update({
    where: { id },
    data,
    include: {
      event: true,
      members: {
        include: {
          student: {
            select: { id: true, name: true, rollNo: true, year: true, section: true, status: true },
          },
        },
        orderBy: { joinedAt: 'asc' },
      },
      projects: {
        select: {
          id: true,
          title: true,
          description: true,
          technologies: true,
          githubUrl: true,
          driveVideoUrl: true,
          status: true,
          isPublic: true,
          studentId: true,
          createdAt: true,
        },
      },
    },
  });
}

export async function findTeamWithMembers(id: string) {
  return prisma.team.findUnique({
    where: { id },
    include: { members: { select: { studentId: true } } },
  });
}

export async function removeTeamMemberByStudentTransaction(
  teamId: string,
  studentId: string,
  eventId?: string | null
) {
  const ops: any[] = [
    prisma.teamMember.deleteMany({
      where: { teamId, studentId },
    }),
    prisma.eventRegistration.updateMany({
      where: {
        teamId,
        studentId,
        ...(eventId ? { eventId } : {}),
      },
      data: { teamId: null },
    }),
  ];
  return prisma.$transaction(ops);
}

export async function deleteTeamTransaction(teamId: string) {
  const ops: any[] = [];
  if ((prisma as any).project?.updateMany) {
    ops.push(
      prisma.project.updateMany({
        where: { teamId },
        data: { teamId: null },
      })
    );
  }
  ops.push(
    prisma.eventRegistration.updateMany({
      where: { teamId },
      data: { teamId: null },
    }),
    prisma.teamInvitation.deleteMany({ where: { teamId } }),
    prisma.teamMember.deleteMany({ where: { teamId } }),
    prisma.team.delete({ where: { id: teamId } })
  );
  return prisma.$transaction(ops);
}

// --- Live Intro Studio Onboarding Operations ---

export async function findStudentOnboardingDetails(studentId: string) {
  return prisma.student.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      rollNo: true,
      name: true,
      email: true,
      year: true,
      section: true,
      branch: true,
      onboardingStatus: true,
      onboardingStep: true,
      onboardingCompletedAt: true,
      onboardingDismissedAt: true,
      focusIntent: true,
      createdAt: true,
      profile: {
        select: {
          id: true,
          biography: true,
          photoDriveId: true,
          photoUrl: true,
          photoOffsetX: true,
          photoOffsetY: true,
          photoZoom: true,
          githubUrl: true,
          linkedinUrl: true,
          codechefUrl: true,
          leetcodeUrl: true,
          hackerrankUrl: true,
          codeforcesUrl: true,
          portfolioUrl: true,
          isPublic: true,
          skills: {
            select: {
              skill: {
                select: { id: true, name: true, category: true },
              },
            },
          },
        },
      },
      githubAccount: {
        select: {
          id: true,
          login: true,
          syncStatus: true,
        },
      },
      githubRepos: {
        where: { removedFromGithub: false },
        orderBy: [{ isShowcased: 'desc' }, { stars: 'desc' }, { pushedAt: 'desc' }],
        take: 20,
        select: {
          id: true,
          name: true,
          fullName: true,
          description: true,
          readmeExcerpt: true,
          primaryLanguage: true,
          stars: true,
          isShowcased: true,
          htmlUrl: true,
        },
      },
      githubSkills: {
        orderBy: [{ repoCount: 'desc' }, { totalBytes: 'desc' }],
        select: {
          skillId: true,
          repoCount: true,
          skill: {
            select: { id: true, name: true, category: true },
          },
        },
      },
      codechefAccount: {
        select: {
          id: true,
          handle: true,
          verified: true,
          currentRating: true,
          stars: true,
          totalSolved: true,
        },
      },
      resumes: {
        orderBy: { submittedAt: 'desc' },
        take: 1,
        select: {
          id: true,
          status: true,
          driveFileId: true,
        },
      },
      introVideos: {
        orderBy: { submittedAt: 'desc' },
        take: 1,
        select: {
          id: true,
          status: true,
          isPublic: true,
        },
      },
    },
  });
}

export async function findAllActiveSkillsForOnboarding() {
  return prisma.skill.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, category: true },
  });
}

export async function findAllSkillSourceMapsForOnboarding() {
  return prisma.skillSourceMap.findMany({
    select: {
      sourceKey: true,
      skill: { select: { name: true } },
    },
  });
}

export async function findRecommendedCoursesForOnboarding(studentId: string) {
  const [courses, enrollments] = await Promise.all([
    prisma.course.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
      take: 12,
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        level: true,
      },
    }),
    prisma.enrollment.findMany({
      where: { studentId },
      select: { courseId: true },
    }),
  ]);

  const enrolledSet = new Set(enrollments.map((e) => e.courseId));
  const unenrolled = courses.filter((c) => !enrolledSet.has(c.id));
  const enrolled = courses.filter((c) => enrolledSet.has(c.id));
  return [...unenrolled, ...enrolled].slice(0, 6);
}

export async function updateStudentOnboardingProgress(
  studentId: string,
  data: {
    onboardingStep?: number;
    onboardingStatus?: OnboardingStatus;
    onboardingCompletedAt?: Date | null;
    onboardingDismissedAt?: Date | null;
    focusIntent?: string | null;
  }
) {
  return prisma.student.update({
    where: { id: studentId },
    data,
    select: {
      id: true,
      onboardingStatus: true,
      onboardingStep: true,
      onboardingCompletedAt: true,
      onboardingDismissedAt: true,
      focusIntent: true,
    },
  });
}

export interface ApplyOnboardingDraftRepoPayload {
  biography?: string;
  links: Partial<
    Record<
      | 'githubUrl'
      | 'linkedinUrl'
      | 'leetcodeUrl'
      | 'codechefUrl'
      | 'hackerrankUrl'
      | 'codeforcesUrl'
      | 'portfolioUrl',
      string
    >
  >;
  isPublic?: boolean;
  focusIntent?: string | null;
  skillIds?: string[];
  featuredRepoIds?: string[];
}

export async function applyOnboardingDraftTransaction(
  studentId: string,
  payload: ApplyOnboardingDraftRepoPayload
) {
  return prisma.$transaction(async (tx) => {
    const updateProfileData: Prisma.StudentProfileUncheckedUpdateInput = {};
    const createProfileData: Prisma.StudentProfileUncheckedCreateInput = {
      studentId,
      isPublic: payload.isPublic ?? true,
    };

    if (payload.biography !== undefined) {
      updateProfileData.biography = payload.biography;
      createProfileData.biography = payload.biography;
    }
    if (payload.isPublic !== undefined) {
      updateProfileData.isPublic = payload.isPublic;
      createProfileData.isPublic = payload.isPublic;
    }
    for (const [key, val] of Object.entries(payload.links)) {
      if (val !== undefined) {
        (updateProfileData as Record<string, unknown>)[key] = val;
        (createProfileData as Record<string, unknown>)[key] = val;
      }
    }

    const profile = await tx.studentProfile.upsert({
      where: { studentId },
      update: updateProfileData,
      create: createProfileData,
      select: { id: true },
    });

    if (payload.skillIds !== undefined) {
      if (payload.skillIds.length > 0) {
        const existingSkills = await tx.skill.findMany({
          where: { id: { in: payload.skillIds }, isActive: true },
          select: { id: true },
        });
        const existingSet = new Set(existingSkills.map((s) => s.id));
        const invalidIds = payload.skillIds.filter((id) => !existingSet.has(id));
        if (invalidIds.length > 0) {
          throw new AppError(
            ONBOARDING_INVALID_SKILLS,
            'One or more selected skills do not exist or are inactive.',
            400,
            'students.repository:applyOnboardingDraftTransaction',
            [{ field: 'skillIds', message: 'One or more selected skills are invalid.' }]
          );
        }
      }

      await tx.studentSkill.deleteMany({ where: { profileId: profile.id } });
      if (payload.skillIds.length > 0) {
        await tx.studentSkill.createMany({
          data: payload.skillIds.map((skillId) => ({ profileId: profile.id, skillId })),
          skipDuplicates: true,
        });
      }
    }

    if (payload.focusIntent !== undefined) {
      await tx.student.update({
        where: { id: studentId },
        data: { focusIntent: payload.focusIntent },
        select: { id: true },
      });
    }

    if (payload.featuredRepoIds !== undefined) {
      if (payload.featuredRepoIds.length > 0) {
        const ownedRepos = await tx.githubRepo.findMany({
          where: {
            id: { in: payload.featuredRepoIds },
            studentId,
            removedFromGithub: false,
          },
          select: { id: true },
        });
        if (ownedRepos.length !== payload.featuredRepoIds.length) {
          throw new AppError(
            'INVALID_REPOSITORIES',
            'One or more selected repositories do not exist or belong to another student.',
            400,
            'students.repository:applyOnboardingDraftTransaction',
            [{ field: 'featuredRepoIds', message: 'Contains invalid repository IDs.' }]
          );
        }
      }

      await tx.githubRepo.updateMany({
        where: { studentId },
        data: { isShowcased: false, showcaseRank: null },
      });

      for (let i = 0; i < payload.featuredRepoIds.length; i += 1) {
        await tx.githubRepo.update({
          where: { id: payload.featuredRepoIds[i] },
          data: { isShowcased: true, showcaseRank: i + 1 },
        });
      }
    }

    return profile;
  });
}


