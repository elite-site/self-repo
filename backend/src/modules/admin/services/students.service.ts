import { buildMediaVersionToken } from '../../public';
import { buildAdminModerationMediaUrl } from '../../../middleware/auth';
import { AppError } from '../../../utils/appError';
import * as adminRepo from '../admin.repository';

export async function getPortalStudentDetail(id: string) {
  const student = await adminRepo.findStudentWithFullProfile(id);
  if (!student) throw new AppError('NOT_FOUND', 'Student not found', 404);

  const submissions = await adminRepo.findSubmissionsByRollNos(undefined, [student.rollNo]);

  const introVideos = (student.introVideos || []).map((v) => {
    const { driveFileId, thumbnail: _thumbnail, ...rest } = v as typeof v & { thumbnail?: unknown };
    const trimmedDriveId = driveFileId?.trim() || null;
    return {
      ...rest,
      streamUrl: trimmedDriveId ? buildAdminModerationMediaUrl('videos', v.id) : null,
      thumbnailUrl: trimmedDriveId
        ? `/api/public/media/thumbnail/video/${v.id}?v=${encodeURIComponent(buildMediaVersionToken(trimmedDriveId))}`
        : null,
    };
  });

  if (introVideos.length === 0 && submissions[0]?.videoDriveId) {
    const sub = submissions[0];
    const subDriveId = (sub.videoDriveId || '').trim();
    introVideos.push({
      id: sub.id,
      studentId: student.id,
      mimeType: 'video/mp4',
      sizeMb: null,
      filename: 'intro_video.mp4',
      status: (sub.status === 'REJECTED' ? 'REJECTED' : sub.status === 'REVIEWED' ? 'APPROVED' : 'PENDING') as any,
      reviewNote: sub.reviewText,
      reviewedBy: sub.reviewedBy,
      reviewedAt: sub.reviewedAt,
      isActive: true,
      submittedAt: sub.submittedAt,
      updatedAt: sub.updatedAt,
      isPublic: false,
      publishedAt: null,
      changeRequestedAt: null,
      changeRequestNote: null,
      streamUrl: `/api/public/media/video/${sub.id}?stream=true`,
      thumbnailUrl: subDriveId
        ? `/api/public/media/thumbnail/video/${sub.id}?v=${encodeURIComponent(buildMediaVersionToken(subDriveId))}`
        : null,
    } as any);
  }

  const resumes = (student.resumes || []).map((r) => {
    const { driveFileId, thumbnail: _thumbnail, ...rest } = r as typeof r & { thumbnail?: unknown };
    return {
      ...rest,
      fileUrl: driveFileId ? buildAdminModerationMediaUrl('resumes', r.id) : null,
      thumbnailUrl: driveFileId
        ? `/api/public/media/thumbnail/resume/${r.id}?v=${encodeURIComponent(buildMediaVersionToken(driveFileId))}`
        : null,
    };
  });

  const achievements = (student.achievements || []).map((a) => {
    const { proofDriveId, thumbnail: _thumbnail, ...rest } = a as typeof a & { thumbnail?: unknown };
    return {
      ...rest,
      proofUrl: a.proofUrl || (proofDriveId ? buildAdminModerationMediaUrl('achievements', a.id) : null),
      thumbnailUrl: proofDriveId
        ? `/api/public/media/thumbnail/achievement/${a.id}?v=${encodeURIComponent(buildMediaVersionToken(proofDriveId))}`
        : null,
    };
  });

  const certificates = (student.certificates || []).map((c) => {
    const { fileDriveId, thumbnail: _thumbnail, ...rest } = c as typeof c & { thumbnail?: unknown };
    return {
      ...rest,
      fileUrl: fileDriveId ? buildAdminModerationMediaUrl('certificates', c.id) : null,
      thumbnailUrl: fileDriveId
        ? `/api/public/media/thumbnail/certificate/${c.id}?v=${encodeURIComponent(buildMediaVersionToken(fileDriveId))}`
        : null,
    };
  });

  const sanitizedSubmissions = submissions.map(({ videoDriveId, ...sub }) => ({
    ...sub,
    hasVideo: Boolean(videoDriveId),
  }));

  const photoUrl = (student.profile?.photoDriveId || student.profile?.photoUrl)
    ? `/api/public/media/photo/${student.profile?.id || student.id}`
    : student.profile?.photoUrl || null;

  const profileData = student.profile
    ? (() => {
        const { photoDriveId: _photoDriveId, ...profileRest } = student.profile;
        return {
          ...profileRest,
          photoUrl: photoUrl || undefined,
        };
      })()
    : null;

  return {
    ...student,
    profile: profileData,
    introVideos,
    resumes,
    achievements,
    certificates,
    submissions: sanitizedSubmissions,
  };
}
