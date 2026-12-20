import * as repo from '../students.repository';
import { EXCLUDE_INTERNAL_EVENT } from '../../../config/constants';
import { isTestEnv } from '../../../config/env';
import { onPrismaModelMutation } from '../../../infrastructure/prismaMutationHook';
import { AppError } from '../../../utils/appError';
import { logger } from '../../../utils/logger';
import { TtlCache } from '../../../utils/ttlCache';

const DASHBOARD_CACHE_TTL_MS = 15_000;
const DASHBOARD_CACHE_MAX_ENTRIES = 500;
const dashboardCache = new TtlCache<Awaited<ReturnType<typeof loadStudentDashboardData>>>(
  DASHBOARD_CACHE_TTL_MS,
  DASHBOARD_CACHE_MAX_ENTRIES,
);

export function clearDashboardCache(): void {
  dashboardCache.clear();
}

if (typeof onPrismaModelMutation === 'function') {
  onPrismaModelMutation(
    ['Event', 'VotingCampaign'],
    clearDashboardCache,
  );
}

export async function getStudentDashboardData(studentId: string, rollNo?: string) {
  if (isTestEnv()) {
    return loadStudentDashboardData(studentId, rollNo);
  }
  return dashboardCache.wrap(`${studentId}:${rollNo || ''}`, () =>
    loadStudentDashboardData(studentId, rollNo),
  );
}

async function loadStudentDashboardData(studentId: string, rollNo?: string) {
  try {
    const [
      student,
      events,
      registrations,
      votingCampaigns,
      notificationsPlusOne,
      learningStats,
    ] = await Promise.all([
      repo.findStudentDashboardDetails(studentId),
      repo.findOpenEventsForDashboard(EXCLUDE_INTERNAL_EVENT),
      repo.findStudentRegistrations(studentId),
      repo.findActiveVotingCampaigns(),
      repo.findDashboardNotifications(studentId, 9),
      repo.findStudentLearningStats(studentId),
    ]);

    if (!student) {
      throw new AppError('NOT_FOUND', 'Student not found', 404, 'dashboard.service:getStudentDashboardData');
    }

    const photoUrl = (student.profile?.photoDriveId || student.profile?.photoUrl)
      ? `/api/public/media/photo/${student.profile?.id || student.id}`
      : null;

    const introVideo = student.introVideos?.[0] || null;
    const effectiveRollNo = rollNo || student.rollNo;
    const needsLegacySubmission = Boolean(effectiveRollNo && (!introVideo || !introVideo.submittedAt));
    const needsFullUnreadCount = notificationsPlusOne.length > 8;

    const [effectiveSubmission, unreadNotificationsCount, githubStats] = await Promise.all([
      needsLegacySubmission ? repo.findSubmissionReview(effectiveRollNo) : Promise.resolve(null),
      needsFullUnreadCount
        ? repo.countUnreadNotifications(studentId)
        : Promise.resolve(notificationsPlusOne.length),
      student.githubAccount
        ? repo.findStudentGithubStats(studentId)
        : Promise.resolve({ totalCommits: 0, streakDays: 0, lastCommitAt: null }),
    ]);

    const notifications = needsFullUnreadCount
      ? notificationsPlusOne.slice(0, 8)
      : notificationsPlusOne;

    const resume = student.resumes?.[0] || null;
    const portfolioCounts = (student as any)._count || { projects: 0, achievements: 0, certificates: 0 };

    const video = introVideo
      ? { status: introVideo.status }
      : effectiveSubmission
      ? { status: effectiveSubmission.status }
      : null;

    const profile = {
      name: student.name,
      year: student.year,
      rollNo: student.rollNo,
      photoUrl,
      bio: student.profile?.biography || null,
      biography: student.profile?.biography || null,
      skills: (student.profile?.skills || []).map((s: any) => s.skill.name),
      video,
      submission: effectiveSubmission?.submittedAt
        ? { submittedAt: effectiveSubmission.submittedAt }
        : introVideo?.submittedAt
        ? { submittedAt: introVideo.submittedAt }
        : null,
    };

    return {
      profile,
      counts: {
        projects: portfolioCounts.projects,
        achievements: portfolioCounts.achievements,
        certificates: portfolioCounts.certificates,
      },
      resume: {
        exists: Boolean(resume?.id || resume?.driveFileId),
        status: resume?.status || null,
      },
      events: events.map((e) => ({
        id: e.id,
        title: e.name,
        type: e.type,
        date: (e.eventDate || e.createdAt).toISOString(),
        eligibility: `Year ${e.year || 'All'}`,
      })),
      registrations,
      votingCampaigns,
      notifications: notifications.map((n) => ({
        ...n,
        isRead: n.status === 'READ',
      })),
      unreadNotificationsCount,
      learning: {
        activeCount: learningStats.activeCount,
        completedCount: learningStats.completedCount,
        totalCount: learningStats.totalCount,
      },
      github: {
        connected: Boolean(student.githubAccount),
        reminderSnoozedUntil: student.githubReminderSnoozedUntil,
        streakDays: student.githubAccount ? githubStats.streakDays : 0,
        totalCommits: student.githubAccount ? githubStats.totalCommits : 0,
        lastCommitAt: student.githubAccount ? githubStats.lastCommitAt : null,
      },
      codechef: student.codechefAccount ? {
        connected: true,
        verified: student.codechefAccount.verified,
        handle: student.codechefAccount.handle,
        currentRating: student.codechefAccount.currentRating ? Math.round(student.codechefAccount.currentRating) : null,
        stars: student.codechefAccount.stars,
        totalSolved: student.codechefAccount.totalSolved,
      } : null,
    };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    logger.error(`[dashboard.service:getStudentDashboardData] studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500, 'dashboard.service:getStudentDashboardData');
  }
}
