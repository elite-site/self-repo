import { prisma } from '../../infrastructure/prisma';
import { env } from '../../config/env';
import type { ResumeJobStatus, Prisma } from '@prisma/client';
import type { ResumePrefillSources } from './prefill';

export interface ResumeJobRow {
  id: string;
  studentId: string;
  status: ResumeJobStatus;
  template: string;
  data: unknown;
  filePath: string | null;
  errorSummary: string | null;
  attempt: number;
  maxAttempts: number;
  retryAt: Date | null;
  emailedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// --- Drafts (one row per student per step) ----------------------------------

export async function upsertResumeDraft(studentId: string, step: number, data: unknown) {
  return prisma.resumeDraft.upsert({
    where: { studentId_step: { studentId, step } },
    update: { data: data as Prisma.InputJsonValue },
    create: { studentId, step, data: data as Prisma.InputJsonValue },
  });
}

export async function findResumeDraft(studentId: string, step: number) {
  return prisma.resumeDraft.findUnique({
    where: { studentId_step: { studentId, step } },
  });
}

export async function listResumeDrafts(studentId: string) {
  return prisma.resumeDraft.findMany({
    where: { studentId },
    orderBy: { step: 'asc' },
  });
}

// --- Jobs -------------------------------------------------------------------

export async function createResumeJob(studentId: string, template: string, data: unknown) {
  return prisma.resumeJob.create({
    data: { studentId, template, status: 'QUEUED', data: data as Prisma.InputJsonValue },
  });
}

export async function findResumeJobById(id: string) {
  return prisma.resumeJob.findUnique({ where: { id } });
}

export async function findResumeJobByIdAndStudent(id: string, studentId: string) {
  return prisma.resumeJob.findFirst({ where: { id, studentId } });
}

/**
 * Atomically claim the next queued job using SELECT ... FOR UPDATE SKIP LOCKED,
 * so multiple worker processes can run safely side by side.
 */
export async function claimQueuedJob(): Promise<ResumeJobRow | null> {
  const rows = await prisma.$queryRawUnsafe<ResumeJobRow[]>(
    `
    UPDATE "ResumeJob"
    SET status = 'RENDERING'::"ResumeJobStatus", "updatedAt" = now()
    WHERE id = (
      SELECT id FROM "ResumeJob"
      WHERE status = 'QUEUED'::"ResumeJobStatus"
        AND ("retryAt" IS NULL OR "retryAt" <= now())
      ORDER BY "createdAt" ASC
      LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    RETURNING id, "studentId", status, template, data, "filePath", "errorSummary",
              attempt, "maxAttempts", "retryAt", "emailedAt", "createdAt", "updatedAt"
    `,
  );
  return rows[0] ?? null;
}

export async function updateResumeJob(
  id: string,
  data: {
    status?: ResumeJobStatus;
    filePath?: string | null;
    errorSummary?: string | null;
    attempt?: number;
    retryAt?: Date | null;
    emailedAt?: Date | null;
    adoptedAt?: Date | null;
    discardedAt?: Date | null;
  },
) {
  return prisma.resumeJob.update({ where: { id }, data });
}

export async function markResumeJobEmailed(id: string) {
  return prisma.resumeJob.update({
    where: { id },
    data: { emailedAt: new Date() },
  });
}

/** Number of queued jobs created before the given job (for queue position). */
export async function countQueuedBefore(id: string) {
  const job = await prisma.resumeJob.findUnique({ where: { id } });
  if (!job) return 0;
  return prisma.resumeJob.count({
    where: { status: 'QUEUED', createdAt: { lt: job.createdAt } },
  });
}

export async function countQueuedTotal() {
  return prisma.resumeJob.count({ where: { status: 'QUEUED' } });
}

/** Jobs created today for a student (rate-limit window). */
export async function countJobsToday(studentId: string) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return prisma.resumeJob.count({
    where: { studentId, createdAt: { gte: start } },
  });
}

export async function listResumeJobsForAdmin(limit = 50) {
  return prisma.resumeJob.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      studentId: true,
      status: true,
      template: true,
      attempt: true,
      maxAttempts: true,
      retryAt: true,
      emailedAt: true,
      adoptedAt: true,
      discardedAt: true,
      errorSummary: true,
      createdAt: true,
      updatedAt: true,
      student: { select: { name: true, rollNo: true, email: true } },
    },
  });
}

/** Max retries configured for backoff (parsed from env: 30,120,600). */
export function resumeRetryBackoffSec(): number[] {
  return env.RESUME_RETRY_BACKOFF_SEC
    .split(',')
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n));
}

// --- Prefill Sources --------------------------------------------------------

export async function findResumePrefillSources(
  studentId: string,
): Promise<ResumePrefillSources | null> {
  const [
    student,
    achievements,
    certificates,
    projects,
    githubRepos,
    githubSkills,
    institutionSetting,
  ] = await Promise.all([
    prisma.student.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        rollNo: true,
        email: true,
        name: true,
        year: true,
        semester: true,
        branch: true,
        profile: {
          select: {
            biography: true,
            photoUrl: true,
            githubUrl: true,
            linkedinUrl: true,
            leetcodeUrl: true,
            codechefUrl: true,
            hackerrankUrl: true,
            codeforcesUrl: true,
            portfolioUrl: true,
            skills: {
              select: {
                skill: { select: { name: true, category: true } },
              },
            },
          },
        },
        githubAccount: { select: { login: true } },
        codechefAccount: {
          select: {
            handle: true,
            verified: true,
            currentRating: true,
            stars: true,
          },
        },
      },
    }),
    prisma.achievement.findMany({
      where: { studentId },
      orderBy: [{ achievedAt: 'desc' }, { createdAt: 'desc' }],
      take: 100,
      select: {
        id: true,
        title: true,
        description: true,
        organization: true,
        achievedAt: true,
        createdAt: true,
        proofUrl: true,
        status: true,
        category: { select: { name: true } },
      },
    }),
    prisma.certificate.findMany({
      where: { studentId },
      orderBy: [{ issuedAt: 'desc' }, { createdAt: 'desc' }],
      take: 100,
      select: {
        id: true,
        title: true,
        issuer: true,
        issuedAt: true,
        createdAt: true,
        status: true,
      },
    }),
    prisma.project.findMany({
      where: {
        OR: [
          { studentId },
          { team: { members: { some: { studentId } } } },
        ],
      },
      orderBy: { displayOrder: 'asc' },
      take: 50,
      select: {
        id: true,
        title: true,
        description: true,
        technologies: true,
        githubUrl: true,
        createdAt: true,
        team: { select: { name: true } },
      },
    }),
    prisma.githubRepo.findMany({
      where: { studentId, isShowcased: true, removedFromGithub: false },
      orderBy: { showcaseRank: 'asc' },
      take: 20,
      select: {
        id: true,
        name: true,
        description: true,
        readmeExcerpt: true,
        htmlUrl: true,
        primaryLanguage: true,
        topics: true,
        githubCreatedAt: true,
        pushedAt: true,
      },
    }),
    prisma.githubStudentSkill.findMany({
      where: { studentId },
      include: { skill: { select: { name: true, category: true } } },
      orderBy: [{ repoCount: 'desc' }, { totalBytes: 'desc' }],
      take: 50,
    }),
    prisma.portalSettings.findUnique({
      where: { key: 'institution_name' },
      select: { value: true },
    }),
  ]);

  if (!student) return null;

  return {
    student,
    achievements,
    certificates,
    projects,
    githubRepos,
    githubSkills,
    institutionName: institutionSetting?.value ?? null,
  };
}
