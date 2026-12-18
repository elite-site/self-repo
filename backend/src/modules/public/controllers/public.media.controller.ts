import { NextFunction, Request, Response } from 'express';
import * as service from '../public.service';
import { driveService } from '../../media';
import { AppError, NotFoundError, ValidationError } from '../../../utils/appError';
import { logger } from '../../../utils/logger';

const REDIRECTABLE_TYPES = new Set(['video']);
const ALLOWED_STREAM_TYPES = new Set(['certificate', 'achievement', 'resume', 'photo', 'video']);

export async function getMediaThumbnail(req: Request, res: Response): Promise<void> {
  const { type, id } = req.params;
  if (!id || !type) {
    throw new ValidationError('Type and ID are required.');
  }

  try {
    let record: any = null;
    let driveFileId: string | null = null;
    let thumbnail: Buffer | null = null;

    if (type === 'certificate') {
      record = await service.findCertificateById(id);
      driveFileId = record?.fileDriveId ?? null;
    } else if (type === 'achievement') {
      record = await service.findAchievementById(id);
      driveFileId = record?.proofDriveId ?? null;
    } else if (type === 'resume') {
      record = await service.findResumeById(id);
      driveFileId = record?.driveFileId ?? null;
    } else if (type === 'video') {
      record = await service.findIntroVideoById(id);
      driveFileId = record?.driveFileId ?? null;
      if (!record) {
        const sub = await service.findSubmissionByIdOrRollNo(id);
        if (sub?.videoDriveId) {
          const iv = sub.rollNo ? await service.findIntroVideoByRollNo(sub.rollNo) : null;
          if (!iv || (iv.status === 'APPROVED' && iv.isPublic)) {
            driveFileId = sub.videoDriveId;
            if (iv) record = iv;
          }
        }
      }

      if (!driveFileId || !driveFileId.trim()) {
        const svg = service.getThumbnailPlaceholderSvg('video');
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.status(200).send(svg);
        return;
      }
    }

    if (!req.query.t && record?.thumbnail) {
      const matchesCurrentVideo = !record.driveFileId || !driveFileId || record.driveFileId === driveFileId;
      if (matchesCurrentVideo) {
        thumbnail = Buffer.isBuffer(record.thumbnail) ? record.thumbnail : Buffer.from(record.thumbnail);
      }
    }

    const versionKey = driveFileId || id;
    const etag = `"${service.buildMediaVersionToken(versionKey)}"`;

    if (req.headers['if-none-match'] === etag && !req.query.t) {
      res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
      res.setHeader('ETag', etag);
      res.status(304).end();
      return;
    }

    if (!thumbnail && driveFileId) {
      try {
        const generated = await driveService.generateThumbnail(driveFileId, type as 'video' | 'resume' | 'certificate' | 'achievement');
        if (generated) {
          thumbnail = generated;
          if (type === 'resume') {
            await service.updateResumeThumbnail(id, generated);
          } else if (type === 'video') {
            if (record?.id) {
              await service.updateVideoThumbnail(record.id, generated);
            } else {
              await service.updateVideoThumbnailByDriveId(driveFileId, generated);
            }
          } else if (type === 'achievement') {
            await service.updateAchievementThumbnail(id, generated);
          } else if (type === 'certificate') {
            await service.updateCertificateThumbnail(id, generated);
          }
        }
      } catch (genErr) {
        // Non-fatal: a thumbnail is a convenience, the placeholder below is an
        // acceptable response and generating it must never fail the request.
        logger.warn('[thumbnail] Lazy generation failed', { type, id, error: genErr });
      }
    }

    if (thumbnail) {
      res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
      res.setHeader('ETag', etag);
      res.setHeader('Content-Type', 'image/webp');
      res.status(200).send(thumbnail);
    } else {
      const svg = service.getThumbnailPlaceholderSvg(type);
      res.setHeader('Content-Type', 'image/svg+xml');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.status(200).send(svg);
    }
  } catch (err) {
    // Non-fatal: browsers render a broken-image icon for a JSON error, so this
    // endpoint always answers with a placeholder image instead.
    logger.warn('[thumbnail] Error serving thumbnail', {
      type: req.params?.type,
      id: req.params?.id,
      error: err,
    });
    if (!res.headersSent) {
      const svg = service.getThumbnailPlaceholderSvg(req.params?.type || 'document');
      res.setHeader('Content-Type', 'image/svg+xml');
      res.status(200).send(svg);
    }
  }
}

export async function streamPublicMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { type, fileId } = req.params;
    if (!fileId) {
      throw new ValidationError('File ID is required.');
    }
    if (!ALLOWED_STREAM_TYPES.has(type)) {
      throw new NotFoundError('Requested media could not be found or loaded.', 'MEDIA_NOT_FOUND');
    }

    const cacheKey = `${type}:${fileId}`;
    if (req.query.t || req.query.v) {
      service.mediaDriveIdCache.delete(cacheKey);
    }
    let resolvedDriveId: string | null = service.mediaDriveIdCache.get(cacheKey) || null;
    if (!resolvedDriveId) {
      if (type === 'certificate') {
        const cert = await service.findCertificateById(fileId);
        if (cert?.fileDriveId) resolvedDriveId = cert.fileDriveId;
      } else if (type === 'achievement') {
        const ach = await service.findAchievementById(fileId);
        if (ach?.proofDriveId) resolvedDriveId = ach.proofDriveId;
      } else if (type === 'resume') {
        const resRec = await service.findResumeById(fileId);
        if (resRec?.driveFileId) resolvedDriveId = resRec.driveFileId;
      } else if (type === 'photo') {
        const prof = await service.findStudentProfileByIdOrStudent(fileId);
        if (prof?.photoDriveId) resolvedDriveId = prof.photoDriveId;
      } else if (type === 'video') {
        const vid = await service.findIntroVideoForPublicMedia(fileId);
        if (vid?.driveFileId) {
          resolvedDriveId = vid.driveFileId;
        } else {
          const sub = await service.findSubmissionByIdOrRollNo(fileId);
          if (sub?.videoDriveId) {
            const iv = sub.rollNo ? await service.findIntroVideoByRollNo(sub.rollNo) : null;
            if (!iv || (iv.status === 'APPROVED' && iv.isPublic)) {
              resolvedDriveId = sub.videoDriveId;
            }
          }
        }
      }
      if (resolvedDriveId) {
        service.mediaDriveIdCache.set(cacheKey, resolvedDriveId);
      }
    }

    if (!resolvedDriveId) {
      throw new NotFoundError('Requested media could not be found or loaded.', 'MEDIA_NOT_FOUND');
    }

    await service.streamSafeDriveMedia(req, res, next, {
      driveFileId: resolvedDriveId,
      downloadBaseName: `${type}-${fileId}`,
      cacheControl: 'private, max-age=3600',
      allowRedirect: REDIRECTABLE_TYPES.has(type),
    });
  } catch (err) {
    if (res.headersSent) {
      logger.error('[public media] Stream failed after headers were sent', { error: err });
      res.end();
      return;
    }
    // Public media only ever means "here is the file" or "not found".
    if (err instanceof AppError) throw err;
    throw new NotFoundError('Requested media could not be found or loaded.', 'MEDIA_NOT_FOUND');
  }
}
