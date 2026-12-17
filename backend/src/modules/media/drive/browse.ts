import fs from 'fs';
import path from 'path';
import { UpstreamError } from '../../../utils/appError';
import { withDriveRetry } from './retry';
import {
  DriveContext,
  DriveFolderSummary,
  DriveFolderVideoItem,
  DriveFolderVideoListResult,
} from './types';

const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';

export function parseDurationMillisToSec(durationMillis?: string | number | null): number | null {
  if (durationMillis === undefined || durationMillis === null || durationMillis === '') {
    return null;
  }
  const parsed = Number(durationMillis);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return Math.round(parsed / 1000);
}

function collectMockFolderVideos(mockBaseDir: string, folderId: string): DriveFolderVideoItem[] {
  if (!fs.existsSync(mockBaseDir)) return [];

  // Map mock_folder_Courses_my_slug -> Courses/my_slug fallback check
  const candidates: string[] = [];
  if (folderId.startsWith('mock_folder_')) {
    const suffix = folderId.slice('mock_folder_'.length);
    if (suffix.startsWith('Courses_')) {
      candidates.push(path.join(mockBaseDir, 'Courses', suffix.slice('Courses_'.length)));
    }
    candidates.push(path.join(mockBaseDir, suffix.replace(/_/g, path.sep)));
  } else {
    candidates.push(path.join(mockBaseDir, folderId));
  }

  const targetDir = candidates.find((dir) => fs.existsSync(dir) && fs.statSync(dir).isDirectory());
  if (!targetDir) return [];

  const seenIds = new Set<string>();
  const items: DriveFolderVideoItem[] = [];

  for (const entry of fs.readdirSync(targetDir)) {
    if (!entry.endsWith('.meta.json')) continue;
    try {
      const fullPath = path.join(targetDir, entry);
      const raw = JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as Record<string, unknown>;
      const id = typeof raw.id === 'string' ? raw.id : null;
      const mimeType = typeof raw.mimeType === 'string'
        ? raw.mimeType
        : typeof raw.mimetype === 'string'
          ? raw.mimetype
          : '';
      if (!id || seenIds.has(id) || !mimeType.startsWith('video/')) continue;
      seenIds.add(id);

      const stat = fs.statSync(fullPath);
      const sizeVal = typeof raw.size === 'number' ? raw.size : Number(raw.size);
      items.push({
        id,
        name: typeof raw.name === 'string' ? raw.name : typeof raw.fileName === 'string' ? raw.fileName : `${id}.mp4`,
        mimeType,
        sizeBytes: Number.isFinite(sizeVal) ? sizeVal : null,
        durationSec: parseDurationMillisToSec(raw.durationMillis as string | number | undefined),
        thumbnailLink: null,
        modifiedTime: stat.mtime.toISOString(),
      });
    } catch {
      // Ignore unreadable mock metadata files
    }
  }

  return items;
}

/**
 * Validates that a Google Drive folder exists, is not trashed, and has the folder MIME type.
 */
export async function validateDriveFolder(
  ctx: DriveContext,
  folderId: string,
): Promise<DriveFolderSummary | null> {
  if (!folderId || typeof folderId !== 'string') return null;
  const trimmed = folderId.trim();
  if (!trimmed) return null;

  if (ctx.isMock || !ctx.drive || trimmed.startsWith('mock_')) {
    if (trimmed.startsWith('mock_file_')) return null;
    return {
      id: trimmed,
      name: trimmed.replace(/^mock_folder_/, '') || 'Course Folder',
    };
  }

  try {
    const res = await withDriveRetry(
      () =>
        ctx.drive!.files.get({
          fileId: trimmed,
          fields: 'id, name, mimeType, trashed',
          supportsAllDrives: true,
        }),
      { label: 'files.get.folder' },
    );

    const data = res.data;
    if (!data || !data.id || data.trashed) {
      return null;
    }
    if (data.mimeType !== DRIVE_FOLDER_MIME) {
      return null;
    }

    return {
      id: data.id,
      name: data.name || 'Untitled Folder',
    };
  } catch {
    return null;
  }
}

/**
 * Lists video files inside a Google Drive folder (single page of up to 50 items).
 */
export async function listFolderVideos(
  ctx: DriveContext,
  folderId: string,
  pageToken?: string,
): Promise<DriveFolderVideoListResult> {
  if (!folderId || typeof folderId !== 'string' || !folderId.trim()) {
    return { files: [], nextPageToken: null };
  }
  const trimmed = folderId.trim();

  if (ctx.isMock || !ctx.drive || trimmed.startsWith('mock_')) {
    return {
      files: collectMockFolderVideos(ctx.mockBaseDir, trimmed),
      nextPageToken: null,
    };
  }

  const escapedFolderId = trimmed.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const query = `'${escapedFolderId}' in parents and mimeType contains 'video/' and trashed = false`;

  try {
    const res = await withDriveRetry(
      () =>
        ctx.drive!.files.list({
          q: query,
          supportsAllDrives: true,
          includeItemsFromAllDrives: true,
          pageSize: 50,
          ...(pageToken ? { pageToken } : {}),
          fields:
            'nextPageToken, files(id, name, mimeType, size, videoMediaMetadata(durationMillis), thumbnailLink, modifiedTime)',
        }),
      { label: 'files.list.folderVideos' },
    );

    const files: DriveFolderVideoItem[] = (res.data.files || [])
      .filter((f) => Boolean(f.id))
      .map((f) => {
        const parsedSize = f.size !== undefined && f.size !== null ? parseInt(String(f.size), 10) : NaN;
        return {
          id: f.id!,
          name: f.name || 'Untitled Video',
          mimeType: f.mimeType || 'video/mp4',
          sizeBytes: Number.isFinite(parsedSize) ? parsedSize : null,
          durationSec: parseDurationMillisToSec(f.videoMediaMetadata?.durationMillis),
          thumbnailLink: f.thumbnailLink || null,
          modifiedTime: f.modifiedTime || null,
        };
      });

    return {
      files,
      nextPageToken: res.data.nextPageToken || null,
    };
  } catch (err) {
    throw new UpstreamError(
      `Failed to list Drive folder videos: ${err instanceof Error ? err.message : String(err)}`,
      502,
      'google-drive',
    );
  }
}
