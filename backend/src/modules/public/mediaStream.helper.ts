import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { driveService } from '../media';
import { logger } from '../../utils/logger';

export const SAFE_INLINE_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const SAFE_MIME_EXTENSIONS: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

/**
 * Produces an opaque, deterministic cache-busting / ETag token so raw
 * storage file IDs are never exposed in URLs or HTTP headers.
 */
export function buildMediaVersionToken(rawId: string): string {
  return crypto.createHash('sha256').update(rawId).digest('hex').slice(0, 16);
}

export async function streamSafeDriveMedia(
  req: Request,
  res: Response,
  next: NextFunction,
  options: {
    driveFileId: string;
    downloadBaseName: string;
    cacheControl?: string;
    allowRedirect?: boolean;
    relativePath?: string;
  },
): Promise<void> {
  const {
    driveFileId,
    downloadBaseName,
    cacheControl = 'private, max-age=3600',
    allowRedirect = false,
    relativePath,
  } = options;

  const etag = `"${buildMediaVersionToken(driveFileId)}"`;
  if (req.headers['if-none-match'] === etag) {
    res.setHeader('Cache-Control', cacheControl);
    res.setHeader('ETag', etag);
    res.status(304).end();
    return;
  }

  const forceStream =
    req.query.stream === '1' ||
    req.query.stream === 'true' ||
    req.query.proxy === 'true' ||
    req.query.proxy === '1';

  if (!forceStream && allowRedirect && driveService.canRedirectToDrive()) {
    const directLink = driveService.getDirectLink(driveFileId);
    if (directLink && (await driveService.isPubliclyReadable(driveFileId))) {
      const probeOk = await driveService.probeDirectLink(directLink, driveFileId);
      if (probeOk) {
        res.setHeader('Cache-Control', cacheControl);
        res.setHeader('ETag', etag);
        res.redirect(302, directLink);
        return;
      }
      logger.warn('[PublicMedia] Direct link probe failed, falling back to proxy stream', {
        downloadBaseName,
      });
    }
  }

  const { stream, mimeType, size, contentRange } = await driveService.streamDriveFile(
    driveFileId,
    relativePath,
    req.headers.range,
  );

  const normalizedMime = (mimeType || '').split(';')[0].trim().toLowerCase();
  const isAllowedInlineMime = SAFE_INLINE_MIMES.has(normalizedMime);
  const effectiveMime = isAllowedInlineMime ? normalizedMime : 'application/octet-stream';

  res.setHeader('Content-Type', effectiveMime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('ETag', etag);

  const forceDownload = !isAllowedInlineMime || req.query.download === '1' || req.query.download === 'true';
  if (forceDownload) {
    const safeExt = SAFE_MIME_EXTENSIONS[effectiveMime] || '';
    const safeName = downloadBaseName.replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}${safeExt}"`);
  }

  if (contentRange) {
    res.setHeader('Content-Range', `bytes ${contentRange.start}-${contentRange.end}/${contentRange.total}`);
    res.setHeader('Content-Length', String(contentRange.end - contentRange.start + 1));
    res.status(206);
  } else if (size !== undefined) {
    res.setHeader('Content-Length', String(size));
    res.status(200);
  } else {
    res.status(200);
  }

  stream.on('error', (streamErr) => {
    logger.error('[public media] Stream failed', { downloadBaseName, error: streamErr });
    if (!res.headersSent) {
      next(streamErr);
    } else {
      res.end();
    }
  });
  stream.pipe(res);
}
