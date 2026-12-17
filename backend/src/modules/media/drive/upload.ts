import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { env } from '../../../config/env';
import { logger } from '../../../utils/logger';
import { parseDurationMillisToSec } from './browse';
import { withDriveRetry } from './retry';
import {
  DriveContext,
  UploadedFileData,
  StudentFolderMeta,
  DriveUploadResult,
  VerifyUploadedVideoOptions,
  VerifyUploadedVideoResult,
} from './types';

export async function uploadFile(
  ctx: DriveContext,
  file: UploadedFileData,
  fileName: string,
  parentFolderId: string,
  relativePath?: string,
  resolveFolderPath?: (rel: string, rootId?: string) => Promise<string>,
  setViewerPermission?: (id: string) => Promise<boolean>,
): Promise<string> {
  let targetFolderId = parentFolderId;
  if (relativePath && resolveFolderPath) {
    targetFolderId = await resolveFolderPath(
      relativePath,
      parentFolderId && parentFolderId !== 'root' && parentFolderId !== env.GOOGLE_DRIVE_ROOT_FOLDER_ID
        ? parentFolderId
        : env.GOOGLE_DRIVE_ROOT_FOLDER_ID,
    );
  }

  if (ctx.isMock || !ctx.drive) {
    const targetRelPath = relativePath || '';
    const dirPath = path.join(ctx.mockBaseDir, targetRelPath);
    fs.mkdirSync(dirPath, { recursive: true });
    if (fileName.includes('photo')) {
      try {
        for (const entry of fs.readdirSync(dirPath)) {
          if (entry.includes('photo') && entry !== fileName) {
            fs.rmSync(path.join(dirPath, entry), { force: true });
          }
        }
      } catch (err) {
        // Non-fatal: mock photo cleanup failure
        logger.warn('Failed cleaning previous mock photos', { error: err });
      }
    }
    const filePath = path.join(dirPath, fileName);
    fs.writeFileSync(filePath, file.buffer);
    const mockId = `mock_file_${Date.now()}_${Math.random().toString(36).substring(2, 9)}_${fileName}`;
    fs.writeFileSync(`${filePath}.meta.json`, JSON.stringify({
      id: mockId,
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
    }));
    return mockId;
  }

  try {
    const isPhoto = fileName.includes('photo');
    const query = isPhoto
      ? `'${targetFolderId}' in parents and (name contains 'photo' or name = '${fileName.replace(/'/g, "\\'")}') and trashed = false`
      : `'${targetFolderId}' in parents and name = '${fileName.replace(/'/g, "\\'")}' and trashed = false`;
    const existing = await withDriveRetry(
      () =>
        ctx.drive!.files.list({
          q: query,
          fields: 'files(id, name)',
          supportsAllDrives: true,
          pageSize: 25,
        }),
      { label: 'files.list.uploadOverride' },
    );
    if (existing.data.files && existing.data.files.length > 0) {
      for (const f of existing.data.files) {
        if (f.id) {
          await withDriveRetry(
            () => ctx.drive!.files.delete({ fileId: f.id!, supportsAllDrives: true }),
            { label: 'files.delete.uploadOverride' },
          ).catch((err) => {
            logger.warn('[Drive] Failed to discard a partial upload', { err: String(err) });
          });
        }
      }
    }
  } catch (cleanErr) {
    console.warn('[Drive] Error cleaning up old file during override:', cleanErr);
  }

  const res = await withDriveRetry(
    () =>
      ctx.drive!.files.create({
        requestBody: {
          name: fileName,
          parents: [targetFolderId],
          copyRequiresWriterPermission: false,
        },
        media: {
          mimeType: file.mimetype,
          body: Readable.from(file.buffer),
        },
        supportsAllDrives: true,
        fields: 'id, name, webViewLink, webContentLink',
      }),
    { label: 'files.create.upload' },
  );

  const fileId = res.data.id!;
  if (setViewerPermission) {
    await setViewerPermission(fileId);
  }

  return fileId;
}

export async function uploadSubmissionFiles(
  meta: StudentFolderMeta,
  files: {
    photo1?: UploadedFileData;
    photo2?: UploadedFileData;
    photo3?: UploadedFileData;
    video?: UploadedFileData;
    audio?: UploadedFileData;
  },
  resolveStudentFolder: (meta: StudentFolderMeta) => Promise<{ folderId: string; relativePath: string }>,
  uploadFileFn: (file: UploadedFileData, fileName: string, folderId: string, relPath?: string) => Promise<string>,
  cleanupFailedUpload: (fileIds: string[], folderId?: string, relPath?: string) => Promise<void>,
): Promise<DriveUploadResult> {
  const cleanRollNo = meta.rollNo.toUpperCase().replace(/[^a-zA-Z0-9]/g, '');
  const { folderId, relativePath } = await resolveStudentFolder(meta);
  const createdFileIds: string[] = [];

  try {
    let photo1DriveId: string | undefined;
    let photo2DriveId: string | undefined;
    let photo3DriveId: string | undefined;

    if (files.photo1) {
      const ext1 = path.extname(files.photo1.originalname) || '.jpg';
      photo1DriveId = await uploadFileFn(files.photo1, `${cleanRollNo}_photo1${ext1}`, folderId, relativePath);
      createdFileIds.push(photo1DriveId);
    }

    if (files.photo2) {
      const ext2 = path.extname(files.photo2.originalname) || '.jpg';
      photo2DriveId = await uploadFileFn(files.photo2, `${cleanRollNo}_photo2${ext2}`, folderId, relativePath);
      createdFileIds.push(photo2DriveId);
    }

    if (files.photo3) {
      const ext3 = path.extname(files.photo3.originalname) || '.jpg';
      photo3DriveId = await uploadFileFn(files.photo3, `${cleanRollNo}_photo3${ext3}`, folderId, relativePath);
      createdFileIds.push(photo3DriveId);
    }

    let videoDriveId: string | undefined;
    if (files.video) {
      const videoExt = path.extname(files.video.originalname) || '.mp4';
      const videoFileName = `${cleanRollNo}_video${videoExt}`;
      videoDriveId = await uploadFileFn(files.video, videoFileName, folderId, relativePath);
      createdFileIds.push(videoDriveId);
    }

    let audioDriveId: string | undefined;
    if (files.audio) {
      const audioExt = path.extname(files.audio.originalname) || '.mp3';
      audioDriveId = await uploadFileFn(files.audio, `${cleanRollNo}_audio${audioExt}`, folderId, relativePath);
      createdFileIds.push(audioDriveId);
    }

    return {
      photo1DriveId,
      photo2DriveId,
      photo3DriveId,
      videoDriveId,
      audioDriveId,
      driveFolderPath: relativePath,
    };
  } catch (error) {
    console.error('Error during file upload to Drive. Rolling back created files...', error);
    await cleanupFailedUpload(createdFileIds, folderId, relativePath);
    throw error;
  }
}

export async function verifyUploadedVideoFile(
  ctx: DriveContext,
  driveFileId: string,
  expectedFolderId: string,
  maxSizeBytes: number,
  setViewerPermission?: (id: string) => Promise<boolean>,
): Promise<VerifyUploadedVideoResult>;
export async function verifyUploadedVideoFile(
  ctx: DriveContext,
  driveFileId: string,
  options?: VerifyUploadedVideoOptions,
  setViewerPermission?: (id: string) => Promise<boolean>,
): Promise<VerifyUploadedVideoResult>;
export async function verifyUploadedVideoFile(
  ctx: DriveContext,
  driveFileId: string,
  expectedFolderIdOrOptions?: string | VerifyUploadedVideoOptions,
  maxSizeBytesOrSetPerm?: number | ((id: string) => Promise<boolean>),
  setViewerPermission?: (id: string) => Promise<boolean>,
): Promise<VerifyUploadedVideoResult> {
  if (!driveFileId || typeof driveFileId !== 'string') {
    return { valid: false, error: 'driveFileId is required' };
  }

  const defaultMaxBytes = env.VIDEO_MAX_FILE_MB * 1024 * 1024;
  let expectedFolderId: string | undefined;
  let maxBytes: number;
  let shouldSetViewerPermission: boolean;
  let permCallback: ((id: string) => Promise<boolean>) | undefined;

  if (typeof expectedFolderIdOrOptions === 'string') {
    expectedFolderId = expectedFolderIdOrOptions || undefined;
    maxBytes = typeof maxSizeBytesOrSetPerm === 'number' ? maxSizeBytesOrSetPerm : defaultMaxBytes;
    shouldSetViewerPermission = true;
    permCallback = setViewerPermission;
  } else {
    const opts = expectedFolderIdOrOptions ?? {};
    expectedFolderId = opts.expectedFolderId || undefined;
    maxBytes = opts.maxBytes ?? defaultMaxBytes;
    shouldSetViewerPermission = opts.setViewerPermission !== false;
    permCallback =
      typeof maxSizeBytesOrSetPerm === 'function' ? maxSizeBytesOrSetPerm : setViewerPermission;
  }

  if (ctx.isMock || !ctx.drive || driveFileId.startsWith('mock_')) {
    const mockSize = 1024 * 1024;
    if (mockSize > maxBytes) {
      return {
        valid: false,
        error: `Video file exceeds maximum allowed size of ${(maxBytes / 1024 / 1024).toFixed(0)} MB.`,
      };
    }
    return {
      valid: true,
      fileMeta: {
        id: driveFileId,
        name: `${driveFileId}.mp4`,
        size: mockSize,
        sizeBytes: mockSize,
        mimeType: 'video/mp4',
        durationSec: null,
      },
    };
  }

  try {
    const res = await withDriveRetry(
      () =>
        ctx.drive!.files.get({
          fileId: driveFileId,
          fields: 'id, name, size, mimeType, parents, trashed, owners, videoMediaMetadata(durationMillis)',
          supportsAllDrives: true,
        }),
      { label: 'files.get.verify' },
    );

    const file = res.data;
    if (!file || !file.id || file.trashed) {
      return { valid: false, error: 'Uploaded video file was not found or is trashed in Drive.' };
    }

    if (expectedFolderId && (!file.parents || !file.parents.includes(expectedFolderId))) {
      return { valid: false, error: 'File parent directory does not match expected folder.' };
    }

    const size = parseInt(file.size ?? '0', 10);
    if (!size || size <= 0) {
      return { valid: false, error: 'Uploaded file is empty.' };
    }
    if (size > maxBytes) {
      return {
        valid: false,
        error: `Video file exceeds maximum allowed size of ${(maxBytes / 1024 / 1024).toFixed(0)} MB.`,
      };
    }

    const mime = (file.mimeType || '').toLowerCase();
    const ALLOWED_MIMES = [
      'video/mp4',
      'video/quicktime',
      'video/webm',
      'video/x-matroska',
      'video/matroska',
    ];
    if (!ALLOWED_MIMES.includes(mime)) {
      return { valid: false, error: 'Uploaded file is not a supported video MIME type.' };
    }

    const ext = path.extname(file.name || '').toLowerCase().replace(/^\./, '');
    const ALLOWED_EXTS = ['mp4', 'mov', 'webm', 'mkv'];
    if (ext && !ALLOWED_EXTS.includes(ext)) {
      return { valid: false, error: 'Unsupported file extension.' };
    }

    if (shouldSetViewerPermission && permCallback) {
      permCallback(driveFileId).catch((err) => {
        logger.warn('[Drive] Failed to grant viewer permission', { err: String(err) });
      });
    }

    const durationSec = parseDurationMillisToSec(file.videoMediaMetadata?.durationMillis);

    return {
      valid: true,
      fileMeta: {
        id: file.id,
        name: file.name || `${driveFileId}.mp4`,
        size,
        sizeBytes: size,
        mimeType: mime,
        durationSec,
      },
    };
  } catch (err: any) {
    console.error('[Drive] Error verifying uploaded video file:', err);
    return { valid: false, error: `Failed to verify file in Drive: ${err?.message || err}` };
  }
}
