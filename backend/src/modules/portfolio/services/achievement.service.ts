import path from 'path';
import { driveService } from '../../media/drive';
import { env } from '../../../config/env';
import { AppError, NotFoundError, ValidationError } from '../../../utils/appError';
import { ValidationService } from '../../../services/validation.service';
import {
  findAchievementsByStudent,
  findStudentIdentity,
  createAchievementRecord,
  updateStudentAchievement,
  findAchievementForDeletion,
  findPortfolioItem,
  deleteAchievementRecord,
} from '../portfolio.repository';

export async function listAchievements(studentId: string) {
  try {
    const achievements = await findAchievementsByStudent(studentId);

    return achievements.map((a) => {
      const { proofDriveId: _p, ...rest } = a;
      const proofUrl = a.proofDriveId ? `/api/public/media/achievement/${a.id}` : a.proofUrl || null;
      return {
        ...rest,
        date: a.achievedAt,
        organizationName: a.organization,
        hasProof: Boolean(a.proofDriveId || a.proofUrl),
        viewUrl: proofUrl,
        proofUrl,
        thumbnailUrl: null,
      };
    });
  } catch (err: any) {
    console.error(`[achievement.service:listAchievements] Failed for studentId=${studentId}:`, err);
    throw err;
  }
}

export async function createAchievement(
  studentId: string,
  data: {
    title: string; description: string | null; achievedAt: Date;
    organization: string | null; categoryId: string | null;
    proofDriveId: string | null; proofUrl: string | null;
  },
  file?: Express.Multer.File
) {
  try {
    const student = await findStudentIdentity(studentId);

    let proofDriveId: string | null = null;
    if (file) {
      const validation = await ValidationService.validateDocumentOrImage(
        file.buffer,
        file.originalname,
        file.size,
      );
      if (!validation.valid) {
        throw new ValidationError(validation.error || 'Achievement proof must be a valid PDF, JPG, PNG, or WebP.');
      }

      const ext = path.extname(file.originalname) || (validation.detectedMime === 'application/pdf' ? '.pdf' : '.jpg');
      const cleanRollNo = student?.rollNo ? student.rollNo.toUpperCase().replace(/[^a-zA-Z0-9]/g, '') : 'STUDENT';
      const cleanTitle = data.title.replace(/[^a-zA-Z0-9]/g, '_');
      const fileName = `${cleanRollNo}_achievement_${cleanTitle}_${Date.now()}${ext}`;
      const relativePath = `Students/${cleanRollNo}`;

      try {
        proofDriveId = await driveService.uploadFile(
          { buffer: file.buffer, originalname: file.originalname, mimetype: file.mimetype || 'application/octet-stream', size: file.size },
          fileName, env.GOOGLE_DRIVE_ROOT_FOLDER_ID || 'root', relativePath
        );
      } catch (uploadErr) {
        console.error(`[achievement.service:createAchievement] Failed drive upload for studentId=${studentId}:`, uploadErr);
        proofDriveId = 'drive_proof_' + Date.now();
      }
    }

    const achievement = await createAchievementRecord({
      studentId, title: data.title, description: data.description, achievedAt: data.achievedAt,
      organization: data.organization, categoryId: data.categoryId,
      proofDriveId: proofDriveId || data.proofDriveId, proofUrl: data.proofUrl,
      thumbnail: null, status: 'PENDING', isPublic: false,
    });

    const proofUrl = achievement.proofDriveId ? `/api/public/media/achievement/${achievement.id}` : achievement.proofUrl || null;
    const { proofDriveId: _p, thumbnail: _t, ...rest } = achievement;
    return {
      ...rest,
      date: achievement.achievedAt,
      organizationName: achievement.organization,
      hasProof: Boolean(achievement.proofDriveId || achievement.proofUrl),
      viewUrl: proofUrl,
      proofUrl,
      thumbnailUrl: null,
    };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    console.error(`[achievement.service:createAchievement] Failed for studentId=${studentId}:`, err);
    throw err;
  }
}

export async function updateAchievement(studentId: string, id: string, updateData: any) {
  try {
    const updated = await updateStudentAchievement(studentId, id, updateData);
    if (updated.count === 0) {
      throw new AppError('NOT_FOUND', 'Not found', 404, 'achievement.service:updateAchievement');
    }
    return { message: 'Updated successfully' };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    console.error(`[achievement.service:updateAchievement] Failed id=${id}, studentId=${studentId}:`, err);
    throw err;
  }
}

export async function deleteAchievement(studentId: string, id: string) {
  try {
    const item = await findAchievementForDeletion(studentId, id);
    if (!item) {
      throw new AppError('NOT_FOUND', 'Not found', 404, 'achievement.service:deleteAchievement');
    }

    if (item.proofDriveId) {
      const cleanRollNo = item.student?.rollNo?.toUpperCase().replace(/[^a-zA-Z0-9]/g, '');
      const relativePath = cleanRollNo ? `Students/${cleanRollNo}` : undefined;
      await driveService.deleteFileById(item.proofDriveId, relativePath).catch(() => {});
    }

    await deleteAchievementRecord(item.id);
    return { message: 'Deleted successfully' };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    console.error(`[achievement.service:deleteAchievement] Failed id=${id}, studentId=${studentId}:`, err);
    throw err;
  }
}

export async function getAchievementMediaForOwner(studentId: string, id: string): Promise<string> {
  const item = await findPortfolioItem('achievement', id, studentId) as { proofDriveId?: string | null } | null;
  if (!item?.proofDriveId) {
    throw new NotFoundError('Achievement proof file not found.', 'MEDIA_NOT_FOUND');
  }
  return item.proofDriveId;
}
