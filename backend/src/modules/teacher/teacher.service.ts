import type { Prisma } from '@prisma/client';
import { prisma } from '../../infrastructure/prisma';
import { buildMediaVersionToken } from '../public';
import { buildAdminModerationMediaUrl, type AdminJwtPayload } from '../../middleware/auth';
import { sendEmail, escapeHtml } from '../email';
import { deliverAnnouncementNotifications } from '../announcements';
import {
  getUnifiedModerationItems,
  applyModerationDecision,
} from '../moderation';
import { ActivityService } from '../admin';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../utils/appError';
import { logger } from '../../utils/logger';
import { TtlCache } from '../../utils/ttlCache';
import { onPrismaModelMutation } from '../../infrastructure/prismaMutationHook';
import { csvCell } from './teacher.schemas';
import * as repo from './teacher.repository';
import type {
  TeacherModerationDecision,
  TeacherModerationEntityType,
  TeacherSessionInfo,
  TeacherStudentsQuery,
} from './teacher.types';

const LOCKED_CONTENT_STATUSES = new Set(['APPROVED', 'REJECTED', 'CHANGES_REQUESTED', 'HIDDEN']);
const LOCKED_SUBMISSION_STATUSES = new Set(['REVIEWED', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED']);

function isDecidedStatus(type: TeacherModerationEntityType, status?: string | null): boolean {
  if (!status) return false;
  const upper = status.toUpperCase();
  if (type === 'submissions') return LOCKED_SUBMISSION_STATUSES.has(upper);
  return LOCKED_CONTENT_STATUSES.has(upper);
}

function actorDisplayName(actor: AdminJwtPayload): string {
  return actor.username || actor.email || 'Teacher';
}

function assertCreatorOwnership(createdByAdminId: string | null | undefined, actor: AdminJwtPayload, resourceLabel: string): void {
  if (actor.role === 'ADMIN' || actor.role === 'SUPER_ADMIN') {
    return;
  }
  if (!createdByAdminId || createdByAdminId !== actor.userId) {
    throw new ForbiddenError(`Only the creator or an administrator can modify this ${resourceLabel}.`);
  }
}

async function notifyCreatorEmail(
  creatorAdminId: string | null | undefined,
  subject: string,
  bodyLines: string[],
): Promise<void> {
  if (!creatorAdminId) return;
  try {
    const teacher = await repo.findTeacherById(creatorAdminId);
    const to = teacher?.email?.trim();
    if (!to) return;

    const text = bodyLines.join('\n\n');
    const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:14px;line-height:1.6;color:#111827;max-width:600px;margin:0 auto;padding:24px">${bodyLines
      .map((line) => `<p style="margin:0 0 12px">${escapeHtml(line)}</p>`)
      .join('')}</div>`;

    await sendEmail({ to, subject, text, html });
  } catch (err) {
    logger.warn('Failed to send teacher lifecycle email notification', {
      creatorAdminId,
      subject,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function getTeacherProfile(actor: AdminJwtPayload): Promise<TeacherSessionInfo> {
  const record = await repo.findTeacherById(actor.userId);
  if (!record) throw new NotFoundError('Teacher account not found.');
  return {
    id: record.id,
    username: record.username,
    email: record.email,
    role: 'TEACHER',
    assignedYear: record.assignedYear,
    assignedSection: record.assignedSection,
  };
}

function buildTeacherStudentWhere(
  teacher: { assignedYear: number | null; assignedSection: string | null },
  query: Omit<TeacherStudentsQuery, 'page' | 'limit'>,
): { where: Prisma.StudentWhereInput; effectiveScope: 'class' | 'all' } {
  const where: Prisma.StudentWhereInput = {};
  const hasAssignedClass = teacher.assignedYear !== null || Boolean(teacher.assignedSection);
  const requestedScope = query.scope ?? (hasAssignedClass ? 'class' : 'all');
  const effectiveScope: 'class' | 'all' = requestedScope === 'class' && hasAssignedClass ? 'class' : 'all';

  if (effectiveScope === 'class') {
    if (teacher.assignedYear !== null) where.year = teacher.assignedYear;
    if (teacher.assignedSection) where.section = teacher.assignedSection;
  } else {
    if (query.year !== null && query.year !== undefined) where.year = query.year;
    if (query.section) where.section = query.section.toUpperCase();
  }

  if (query.uploaded === 'yes') {
    where.introVideos = { some: { isActive: true } };
  } else if (query.uploaded === 'no') {
    where.introVideos = { none: { isActive: true } };
  }

  if (query.search?.trim()) {
    const q = query.search.trim();
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { rollNo: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
    ];
  }

  return { where, effectiveScope };
}

export async function listTeacherStudents(actor: AdminJwtPayload, query: TeacherStudentsQuery) {
  const teacher = await repo.findTeacherById(actor.userId);
  if (!teacher) throw new NotFoundError('Teacher account not found.');

  const { where, effectiveScope } = buildTeacherStudentWhere(teacher, query);
  const skip = (query.page - 1) * query.limit;
  const { total, students } = await repo.findStudentsForTeacher(where, skip, query.limit);

  const data = students.map((s) => {
    const video = s.introVideos[0] ?? null;
    const resume = s.resumes[0] ?? null;
    const hasPhoto = Boolean(s.profile?.photoDriveId || s.profile?.photoUrl);
    return {
      id: s.id,
      rollNo: s.rollNo,
      name: s.name,
      email: s.email, // phone numbers intentionally never selected or returned
      year: s.year,
      section: s.section,
      branch: s.branch,
      status: s.status,
      headline: s.profile?.biography ?? null,
      photoUrl: hasPhoto ? `/api/public/media/photo/${s.profile?.id || s.id}` : null,
      hasVideo: Boolean(video),
      videoStatus: video?.status ?? null,
      hasResume: Boolean(resume),
      resumeStatus: resume?.status ?? null,
      projectCount: s._count.projects,
      achievementCount: s._count.achievements,
      certificateCount: s._count.certificates,
    };
  });

  return {
    scope: effectiveScope,
    assignedClass: {
      year: teacher.assignedYear,
      section: teacher.assignedSection,
    },
    data,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
    updatedAt: new Date().toISOString(),
  };
}

export async function exportTeacherStudentsCsv(
  actor: AdminJwtPayload,
  query: Omit<TeacherStudentsQuery, 'page' | 'limit'>,
): Promise<{ filename: string; csv: string }> {
  const teacher = await repo.findTeacherById(actor.userId);
  if (!teacher) throw new NotFoundError('Teacher account not found.');

  const { where, effectiveScope } = buildTeacherStudentWhere(teacher, query);
  const { students } = await repo.findStudentsForTeacher(where, 0, 2000);

  // Phone numbers are strictly excluded from teacher exports.
  const headers = ['Roll No', 'Name', 'Email', 'Year', 'Section', 'Branch', 'Video Status', 'Resume Status', 'Projects', 'Achievements', 'Certificates'];
  const rows = students.map((s) => [
    csvCell(s.rollNo),
    csvCell(s.name),
    csvCell(s.email ?? ''),
    csvCell(s.year),
    csvCell(s.section),
    csvCell(s.branch),
    csvCell(s.introVideos[0]?.status ?? 'NONE'),
    csvCell(s.resumes[0]?.status ?? 'NONE'),
    csvCell(s._count.projects),
    csvCell(s._count.achievements),
    csvCell(s._count.certificates),
  ].join(','));

  const suffix = effectiveScope === 'class' && teacher.assignedYear
    ? `y${teacher.assignedYear}${teacher.assignedSection ? `-${teacher.assignedSection}` : ''}`
    : 'filtered';

  return {
    filename: `students-${suffix}.csv`,
    csv: [headers.map(csvCell).join(','), ...rows].join('\r\n'),
  };
}

export async function getTeacherStudentDetail(id: string) {
  const student = await repo.findStudentDetailForTeacher(id);
  if (!student) throw new NotFoundError('Student not found.');

  const submissions = await repo.findSubmissionsForTeacherByRoll(student.rollNo);

  const introVideos = student.introVideos.map((v) => {
    const { driveFileId, ...rest } = v;
    const trimmed = driveFileId?.trim() || null;
    return {
      ...rest,
      streamUrl: trimmed ? buildAdminModerationMediaUrl('videos', v.id) : null,
      thumbnailUrl: trimmed
        ? `/api/public/media/thumbnail/video/${v.id}?v=${encodeURIComponent(buildMediaVersionToken(trimmed))}`
        : null,
    };
  });

  const resumes = student.resumes.map((r) => {
    const { driveFileId, ...rest } = r;
    const trimmed = driveFileId?.trim() || null;
    return {
      ...rest,
      fileUrl: trimmed ? buildAdminModerationMediaUrl('resumes', r.id) : null,
      thumbnailUrl: trimmed
        ? `/api/public/media/thumbnail/resume/${r.id}?v=${encodeURIComponent(buildMediaVersionToken(trimmed))}`
        : null,
    };
  });

  const achievements = student.achievements.map((a) => {
    const { proofDriveId, ...rest } = a;
    const trimmed = proofDriveId?.trim() || null;
    return {
      ...rest,
      proofUrl: a.proofUrl || (trimmed ? buildAdminModerationMediaUrl('achievements', a.id) : null),
      thumbnailUrl: trimmed
        ? `/api/public/media/thumbnail/achievement/${a.id}?v=${encodeURIComponent(buildMediaVersionToken(trimmed))}`
        : null,
    };
  });

  const certificates = student.certificates.map((c) => {
    const { fileDriveId, ...rest } = c;
    const trimmed = fileDriveId?.trim() || null;
    return {
      ...rest,
      fileUrl: trimmed ? buildAdminModerationMediaUrl('certificates', c.id) : null,
      thumbnailUrl: trimmed
        ? `/api/public/media/thumbnail/certificate/${c.id}?v=${encodeURIComponent(buildMediaVersionToken(trimmed))}`
        : null,
    };
  });

  const hasPhoto = Boolean(student.profile?.photoDriveId || student.profile?.photoUrl);

  return {
    id: student.id,
    rollNo: student.rollNo,
    name: student.name,
    email: student.email, // phone number intentionally omitted
    year: student.year,
    section: student.section,
    branch: student.branch,
    status: student.status,
    profile: student.profile
      ? {
          id: student.profile.id,
          headline: student.profile.specialQualities,
          bio: student.profile.biography,
          linkedinUrl: student.profile.linkedinUrl,
          githubUrl: student.profile.githubUrl,
          portfolioUrl: student.profile.portfolioUrl,
          photoUrl: hasPhoto ? `/api/public/media/photo/${student.profile.id || student.id}` : null,
          skills: student.profile.skills.map((sk) => sk.skill.name),
        }
      : null,
    introVideos,
    resumes,
    projects: student.projects,
    achievements,
    certificates,
    submissions: submissions.map(({ videoDriveId, ...sub }) => ({
      ...sub,
      hasVideo: Boolean(videoDriveId),
    })),
    // Read-only integration summaries with lastSyncedAt (no resync action).
    integrations: {
      github: student.githubAccount
        ? {
            login: student.githubAccount.login,
            avatarUrl: student.githubAccount.avatarUrl,
            syncStatus: student.githubAccount.syncStatus,
            lastSyncedAt: student.githubAccount.lastSyncedAt,
            showcasedRepos: student.githubRepos,
          }
        : null,
      leetcode: student.leetcodeAccount
        ? {
            ...student.leetcodeAccount,
          }
        : null,
      codechef: student.codechefAccount
        ? {
            ...student.codechefAccount,
          }
        : null,
    },
    updatedAt: new Date().toISOString(),
  };
}

export async function listTeacherModeration(
  type: string = 'all',
  status: string = 'ALL',
  pagination?: { page?: number; limit?: number },
) {
  const result = (await getUnifiedModerationItems(type, status)) as {
    items?: Array<{ id: string; type?: string; itemType?: string; status?: string }>;
  };
  const allItems = Array.isArray(result?.items) ? result.items : [];
  const total = allItems.length;
  const page = Math.max(1, Math.floor(pagination?.page || 1));
  const limit = Math.min(200, Math.max(1, Math.floor(pagination?.limit || 50)));
  const start = (page - 1) * limit;
  const items = allItems.slice(start, start + limit);

  const pairs = items.map((item) => ({
    entityType: String(item.type || item.itemType || 'videos'),
    entityId: item.id,
  }));
  const remarks = pairs.length ? await repo.findRemarksForEntities(pairs) : [];
  const remarkMap = new Map<string, typeof remarks>();
  for (const r of remarks) {
    const key = `${r.entityType}:${r.entityId}`;
    const list = remarkMap.get(key) ?? [];
    list.push(r);
    remarkMap.set(key, list);
  }

  return {
    items: items.map((item) => {
      const entityType = (item.type || 'videos') as TeacherModerationEntityType;
      return {
        ...item,
        isLocked: isDecidedStatus(entityType, item.status),
        remarks: remarkMap.get(`${entityType}:${item.id}`) ?? [],
      };
    }),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    updatedAt: new Date().toISOString(),
  };
}

export async function decideModerationAsTeacher(
  actor: AdminJwtPayload,
  type: TeacherModerationEntityType,
  id: string,
  action: TeacherModerationDecision,
  note?: string,
  publish?: boolean,
) {
  if ((action === 'reject' || action === 'request-changes') && !note?.trim()) {
    throw new ValidationError('A reason is required when rejecting or requesting changes.', [
      { field: 'note', message: 'Provide a reason.' },
    ]);
  }

  const existing = await repo.findModerationItemStatus(type, id);
  if (!existing) throw new NotFoundError('Moderation item not found.');

  if (isDecidedStatus(type, existing.status)) {
    throw new ForbiddenError('This item already has a decision. Only ADMIN or SUPER_ADMIN can change it.');
  }

  const reviewer = actorDisplayName(actor);
  if (action === 'request-changes') {
    if (type === 'submissions') {
      throw new ValidationError('Use video review flow to request changes on submissions.');
    }
    return applyModerationDecision(type, id, 'CHANGES_REQUESTED', { note: note?.trim(), reviewer });
  }

  if (type === 'submissions') {
    if (action === 'hide') {
      throw new ValidationError('Submissions cannot be hidden. Use approve or reject instead.');
    }
    const status = action === 'approve' ? 'REVIEWED' : 'REJECTED';
    const claimed = await prisma.submission.updateMany({
      where: {
        id,
        status: { notIn: Array.from(LOCKED_SUBMISSION_STATUSES) as any },
      },
      data: {
        status,
        reviewText: note?.trim() ?? null,
        reviewedBy: reviewer,
        reviewedAt: new Date(),
      },
    });
    if (claimed.count === 0) {
      throw new ForbiddenError('This item already has a decision. Only ADMIN or SUPER_ADMIN can change it.');
    }
    return prisma.submission.findUnique({ where: { id } });
  }

  const decisionMap = {
    approve: 'APPROVED',
    reject: 'REJECTED',
    hide: 'HIDDEN',
  } as const;

  return applyModerationDecision(type, id, decisionMap[action], {
    note: note?.trim(),
    publish,
    reviewer,
  });
}

export async function rateSubmissionAsTeacher(
  actor: AdminJwtPayload,
  id: string,
  rating: 'GOOD' | 'AVERAGE' | 'POOR',
) {
  const existing = await repo.findModerationItemStatus('submissions', id);
  if (!existing) throw new NotFoundError('Submission not found.');

  if (isDecidedStatus('submissions', existing.status)) {
    throw new ForbiddenError('This submission already has a decision. Only ADMIN or SUPER_ADMIN can change its rating.');
  }

  const claimed = await prisma.submission.updateMany({
    where: {
      id,
      status: { notIn: Array.from(LOCKED_SUBMISSION_STATUSES) as any },
    },
    data: {
      rating,
      reviewedBy: actorDisplayName(actor),
      reviewedAt: new Date(),
    },
  });
  if (claimed.count === 0) {
    throw new ForbiddenError('This submission already has a decision. Only ADMIN or SUPER_ADMIN can change its rating.');
  }
  return prisma.submission.findUnique({ where: { id } });
}

export async function addTeacherRemark(
  actor: AdminJwtPayload,
  entityType: TeacherModerationEntityType,
  entityId: string,
  note: string,
) {
  const existing = await repo.findModerationItemStatus(entityType, entityId);
  if (!existing) throw new NotFoundError('Item not found.');

  return repo.createReviewRemark({
    entityType,
    entityId,
    authorId: actor.userId,
    authorName: actorDisplayName(actor),
    note: note.trim(),
  });
}

function formatTeacherCampaign(
  c: Awaited<ReturnType<typeof repo.findTeacherCampaigns>>[number],
  studentMap: Map<string, { id: string; name: string; rollNo: string; year: number; section: string; branch: string }>,
  actor: AdminJwtPayload,
) {
  const isOwner = Boolean(c.createdByAdminId && c.createdByAdminId === actor.userId);
  const canManage = isOwner || actor.role === 'ADMIN' || actor.role === 'SUPER_ADMIN';
  const totalVotes = c._count.votes;
  const isEnded = c.status === 'CLOSED' || c.status === 'FINALIZED';
  const canSeeResults = canManage || c.resultsVisibility === 'LIVE' || isEnded;

  return {
    id: c.id,
    title: c.title,
    description: c.description,
    rule: c.rule,
    fixedCount: c.fixedCount,
    status: c.status,
    startsAt: c.startsAt,
    endsAt: c.endsAt,
    eligibleYear: c.eligibleYear,
    eligibleSection: c.eligibleSection,
    resultsVisibility: c.resultsVisibility,
    showResultsPublicly: c.showResultsPublicly,
    createdByAdminId: c.createdByAdminId,
    canManage,
    isOwner,
    totalVotes,
    canSeeResults,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    candidates: c.candidates.map((cand) => ({
      id: cand.id,
      studentId: cand.studentId,
      displayOrder: cand.displayOrder,
      student: studentMap.get(cand.studentId) ?? null,
      voteCount: canSeeResults ? cand._count.votes : null,
      hasVotes: cand._count.votes > 0,
    })),
  };
}

export async function listTeacherVotes(actor: AdminJwtPayload) {
  const campaigns = await repo.findTeacherCampaigns();
  const ids = campaigns.flatMap((c) => c.candidates.map((cand) => cand.studentId));
  const students = await repo.findStudentsBriefByIds(ids);
  const studentMap = new Map(students.map((s) => [s.id, s]));

  return {
    campaigns: campaigns.map((c) => formatTeacherCampaign(c, studentMap, actor)),
    updatedAt: new Date().toISOString(),
  };
}

export async function createTeacherVote(
  actor: AdminJwtPayload,
  input: {
    title: string;
    description?: string | null;
    rule: 'ONE_TOTAL' | 'ONE_PER_CANDIDATE' | 'FIXED_COUNT';
    fixedCount?: number | null;
    eligibleYear?: number | null;
    eligibleSection?: string | null;
    resultsVisibility: 'LIVE' | 'AFTER_END';
    startsAt?: string | null;
    endsAt?: string | null;
    candidateStudentIds?: string[];
  },
) {
  const uniqueCandidateIds = Array.from(new Set(input.candidateStudentIds ?? []));
  const created = await prisma.votingCampaign.create({
    data: {
      title: input.title,
      description: input.description ?? null,
      rule: input.rule,
      fixedCount: input.rule === 'FIXED_COUNT' ? (input.fixedCount ?? 1) : null,
      eligibleYear: input.eligibleYear ?? null,
      eligibleSection: input.eligibleSection ?? null,
      resultsVisibility: input.resultsVisibility,
      showResultsPublicly: input.resultsVisibility === 'LIVE',
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      status: 'DRAFT',
      createdByAdminId: actor.userId,
      candidates: {
        create: uniqueCandidateIds.map((studentId, index) => ({
          studentId,
          displayOrder: index,
        })),
      },
    },
    include: {
      candidates: { include: { _count: { select: { votes: true } } } },
      _count: { select: { votes: true } },
    },
  });

  await ActivityService.log({
    category: 'ADMIN',
    action: 'TEACHER_VOTE_CREATED',
    details: `Created vote "${created.title}" (${created.id})`,
    userEmail: actor.email,
    applicantName: actorDisplayName(actor),
    status: 'SUCCESS',
  });

  const students = await repo.findStudentsBriefByIds(uniqueCandidateIds);
  const studentMap = new Map(students.map((s) => [s.id, s]));
  return formatTeacherCampaign(created, studentMap, actor);
}

export async function updateTeacherVote(
  actor: AdminJwtPayload,
  id: string,
  input: {
    title?: string;
    description?: string | null;
    rule?: 'ONE_TOTAL' | 'ONE_PER_CANDIDATE' | 'FIXED_COUNT';
    fixedCount?: number | null;
    eligibleYear?: number | null;
    eligibleSection?: string | null;
    resultsVisibility?: 'LIVE' | 'AFTER_END';
    startsAt?: string | null;
    endsAt?: string | null;
    candidateStudentIds?: string[];
    confirmRiskyEdit?: boolean;
  },
) {
  const existing = await repo.findTeacherCampaignById(id);
  if (!existing) throw new NotFoundError('Voting campaign not found.');
  assertCreatorOwnership(existing.createdByAdminId, actor, 'voting campaign');

  const isStartedOrVoted = existing.status === 'ACTIVE' || existing._count.votes > 0;
  const changes: Record<string, { before: unknown; after: unknown }> = {};

  const updateData: Prisma.VotingCampaignUpdateInput = {};
  if (input.title !== undefined && input.title !== existing.title) {
    changes.title = { before: existing.title, after: input.title };
    updateData.title = input.title;
  }
  if (input.description !== undefined && input.description !== existing.description) {
    changes.description = { before: existing.description, after: input.description };
    updateData.description = input.description;
  }
  if (input.rule !== undefined && input.rule !== existing.rule) {
    changes.rule = { before: existing.rule, after: input.rule };
    updateData.rule = input.rule;
  }
  if (input.fixedCount !== undefined && input.fixedCount !== existing.fixedCount) {
    changes.fixedCount = { before: existing.fixedCount, after: input.fixedCount };
    updateData.fixedCount = input.fixedCount;
  }
  if (input.eligibleYear !== undefined && input.eligibleYear !== existing.eligibleYear) {
    changes.eligibleYear = { before: existing.eligibleYear, after: input.eligibleYear };
    updateData.eligibleYear = input.eligibleYear;
  }
  if (input.eligibleSection !== undefined && input.eligibleSection !== existing.eligibleSection) {
    changes.eligibleSection = { before: existing.eligibleSection, after: input.eligibleSection };
    updateData.eligibleSection = input.eligibleSection;
  }
  if (input.resultsVisibility !== undefined && input.resultsVisibility !== existing.resultsVisibility) {
    changes.resultsVisibility = { before: existing.resultsVisibility, after: input.resultsVisibility };
    updateData.resultsVisibility = input.resultsVisibility;
    updateData.showResultsPublicly = input.resultsVisibility === 'LIVE';
  }
  if (input.startsAt !== undefined) {
    const nextStart = input.startsAt ? new Date(input.startsAt) : null;
    changes.startsAt = { before: existing.startsAt, after: nextStart };
    updateData.startsAt = nextStart;
  }
  if (input.endsAt !== undefined) {
    const nextEnd = input.endsAt ? new Date(input.endsAt) : null;
    changes.endsAt = { before: existing.endsAt, after: nextEnd };
    updateData.endsAt = nextEnd;
  }

  // Candidate reconciliation — preserve existing candidates & ballots; block removing voted candidates.
  let toAdd: string[] = [];
  let toRemoveIds: string[] = [];
  if (input.candidateStudentIds !== undefined) {
    const nextSet = new Set(input.candidateStudentIds);
    const existingByStudent = new Map(existing.candidates.map((c) => [c.studentId, c]));

    for (const cand of existing.candidates) {
      if (!nextSet.has(cand.studentId)) {
        if (cand._count.votes > 0) {
          throw new ConflictError(
            'Cannot remove a candidate who already has ballots. Close the vote instead.',
          );
        }
        toRemoveIds.push(cand.id);
      }
    }

    toAdd = Array.from(nextSet).filter((sid) => !existingByStudent.has(sid));
    if (toAdd.length > 0 || toRemoveIds.length > 0) {
      changes.candidates = { added: toAdd, removed: toRemoveIds } as unknown as {
        before: unknown;
        after: unknown;
      };
    }
  }

  const hasRiskyFieldChange =
    isStartedOrVoted &&
    Boolean(
      changes.rule ||
        changes.fixedCount ||
        changes.eligibleYear ||
        changes.eligibleSection ||
        changes.resultsVisibility ||
        changes.candidates,
    );
  if (hasRiskyFieldChange && input.confirmRiskyEdit !== true) {
    throw new ConflictError(
      'This vote is active or already has ballots. Confirm risky edit before saving these changes.',
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (toRemoveIds.length > 0) {
      await tx.votingCandidate.deleteMany({ where: { id: { in: toRemoveIds } } });
    }
    if (toAdd.length > 0) {
      await tx.votingCandidate.createMany({
        data: toAdd.map((studentId, idx) => ({
          campaignId: id,
          studentId,
          displayOrder: existing.candidates.length + idx,
        })),
      });
    }
    return tx.votingCampaign.update({
      where: { id },
      data: updateData,
      include: {
        candidates: {
          orderBy: { displayOrder: 'asc' },
          include: { _count: { select: { votes: true } } },
        },
        _count: { select: { votes: true } },
      },
    });
  });

  await ActivityService.log({
    category: 'ADMIN',
    action: 'TEACHER_VOTE_EDITED',
    details: JSON.stringify({ campaignId: id, changes }),
    userEmail: actor.email,
    applicantName: actorDisplayName(actor),
    status: 'SUCCESS',
  });

  const studentIds = updated.candidates.map((c) => c.studentId);
  const students = await repo.findStudentsBriefByIds(studentIds);
  const studentMap = new Map(students.map((s) => [s.id, s]));
  return formatTeacherCampaign(updated, studentMap, actor);
}

export async function setTeacherVoteStatus(
  actor: AdminJwtPayload,
  id: string,
  nextStatus: 'ACTIVE' | 'CLOSED',
) {
  const existing = await repo.findTeacherCampaignById(id);
  if (!existing) throw new NotFoundError('Voting campaign not found.');
  assertCreatorOwnership(existing.createdByAdminId, actor, 'voting campaign');

  const updated = await prisma.votingCampaign.update({
    where: { id },
    data: {
      status: nextStatus,
      ...(nextStatus === 'ACTIVE' && !existing.startsAt ? { startsAt: new Date() } : {}),
      ...(nextStatus === 'CLOSED' ? { endsAt: new Date() } : {}),
    },
    include: {
      candidates: {
        orderBy: { displayOrder: 'asc' },
        include: { _count: { select: { votes: true } } },
      },
      _count: { select: { votes: true } },
    },
  });

  await ActivityService.log({
    category: 'ADMIN',
    action: nextStatus === 'ACTIVE' ? 'TEACHER_VOTE_OPENED' : 'TEACHER_VOTE_CLOSED',
    details: `${nextStatus === 'ACTIVE' ? 'Opened' : 'Closed'} vote "${updated.title}" (${id})`,
    userEmail: actor.email,
    applicantName: actorDisplayName(actor),
    status: 'SUCCESS',
  });

  if (nextStatus === 'ACTIVE') {
    await notifyCreatorEmail(
      existing.createdByAdminId,
      `Voting opened: ${updated.title}`,
      [
        `Your voting campaign "${updated.title}" is now open for student ballots.`,
        `Results visibility: ${updated.resultsVisibility === 'LIVE' ? 'Live' : 'After voting ends'}.`,
      ],
    );
  } else {
    await notifyCreatorEmail(
      existing.createdByAdminId,
      `Voting closed: ${updated.title}`,
      [
        `Your voting campaign "${updated.title}" is now closed.`,
        `Total ballots recorded: ${updated._count.votes}.`,
      ],
    );
  }

  const students = await repo.findStudentsBriefByIds(updated.candidates.map((c) => c.studentId));
  const studentMap = new Map(students.map((s) => [s.id, s]));
  return formatTeacherCampaign(updated, studentMap, actor);
}

export async function deleteTeacherVote(actor: AdminJwtPayload, id: string) {
  const existing = await repo.findTeacherCampaignById(id);
  if (!existing) throw new NotFoundError('Voting campaign not found.');
  assertCreatorOwnership(existing.createdByAdminId, actor, 'voting campaign');

  if (existing._count.votes > 0) {
    throw new ConflictError('A vote with ballots cannot be deleted. Close it instead.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.votingCandidate.deleteMany({ where: { campaignId: id } });
    await tx.votingCampaign.delete({ where: { id } });
  });

  await ActivityService.log({
    category: 'ADMIN',
    action: 'TEACHER_VOTE_DELETED',
    details: `Deleted vote "${existing.title}" (${id})`,
    userEmail: actor.email,
    applicantName: actorDisplayName(actor),
    status: 'SUCCESS',
  });

  return { success: true, id };
}

export async function listTeacherAnnouncements(actor: AdminJwtPayload) {
  const list = await repo.findTeacherAnnouncements();
  return {
    announcements: list.map((a) => ({
      ...a,
      isOwner: Boolean(a.createdByAdminId && a.createdByAdminId === actor.userId),
      canManage:
        Boolean(a.createdByAdminId && a.createdByAdminId === actor.userId) ||
        actor.role === 'ADMIN' ||
        actor.role === 'SUPER_ADMIN',
    })),
    updatedAt: new Date().toISOString(),
  };
}

export async function createTeacherAnnouncement(
  actor: AdminJwtPayload,
  input: {
    title: string;
    message: string;
    priority: 'low' | 'normal' | 'high';
    targetAll: boolean;
    targetYear?: number | null;
    targetSection?: string | null;
    scheduledAt?: string | null;
  },
) {
  const targetAll = input.targetAll && input.targetYear == null && !input.targetSection;
  const created = await prisma.announcement.create({
    data: {
      title: input.title,
      message: input.message,
      priority: input.priority,
      targetAll,
      targetYear: targetAll ? null : (input.targetYear ?? null),
      targetSection: targetAll ? null : (input.targetSection ?? null),
      status: input.scheduledAt ? 'SCHEDULED' : 'DRAFT',
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
      createdBy: actorDisplayName(actor),
      createdByAdminId: actor.userId,
    },
  });

  return { ...created, isOwner: true, canManage: true };
}

export async function updateTeacherAnnouncement(
  actor: AdminJwtPayload,
  id: string,
  input: {
    title?: string;
    message?: string;
    priority?: 'low' | 'normal' | 'high';
    targetAll?: boolean;
    targetYear?: number | null;
    targetSection?: string | null;
  },
) {
  const existing = await repo.findTeacherAnnouncementById(id);
  if (!existing) throw new NotFoundError('Announcement not found.');
  assertCreatorOwnership(existing.createdByAdminId, actor, 'announcement');

  const updated = await prisma.announcement.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.message !== undefined ? { message: input.message } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.targetAll !== undefined ? { targetAll: input.targetAll } : {}),
      ...(input.targetYear !== undefined ? { targetYear: input.targetYear } : {}),
      ...(input.targetSection !== undefined ? { targetSection: input.targetSection } : {}),
    },
  });

  return { ...updated, isOwner: true, canManage: true };
}

export async function publishTeacherAnnouncement(actor: AdminJwtPayload, id: string) {
  const existing = await repo.findTeacherAnnouncementById(id);
  if (!existing) throw new NotFoundError('Announcement not found.');
  assertCreatorOwnership(existing.createdByAdminId, actor, 'announcement');

  const claimed = await prisma.announcement.updateMany({
    where: { id, status: { not: 'PUBLISHED' } },
    data: { status: 'PUBLISHED', publishedAt: new Date() },
  });
  if (claimed.count === 0) {
    throw new ConflictError('Announcement has already been published.');
  }
  const published = await repo.findTeacherAnnouncementById(id);
  if (!published) throw new NotFoundError('Announcement not found.');

  await deliverAnnouncementNotifications(published);

  await notifyCreatorEmail(
    existing.createdByAdminId,
    `Announcement published: ${published.title}`,
    [
      `Your announcement "${published.title}" has been published to the selected students.`,
      published.message,
    ],
  );

  return { ...published, isOwner: true, canManage: true };
}

export async function deleteTeacherAnnouncement(actor: AdminJwtPayload, id: string) {
  const existing = await repo.findTeacherAnnouncementById(id);
  if (!existing) throw new NotFoundError('Announcement not found.');
  assertCreatorOwnership(existing.createdByAdminId, actor, 'announcement');

  await prisma.$transaction(async (tx) => {
    await tx.notification.deleteMany({
      where: {
        type: 'ANNOUNCEMENT',
        actionUrl: { contains: id },
      },
    });
    await tx.announcement.delete({ where: { id } });
  });

  return { success: true, id };
}

const teacherAnalyticsCache = new TtlCache<Awaited<ReturnType<typeof repo.getTeacherAnalyticsSnapshot>> & { readOnly: true; updatedAt: string }>(30_000, 4);

if (typeof onPrismaModelMutation === 'function') {
  onPrismaModelMutation(
    ['Student', 'StudentProfile', 'IntroVideo', 'Resume', 'Project', 'Achievement', 'Certificate', 'VotingCampaign', 'Announcement'],
    () => teacherAnalyticsCache.clear(),
  );
}

export async function getTeacherAnalytics() {
  const cached = teacherAnalyticsCache.get('snapshot');
  if (cached) return cached;

  const snapshot = await repo.getTeacherAnalyticsSnapshot();
  const payload = {
    ...snapshot,
    readOnly: true as const,
    updatedAt: new Date().toISOString(),
  };
  teacherAnalyticsCache.set('snapshot', payload);
  return payload;
}
