import crypto from 'crypto';
import * as repo from './moderation.repository';
import { parseModerationStatus } from './moderation.schemas';
import { ConflictError, NotFoundError, ValidationError } from '../../utils/appError';
import { notifyStudent, notifyVideoChangeRequested } from '../students';
import { dispatchEmailTrigger } from '../email';
import { driveService } from '../media';
import { buildMediaVersionToken } from '../public';
import { buildAdminModerationMediaUrl } from '../../middleware/auth';
import { logger } from '../../utils/logger';
import { prisma } from '../../infrastructure/prisma';
import { TtlCache } from '../../utils/ttlCache';
import { onPrismaModelMutation } from '../../infrastructure/prismaMutationHook';
import type {
  ModerationDecision,
  ModerationDecisionOptions,
  ModerationDecisionOutcome,
  ModerationItemType,
  ModerationRecord,
  ModerationUpdate,
} from './moderation.types';

export interface CachedModerationList {
  body: string;
  etag: string;
}

/**
 * Short-lived single-flight cache for admin moderation queue reads.
 * Capped at 30 `(type, status)` combinations to bound heap usage and
 * invalidated on any moderation or student content mutation.
 */
export const moderationQueueCache = new TtlCache<unknown>(30_000, 30);

export function clearModerationQueueCache(): void {
  moderationQueueCache.clear();
}

if (typeof onPrismaModelMutation === 'function') {
  onPrismaModelMutation(
    ['IntroVideo', 'Resume', 'Achievement', 'Certificate', 'Project', 'Student'],
    clearModerationQueueCache,
  );
}

const ITEM_LABELS: Record<ModerationItemType, string> = {
  videos: 'Video',
  resumes: 'Resume',
  certificates: 'Certificate',
  achievements: 'Achievement',
  projects: 'Project',
};

/** Maps a project row onto the shape the moderation queue renders. */
function mapProjectItem(p: {
  id: string;
  studentId: string;
  title: string;
  description: string | null;
  technologies?: string[];
  githubUrl: string | null;
  driveVideoUrl: string | null;
  status: string;
  isPublic: boolean;
  reviewNote: string | null;
  createdAt: Date;
  student?: { name: string; rollNo: string; year: number; section: string; branch: string } | null;
  teamId?: string | null;
  team?: {
    id: string;
    name: string;
    status: string;
    event?: { id: string; name: string } | null;
    members?: Array<{
      studentId: string;
      student: { name: string; rollNo: string; year: number; section: string; branch: string };
    }>;
  } | null;
}) {
  return {
    id: p.id,
    type: 'projects' as const,
    itemType: 'project' as const,
    studentId: p.studentId,
    studentName: p.student?.name || 'Unknown',
    studentRoll: p.student?.rollNo || 'Unknown',
    studentYear: p.student?.year,
    studentSection: p.student?.section,
    studentBranch: p.student?.branch,
    title: p.title,
    description: p.description,
    technologies: p.technologies || [],
    organization: p.team?.name ? `Team: ${p.team.name}` : null,
    category: 'Project',
    proofUrl: p.githubUrl,
    fileUrl: p.driveVideoUrl || p.githubUrl,
    githubUrl: p.githubUrl,
    driveVideoUrl: p.driveVideoUrl,
    teamId: p.teamId || p.team?.id || null,
    teamName: p.team?.name || null,
    teamStatus: p.team?.status || null,
    teamEventName: p.team?.event?.name || null,
    teamMembers: (p.team?.members || []).map((m) => ({
      studentId: m.studentId,
      name: m.student?.name,
      rollNo: m.student?.rollNo,
      year: m.student?.year,
      section: m.student?.section,
    })),
    status: p.status,
    submittedAt: p.createdAt?.toISOString() || new Date().toISOString(),
    isPublic: Boolean(p.isPublic),
    reviewNote: p.reviewNote,
  };
}


const TYPE_ALIAS_MAP: Record<string, string> = {
  video: 'videos',
  resume: 'resumes',
  achievement: 'achievements',
  certificate: 'certificates',
  project: 'projects',
};

export async function getUnifiedModerationItems(rawType: string = 'all', rawStatus: string = 'ALL') {
  const lowerType = rawType.toLowerCase();
  const normalizedType = TYPE_ALIAS_MAP[lowerType] ?? lowerType;
  const normalizedStatus = String(rawStatus || 'ALL').toUpperCase();
  const cacheKey = `unified:${normalizedType}:${normalizedStatus}`;

  return moderationQueueCache.wrap(cacheKey, async () => {
    const statusFilter = parseModerationStatus(rawStatus);
    const whereClause = statusFilter ? { status: statusFilter } : {};

    const [videos, resumes, achievements, certificates, projects] = await Promise.all([
      normalizedType === 'all' || normalizedType === 'videos'
        ? repo.findVideos(whereClause, 200)
        : Promise.resolve([]),
      normalizedType === 'all' || normalizedType === 'resumes'
        ? repo.findResumes(whereClause, 200)
        : Promise.resolve([]),
      normalizedType === 'all' || normalizedType === 'achievements'
        ? repo.findAchievements(whereClause, 200)
        : Promise.resolve([]),
      normalizedType === 'all' || normalizedType === 'certificates'
        ? repo.findCertificates(whereClause, 200)
        : Promise.resolve([]),
      normalizedType === 'all' || normalizedType === 'projects'
        ? repo.findProjects(whereClause, 200)
        : Promise.resolve([]),
    ]);

    const mappedVideos = videos.map((v) => {
      const driveId = v.driveFileId?.trim() || null;
      return {
        id: v.id,
        type: 'videos' as const,
        itemType: 'video' as const,
        studentId: v.studentId,
        studentName: v.student?.name || 'Unknown',
        studentRoll: v.student?.rollNo || 'Unknown',
        studentYear: v.student?.year,
        studentSection: v.student?.section,
        studentBranch: v.student?.branch,
        title: `${v.student?.name || 'Student'} (${v.student?.rollNo || 'Unknown'})`,
        description: null,
        fileUrl: driveId ? buildAdminModerationMediaUrl('videos', v.id) : null,
        thumbnailUrl: driveId
          ? `/api/public/media/thumbnail/video/${v.id}?v=${encodeURIComponent(buildMediaVersionToken(driveId))}`
          : null,
        status: v.status,
        submittedAt: v.submittedAt?.toISOString() || (v as any).createdAt?.toISOString() || new Date().toISOString(),
        isPublic: Boolean(v.isPublic),
        publicUrl: v.isPublic && v.status === 'APPROVED' ? `/api/public/videos/stream/${v.id}` : null,
        reviewNote: v.reviewNote,
      };
    });

    const mappedResumes = resumes.map((r) => ({
      id: r.id,
      type: 'resumes' as const,
      itemType: 'resume' as const,
      studentId: r.studentId,
      studentName: r.student?.name || 'Unknown',
      studentRoll: r.student?.rollNo || 'Unknown',
      studentYear: r.student?.year,
      studentSection: r.student?.section,
      studentBranch: r.student?.branch,
      title: `${r.student?.name || 'Student'} — Resume`,
      description: null,
      fileUrl: r.driveFileId ? buildAdminModerationMediaUrl('resumes', r.id) : null,
      thumbnailUrl: r.driveFileId
        ? `/api/public/media/thumbnail/resume/${r.id}?v=${encodeURIComponent(buildMediaVersionToken(r.driveFileId))}`
        : null,
      status: r.status,
      submittedAt: r.submittedAt?.toISOString() || (r as any).createdAt?.toISOString() || new Date().toISOString(),
      isPublic: Boolean(r.isPublic),
      reviewNote: r.reviewNote,
    }));

    const mappedAchievements = achievements.map((a) => {
      const proofUrl = a.proofUrl || (a.proofDriveId ? buildAdminModerationMediaUrl('achievements', a.id) : null);
      const thumbnailUrl = a.proofDriveId
        ? `/api/public/media/thumbnail/achievement/${a.id}?v=${encodeURIComponent(buildMediaVersionToken(a.proofDriveId))}`
        : null;
      return {
        id: a.id,
        type: 'achievements' as const,
        itemType: 'achievement' as const,
        studentId: a.studentId,
        studentName: a.student?.name || 'Unknown',
        studentRoll: a.student?.rollNo || 'Unknown',
        studentYear: a.student?.year,
        studentSection: a.student?.section,
        studentBranch: a.student?.branch,
        title: a.title,
        description: a.description,
        organization: a.organization,
        category: a.category?.name || 'Achievement',
        proofUrl,
        fileUrl: proofUrl,
        thumbnailUrl,
        status: a.status,
        submittedAt: (a as any).createdAt?.toISOString() || new Date().toISOString(),
        isPublic: Boolean(a.isPublic),
        reviewNote: a.reviewNote,
      };
    });

    const mappedCertificates = certificates.map((c) => ({
      id: c.id,
      type: 'certificates' as const,
      itemType: 'certificate' as const,
      studentId: c.studentId,
      studentName: c.student?.name || 'Unknown',
      studentRoll: c.student?.rollNo || 'Unknown',
      studentYear: c.student?.year,
      studentSection: c.student?.section,
      studentBranch: c.student?.branch,
      title: c.title,
      description: c.issuer || null,
      fileUrl: c.fileDriveId ? buildAdminModerationMediaUrl('certificates', c.id) : null,
      thumbnailUrl: c.fileDriveId
        ? `/api/public/media/thumbnail/certificate/${c.id}?v=${encodeURIComponent(buildMediaVersionToken(c.fileDriveId))}`
        : null,
      status: c.status,
      submittedAt: (c as any).createdAt?.toISOString() || new Date().toISOString(),
      isPublic: Boolean(c.isPublic),
      reviewNote: c.reviewNote,
    }));

    const mappedProjects = projects.map(mapProjectItem);

    const allItems = [
      ...mappedVideos,
      ...mappedResumes,
      ...mappedCertificates,
      ...mappedProjects,
      ...mappedAchievements,
    ];

    allItems.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

    return {
      items: allItems,
      total: allItems.length,
    };
  }) as Promise<{ items: any[]; total: number }>;
}

/**
 * Returns pre-serialized JSON and a deterministic ETag computed once per cache fill
 * so conditional GET /admin/api/moderation polls short-circuit to 304 without
 * re-hashing or re-serializing on every request. Optional `page`/`limit`
 * params slice the cached unified list so large queues can be paged cleanly.
 */
export async function getUnifiedModerationItemsWithEtag(
  rawType: string = 'all',
  rawStatus: string = 'ALL',
  pagination?: { page?: number; limit?: number },
): Promise<CachedModerationList> {
  const normalizedType = rawType.toLowerCase();
  const normalizedStatus = String(rawStatus || 'ALL').toUpperCase();
  const hasPagination =
    pagination &&
    ((typeof pagination.page === 'number' && Number.isFinite(pagination.page)) ||
      (typeof pagination.limit === 'number' && Number.isFinite(pagination.limit)));

  const page = hasPagination ? Math.max(1, Math.floor(pagination?.page || 1)) : 1;
  const limit = hasPagination
    ? Math.min(200, Math.max(1, Math.floor(pagination?.limit || 50)))
    : 0;
  const cacheKey = hasPagination
    ? `unified-http:${normalizedType}:${normalizedStatus}:p${page}:l${limit}`
    : `unified-http:${normalizedType}:${normalizedStatus}`;

  return moderationQueueCache.wrap(cacheKey, async () => {
    const full = await getUnifiedModerationItems(rawType, rawStatus);
    const payload = hasPagination
      ? {
          items: full.items.slice((page - 1) * limit, page * limit),
          total: full.total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(full.total / limit)),
        }
      : full;
    const body = JSON.stringify(payload);
    const hash = crypto.createHash('sha1').update(body).digest('base64url');
    return { body, etag: `"${hash}"` };
  }) as Promise<CachedModerationList>;
}

export async function getVideoModerationQueue() {
  return moderationQueueCache.wrap('queue:videos', async () => {
    const videos = await repo.findVideosQueue(200);
    return videos.map(({ driveFileId, ...v }) => {
      const trimmedDriveId = driveFileId?.trim() || null;
      return {
        ...v,
        studentName: v.student?.name || 'Unknown',
        studentRoll: v.student?.rollNo || 'Unknown',
        title: `${v.student?.name} (${v.student?.rollNo})`,
        fileUrl: trimmedDriveId ? buildAdminModerationMediaUrl('videos', v.id) : null,
        thumbnailUrl: trimmedDriveId
          ? `/api/public/media/thumbnail/video/${v.id}?v=${encodeURIComponent(buildMediaVersionToken(trimmedDriveId))}`
          : null,
        isPublic: Boolean(v.isPublic),
        publicUrl: v.isPublic && v.status === 'APPROVED' ? `/api/public/videos/stream/${v.id}` : null,
      };
    });
  });
}

export async function getResumeModerationQueue() {
  return moderationQueueCache.wrap('queue:resumes', async () => {
    const resumes = await repo.findResumesQueue(200);
    return resumes.map(({ driveFileId, ...r }) => ({
      ...r,
      studentName: r.student?.name || 'Unknown',
      studentRoll: r.student?.rollNo || 'Unknown',
      title: `${r.student?.name} (${r.student?.rollNo})`,
      fileUrl: driveFileId ? buildAdminModerationMediaUrl('resumes', r.id) : null,
    }));
  });
}

export async function getAchievementModerationQueue() {
  return moderationQueueCache.wrap('queue:achievements', async () => {
    const achievements = await repo.findAchievementsQueue();
    return achievements.map(({ proofDriveId, ...a }) => {
      const proofUrl = a.proofUrl || (proofDriveId ? buildAdminModerationMediaUrl('achievements', a.id) : null);
      return {
        ...a,
        studentName: a.student?.name || 'Unknown',
        studentRoll: a.student?.rollNo || 'Unknown',
        submittedAt: a.createdAt,
        title: a.title,
        description: a.description,
        organization: a.organization,
        category: a.category?.name,
        proofUrl,
        fileUrl: proofUrl,
      };
    });
  });
}

export async function getCertificateModerationQueue() {
  return moderationQueueCache.wrap('queue:certificates', async () => {
    const certificates = await repo.findCertificatesQueue();
    return certificates.map(({ fileDriveId, ...c }) => ({
      ...c,
      studentName: c.student?.name || 'Unknown',
      studentRoll: c.student?.rollNo || 'Unknown',
      submittedAt: c.createdAt,
      fileUrl: fileDriveId ? buildAdminModerationMediaUrl('certificates', c.id) : null,
    }));
  });
}

export async function getModerationMediaDriveId(
  type: Exclude<ModerationItemType, 'projects'>,
  id: string,
): Promise<string | null> {
  if (type === 'videos') {
    const v = await repo.findVideoById(id);
    return v?.driveFileId?.trim() || null;
  }
  if (type === 'resumes') {
    const r = await repo.findResumeById(id);
    return r?.driveFileId?.trim() || null;
  }
  if (type === 'certificates') {
    const c = await repo.findCertificateById(id);
    return c?.fileDriveId?.trim() || null;
  }
  const a = await repo.findAchievementById(id);
  return a?.proofDriveId?.trim() || null;
}

export async function getProjectModerationQueue() {
  return moderationQueueCache.wrap('queue:projects', async () => {
    const projects = await repo.findProjects({}, 200);
    return projects.map(mapProjectItem);
  });
}

interface ModerationItemAdapter {
  findById: (id: string) => Promise<ModerationRecord | null>;
  update: (id: string, data: ModerationUpdate) => Promise<ModerationRecord>;
  remove: (id: string) => Promise<unknown>;
}

/** One adapter per queue type so every handler dispatches the same way. */
const ITEM_ADAPTERS: Record<ModerationItemType, ModerationItemAdapter> = {
  videos: { findById: repo.findVideoById, update: repo.updateVideo, remove: repo.deleteVideo },
  resumes: { findById: repo.findResumeById, update: repo.updateResume, remove: repo.deleteResume },
  certificates: {
    findById: repo.findCertificateById,
    update: repo.updateCertificate,
    remove: repo.deleteCertificate,
  },
  achievements: {
    findById: repo.findAchievementById,
    update: repo.updateAchievement,
    remove: repo.deleteAchievement,
  },
  projects: { findById: repo.findProjectById, update: repo.updateProject, remove: repo.deleteProject },
};

/** Keeps moderation audit fields and public visibility consistent across all non-video queues. */
function buildDecisionUpdate(
  _type: ModerationItemType,
  decision: ModerationDecision,
  note?: string,
  reviewer?: string,
  publish?: boolean,
): ModerationUpdate {
  const update: ModerationUpdate = {
    status: decision,
    reviewNote: note ?? null,
    reviewedAt: new Date(),
    reviewedBy: reviewer ?? null,
  };
  if (decision === 'APPROVED') {
    if (typeof publish === 'boolean') {
      update.isPublic = publish;
    }
  } else {
    update.isPublic = false;
  }
  return update;
}

async function decideVideo(id: string, decision: ModerationDecision, options: ModerationDecisionOptions) {
  const video = await repo.findVideoById(id);
  if (!video) {
    throw new NotFoundError('Video not found');
  }

  const note = options.note ?? null;
  const publishApproved = decision === 'APPROVED' && options.publish !== false;

  const data: ModerationUpdate = {
    status: decision,
    reviewNote: note,
    reviewedAt: new Date(),
    reviewedBy: options.reviewer ?? null,
  };

  if (decision === 'APPROVED') {
    data.isPublic = publishApproved;
    data.publishedAt = publishApproved ? (video.publishedAt ?? new Date()) : null;
    data.changeRequestedAt = null;
    data.changeRequestNote = null;
  } else if (decision === 'REJECTED' || decision === 'HIDDEN') {
    data.isPublic = false;
    data.publishedAt = null;
  } else {
    data.isPublic = false;
    data.publishedAt = null;
    data.changeRequestedAt = new Date();
    data.changeRequestNote = note;
  }

  const updated = await repo.updateVideo(id, data);

  if (video.student?.rollNo) {
    const submissionStatus =
      decision === 'APPROVED'
        ? 'REVIEWED'
        : decision === 'REJECTED'
        ? 'REJECTED'
        : decision === 'CHANGES_REQUESTED'
        ? 'UNDER_REVIEW'
        : null;
    if (submissionStatus) {
      await repo.updateSubmissionStatusByRollNo(video.student.rollNo, submissionStatus);
    }
  }

  if (video.student?.id) {
    if (decision === 'CHANGES_REQUESTED') {
      await notifyVideoChangeRequested(video.student.id, note);
    } else if (decision === 'APPROVED') {
      await notifyStudent({
        studentId: video.student.id,
        title: publishApproved
          ? 'Introduction video approved and published'
          : 'Introduction video approved',
        message: publishApproved
          ? 'Your introduction video was approved and is now visible on the public page.'
          : 'Your introduction video was approved. You can publish it to the public page from your Introduction Video page.',
      });
      void dispatchEmailTrigger('CONTENT_APPROVED', video.student, {
        item_title: 'Introduction video',
      });
    } else if (decision === 'REJECTED') {
      await notifyStudent({
        studentId: video.student.id,
        title: 'Introduction video rejected',
        message: note
          ? `Your introduction video was rejected. Faculty note: "${note}". You can upload a new version at any time.`
          : 'Your introduction video was rejected. You can upload a new version at any time.',
      });
      void dispatchEmailTrigger('CONTENT_REJECTED', video.student, {
        item_title: 'Introduction video',
        review_note: note ?? undefined,
      });
    }
  }

  return { video: updated, isPublic: Boolean(updated.isPublic) };
}

export async function applyModerationDecision(
  type: ModerationItemType,
  id: string,
  decision: ModerationDecision,
  options: ModerationDecisionOptions = {}
): Promise<ModerationDecisionOutcome> {
  if (type === 'videos') {
    const result = await decideVideo(id, decision, options);
    clearModerationQueueCache();
    return { type, item: result.video, isPublic: result.isPublic };
  }

  const adapter = ITEM_ADAPTERS[type];
  const existing = await adapter.findById(id);
  if (!existing) {
    throw new NotFoundError(`${ITEM_LABELS[type]} not found`);
  }

  const item = await adapter.update(
    id,
    buildDecisionUpdate(type, decision, options.note, options.reviewer, options.publish),
  );
  clearModerationQueueCache();

  if (type === 'projects') {
    const recipients = new Set<string>();
    if ((existing as any).studentId) recipients.add((existing as any).studentId);
    for (const m of (existing as any).team?.members || []) {
      if (m.studentId) recipients.add(m.studentId);
    }
    const projectTitle = (existing as any).title || 'your project';
    const statusLabel =
      decision === 'APPROVED'
        ? 'approved'
        : decision === 'REJECTED'
          ? 'rejected'
          : decision === 'CHANGES_REQUESTED'
            ? 'returned for changes'
            : 'updated';
    for (const recipientId of recipients) {
      await notifyStudent({
        studentId: recipientId,
        title: `Project ${statusLabel}: ${projectTitle}`,
        message: options.note
          ? `Project "${projectTitle}" was ${statusLabel}. Note: "${options.note}"`
          : `Project "${projectTitle}" was ${statusLabel} by faculty moderation.`,
        actionUrl: '/portfolio/projects',
      });
    }
  }

  return { type, item };
}

export async function updateVideoVisibility(id: string, isPublic: boolean) {
  if (typeof isPublic !== 'boolean') {
    throw new ValidationError('isPublic must be true or false');
  }

  const video = await repo.findVideoById(id);
  if (!video) {
    throw new NotFoundError('Video not found');
  }

  if (isPublic && video.status !== 'APPROVED') {
    throw new ConflictError('Only an approved video can be published publicly.');
  }

  const updated = await repo.updateVideo(id, {
    isPublic,
    publishedAt: isPublic ? new Date() : null,
  });

  return updated;
}

export async function setModerationVisibility(
  type: ModerationItemType,
  id: string,
  isPublic: boolean
): Promise<ModerationDecisionOutcome> {
  if (typeof isPublic !== 'boolean') {
    throw new ValidationError('isPublic must be true or false');
  }

  if (type === 'videos') {
    const item = await updateVideoVisibility(id, isPublic);
    clearModerationQueueCache();
    return { type, item, isPublic };
  }

  const adapter = ITEM_ADAPTERS[type];
  const existing = await adapter.findById(id);
  if (!existing) {
    throw new NotFoundError(`${ITEM_LABELS[type]} not found`);
  }

  if (isPublic && existing.status !== 'APPROVED') {
    throw new ConflictError('Only an approved item can be published publicly.');
  }

  const item = await adapter.update(id, { isPublic });
  clearModerationQueueCache();
  return { type, item, isPublic };
}

export async function deleteModerationItem(type: ModerationItemType, id: string): Promise<void> {
  const adapter = ITEM_ADAPTERS[type];
  const existing = await adapter.findById(id);
  if (!existing) {
    throw new NotFoundError(`${ITEM_LABELS[type]} not found`);
  }

  const driveFileId = existing.driveFileId ?? existing.fileDriveId ?? existing.proofDriveId ?? null;
  if (driveFileId) {
    try {
      await driveService.deleteFileById(driveFileId);
    } catch (err) {
      // The record still has to be removed: an orphaned Drive file is
      // recoverable, a half-deleted portfolio item is not.
      logger.warn('[moderation] failed to delete the Drive file for a removed item', {
        error: err,
        type,
        id,
      });
    }
  }

  await adapter.remove(id);
  if (type === 'videos' && driveFileId) {
    await prisma.submission
      .updateMany({
        where: { videoDriveId: driveFileId },
        data: { videoDriveId: null },
      })
      .catch((err) => {
        logger.warn('[moderation] failed to clear legacy submission reference for deleted video', {
          error: err,
          id,
          driveFileId,
        });
      });
  }
  clearModerationQueueCache();
}

// Portal Moderation
export async function handlePortalModerationDecision(
  type: string,
  id: string,
  status: 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED' | 'HIDDEN',
  reason?: string
) {
  switch (type) {
    case 'videos': {
      const data: ModerationUpdate = {
        status,
        reviewNote: reason,
        reviewedAt: new Date(),
      };

      if (status === 'APPROVED') {
        data.isPublic = true;
        data.publishedAt = new Date();
        data.changeRequestedAt = null;
        data.changeRequestNote = null;
      } else {
        data.isPublic = false;
        data.publishedAt = null;
        if (status === 'CHANGES_REQUESTED') {
          data.changeRequestedAt = new Date();
          data.changeRequestNote = reason;
        }
      }

      const updated = await repo.updateVideo(id, data);
      clearModerationQueueCache();
      const video = await repo.findVideoById(id);

      if (video?.student?.id) {
        if (status === 'CHANGES_REQUESTED') {
          await notifyVideoChangeRequested(video.student.id, reason);
        } else if (status === 'APPROVED') {
          await notifyStudent({
            studentId: video.student.id,
            title: 'Introduction video approved and published',
            message: 'Your introduction video was approved and is now visible on the public page.',
          });
          void dispatchEmailTrigger('CONTENT_APPROVED', video.student, {
            item_title: 'Introduction video',
          });
        } else if (status === 'REJECTED') {
          await notifyStudent({
            studentId: video.student.id,
            title: 'Introduction video rejected',
            message: reason
              ? `Your introduction video was rejected. Faculty note: "${reason}". You can upload a new version at any time.`
              : 'Your introduction video was rejected. You can upload a new version at any time.',
          });
          void dispatchEmailTrigger('CONTENT_REJECTED', video.student, {
            item_title: 'Introduction video',
            review_note: reason,
          });
        }
      }

      return updated;
    }
    case 'resumes': {
      const updated = await repo.updateResume(id, buildDecisionUpdate('resumes', status, reason));
      clearModerationQueueCache();
      return updated;
    }
    case 'achievements': {
      const updated = await repo.updateAchievement(id, buildDecisionUpdate('achievements', status, reason));
      clearModerationQueueCache();
      return updated;
    }
    case 'certificates': {
      const updated = await repo.updateCertificate(id, buildDecisionUpdate('certificates', status, reason));
      clearModerationQueueCache();
      return updated;
    }
    case 'projects': {
      const updated = await repo.updateProject(id, buildDecisionUpdate('projects', status, reason));
      clearModerationQueueCache();
      return updated;
    }
    default:
      throw new NotFoundError(`Invalid moderation type: ${type}`);
  }
}
