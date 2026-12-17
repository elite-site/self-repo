import fs from 'fs';
import os from 'os';
import path from 'path';
import { Readable } from 'stream';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { env } from '../src/config/env';
import {
  DriveService,
  extractDriveFolderId,
  withDriveRetry,
  isRetryableDriveError,
} from '../src/modules/media/drive';
import { resolveCourseFolder, sanitizeCourseKey } from '../src/modules/media/drive/folders';
import { validateDriveFolder, listFolderVideos } from '../src/modules/media/drive/browse';
import { verifyUploadedVideoFile } from '../src/modules/media/drive/upload';
import { createResumableUploadSession, streamUploadToDrive } from '../src/modules/media/drive/resumable';
import { getFileStream } from '../src/modules/media/drive/fileStream';
import { getStorageQuota } from '../src/modules/media/drive/quota';
import { DriveContext } from '../src/modules/media/drive/types';
import { mediaRepo } from '../src/modules/media';

function makeMockCtx(tmpDir: string, overrides?: Partial<DriveContext>): DriveContext {
  return {
    drive: null,
    isMock: true,
    mockBaseDir: tmpDir,
    oauthClient: null,
    serviceAccountAuth: null,
    viewerPermissionCache: new Set<string>(),
    anyoneReadableCache: new Map<string, number>(),
    negativePermissionCache: new Map<string, number>(),
    folderMemoryCache: new Map<string, string>(),
    fileMetadataCache: new Map(),
    directLinkProbeCache: new Map(),
    ...overrides,
  };
}

function makeDriveMockCtx(tmpDir: string, driveImpl: Record<string, any>): DriveContext {
  return makeMockCtx(tmpDir, {
    isMock: false,
    drive: driveImpl as any,
    serviceAccountAuth: {
      getAccessToken: vi.fn().mockResolvedValue('mock_access_token'),
    } as any,
  });
}

describe('Drive Course Media & Resiliency', () => {
  let tmpDir: string;
  const originalFetch = global.fetch;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'drive-course-test-'));
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  describe('extractDriveFolderId', () => {
    it('extracts folder ID from standard, /u/N/, and ?id= URLs and plain IDs', () => {
      expect(extractDriveFolderId('https://drive.google.com/drive/folders/1AbC_dEf-123?usp=sharing')).toBe('1AbC_dEf-123');
      expect(extractDriveFolderId('https://drive.google.com/drive/u/0/folders/1AbC_dEf-123')).toBe('1AbC_dEf-123');
      expect(extractDriveFolderId('https://drive.google.com/drive/u/2/folders/1AbC_dEf-123/')).toBe('1AbC_dEf-123');
      expect(extractDriveFolderId('https://drive.google.com/open?id=1AbC_dEf-123')).toBe('1AbC_dEf-123');
      expect(extractDriveFolderId('  1AbC_dEf-123  ')).toBe('1AbC_dEf-123');
    });

    it('rejects file URLs and empty/invalid inputs', () => {
      expect(extractDriveFolderId('https://drive.google.com/file/d/1AbC_dEf-123/view')).toBeNull();
      expect(extractDriveFolderId('')).toBeNull();
      expect(extractDriveFolderId('   ')).toBeNull();
      expect(extractDriveFolderId(null)).toBeNull();
      expect(extractDriveFolderId(undefined)).toBeNull();
    });
  });

  describe('withDriveRetry', () => {
    it('detects retryable HTTP and network errors accurately', () => {
      expect(isRetryableDriveError({ status: 429 })).toBe(true);
      expect(isRetryableDriveError({ response: { status: 500 } })).toBe(true);
      expect(isRetryableDriveError({ code: 502 })).toBe(true);
      expect(isRetryableDriveError({ status: 503 })).toBe(true);
      expect(isRetryableDriveError({ code: 'ECONNRESET' })).toBe(true);
      expect(isRetryableDriveError({ cause: { code: 'ETIMEDOUT' } })).toBe(true);

      expect(isRetryableDriveError({ status: 404 })).toBe(false);
      expect(isRetryableDriveError({ status: 403 })).toBe(false);
      expect(isRetryableDriveError(new Error('bad input'))).toBe(false);
    });

    it('retries transient errors up to 3 attempts and succeeds', async () => {
      let calls = 0;
      const result = await withDriveRetry(
        async () => {
          calls++;
          if (calls === 1) throw Object.assign(new Error('rate limit'), { status: 429 });
          if (calls === 2) throw Object.assign(new Error('reset'), { code: 'ECONNRESET' });
          return 'ok';
        },
        { baseDelayMs: 1, maxDelayMs: 5, label: 'test.op' },
      );

      expect(result).toBe('ok');
      expect(calls).toBe(3);
    });

    it('stops at maxAttempts (3) and rethrows on persistent transient error', async () => {
      let calls = 0;
      await expect(
        withDriveRetry(
          async () => {
            calls++;
            throw Object.assign(new Error('unavailable'), { status: 503 });
          },
          { baseDelayMs: 1, maxDelayMs: 5, label: 'test.fail' },
        ),
      ).rejects.toThrow('unavailable');
      expect(calls).toBe(3);
    });

    it('does not retry non-retryable errors', async () => {
      let calls = 0;
      await expect(
        withDriveRetry(
          async () => {
            calls++;
            throw Object.assign(new Error('not found'), { status: 404 });
          },
          { baseDelayMs: 1, maxDelayMs: 5 },
        ),
      ).rejects.toThrow('not found');
      expect(calls).toBe(1);
    });
  });

  describe('resolveCourseFolder', () => {
    it('sanitizes course keys safely against path traversal', () => {
      expect(sanitizeCourseKey('../../etc/passwd')).toBe('etc-passwd');
      expect(sanitizeCourseKey('  Web Dev / 101  ')).toBe('Web-Dev-101');
      expect(sanitizeCourseKey('...')).toBe('course');
      expect(sanitizeCourseKey('fullstack-2026')).toBe('fullstack-2026');
    });

    it('creates deterministic mock folder under Courses/<safeCourseKey>', async () => {
      const ctx = makeMockCtx(tmpDir);
      const res = await resolveCourseFolder(ctx, '../intro-to-ai/2026');
      expect(res.relativePath).toBe('Courses/intro-to-ai-2026');
      expect(res.folderId).toBe('mock_folder_Courses_intro-to-ai-2026');
      expect(fs.existsSync(path.join(tmpDir, 'Courses', 'intro-to-ai-2026'))).toBe(true);
    });

    it('resolves and caches Courses/<safeCourseKey> in Drive API mode with retry', async () => {
      vi.spyOn(mediaRepo, 'findFolderCache').mockResolvedValue(null);
      vi.spyOn(mediaRepo, 'upsertFolderCache').mockResolvedValue(undefined as any);

      const listMock = vi
        .fn()
        .mockRejectedValueOnce(Object.assign(new Error('503'), { status: 503 }))
        .mockResolvedValueOnce({ data: { files: [{ id: 'courses_root_id', name: 'Courses' }] } })
        .mockResolvedValueOnce({ data: { files: [] } });
      const createMock = vi.fn().mockResolvedValue({ data: { id: 'course_folder_id' } });
      const setPerm = vi.fn().mockResolvedValue(true);

      const ctx = makeDriveMockCtx(tmpDir, {
        files: { list: listMock, create: createMock },
      });

      const res = await resolveCourseFolder(ctx, 'ds-algo-101', setPerm);
      expect(res).toEqual({
        folderId: 'course_folder_id',
        relativePath: 'Courses/ds-algo-101',
      });
      expect(listMock).toHaveBeenCalledTimes(3);
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          requestBody: expect.objectContaining({
            name: 'ds-algo-101',
            mimeType: 'application/vnd.google-apps.folder',
            parents: ['courses_root_id'],
          }),
        }),
      );
      expect(setPerm).toHaveBeenCalledWith('course_folder_id');
    });
  });

  describe('validateDriveFolder & listFolderVideos', () => {
    it('validates Drive folder MIME type and trashed flag', async () => {
      const mockCtx = makeMockCtx(tmpDir);
      expect(await validateDriveFolder(mockCtx, 'mock_folder_Courses_abc')).toEqual({
        id: 'mock_folder_Courses_abc',
        name: 'Courses_abc',
      });
      expect(await validateDriveFolder(mockCtx, 'mock_file_123')).toBeNull();

      const getMock = vi
        .fn()
        .mockResolvedValueOnce({
          data: {
            id: 'fld_1',
            name: 'DSA Lectures',
            mimeType: 'application/vnd.google-apps.folder',
            trashed: false,
          },
        })
        .mockResolvedValueOnce({
          data: {
            id: 'file_1',
            name: 'not-a-folder.mp4',
            mimeType: 'video/mp4',
            trashed: false,
          },
        })
        .mockResolvedValueOnce({
          data: {
            id: 'fld_trashed',
            name: 'Old',
            mimeType: 'application/vnd.google-apps.folder',
            trashed: true,
          },
        });

      const driveCtx = makeDriveMockCtx(tmpDir, { files: { get: getMock } });
      expect(await validateDriveFolder(driveCtx, 'fld_1')).toEqual({
        id: 'fld_1',
        name: 'DSA Lectures',
      });
      expect(await validateDriveFolder(driveCtx, 'file_1')).toBeNull();
      expect(await validateDriveFolder(driveCtx, 'fld_trashed')).toBeNull();
    });

    it('lists folder videos with durationMillis converted to durationSec', async () => {
      const listMock = vi.fn().mockResolvedValue({
        data: {
          nextPageToken: 'next_tok_2',
          files: [
            {
              id: 'vid_1',
              name: '01-intro.mp4',
              mimeType: 'video/mp4',
              size: '52428800',
              videoMediaMetadata: { durationMillis: '125400' },
              thumbnailLink: 'https://lh3.googleusercontent.com/thumb1',
              modifiedTime: '2026-10-01T10:00:00.000Z',
            },
            {
              id: 'vid_2',
              name: '02-deep-dive.webm',
              mimeType: 'video/webm',
              size: null,
              videoMediaMetadata: undefined,
              thumbnailLink: null,
              modifiedTime: '2026-10-02T10:00:00.000Z',
            },
          ],
        },
      });

      const driveCtx = makeDriveMockCtx(tmpDir, { files: { list: listMock } });
      const res = await listFolderVideos(driveCtx, 'fld_1', 'tok_1');

      expect(listMock).toHaveBeenCalledWith({
        q: "'fld_1' in parents and mimeType contains 'video/' and trashed = false",
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
        pageSize: 50,
        pageToken: 'tok_1',
        fields:
          'nextPageToken, files(id, name, mimeType, size, videoMediaMetadata(durationMillis), thumbnailLink, modifiedTime)',
      });

      expect(res).toEqual({
        nextPageToken: 'next_tok_2',
        files: [
          {
            id: 'vid_1',
            name: '01-intro.mp4',
            mimeType: 'video/mp4',
            sizeBytes: 52428800,
            durationSec: 125,
            thumbnailLink: 'https://lh3.googleusercontent.com/thumb1',
            modifiedTime: '2026-10-01T10:00:00.000Z',
          },
          {
            id: 'vid_2',
            name: '02-deep-dive.webm',
            mimeType: 'video/webm',
            sizeBytes: null,
            durationSec: null,
            thumbnailLink: null,
            modifiedTime: '2026-10-02T10:00:00.000Z',
          },
        ],
      });
    });

    it('lists mock folder videos written via streamUploadToDrive', async () => {
      const mockCtx = makeMockCtx(tmpDir);
      const { folderId, relativePath } = await resolveCourseFolder(mockCtx, 'mock-course');
      await streamUploadToDrive(
        mockCtx,
        null,
        'video/mp4',
        11,
        Readable.from(Buffer.from('hello-video')),
        undefined,
        { relativePath, fileName: 'lesson1.mp4' },
      );

      const list = await listFolderVideos(mockCtx, folderId);
      expect(list.files).toHaveLength(1);
      expect(list.files[0].name).toBe('lesson1.mp4');
      expect(list.files[0].sizeBytes).toBe(11);
      expect(list.files[0].mimeType).toBe('video/mp4');
    });
  });

  describe('DriveService.getFileMetadata & verifyUploadedVideoFile', () => {
    it('returns durationSec from videoMediaMetadata in getFileMetadata', async () => {
      const service = new DriveService();
      const getMock = vi.fn().mockResolvedValue({
        data: {
          id: 'drive_vid_1',
          mimeType: 'video/mp4',
          size: '10485760',
          name: 'lecture.mp4',
          trashed: false,
          videoMediaMetadata: { durationMillis: '360500' },
        },
      });
      (service as any).ctx.isMock = false;
      (service as any).ctx.drive = { files: { get: getMock } };

      const meta = await service.getFileMetadata('drive_vid_1');
      expect(getMock).toHaveBeenCalledWith({
        fileId: 'drive_vid_1',
        supportsAllDrives: true,
        fields: 'id,mimeType,size,name,trashed,videoMediaMetadata(durationMillis)',
      });
      expect(meta).toEqual({
        id: 'drive_vid_1',
        mimeType: 'video/mp4',
        sizeBytes: 10485760,
        name: 'lecture.mp4',
        durationSec: 361,
      });
    });

    it('supports both student positional args and admin options in verifyUploadedVideoFile', async () => {
      const getMock = vi.fn().mockResolvedValue({
        data: {
          id: 'vid_abc',
          name: 'lecture1.mp4',
          size: '2048000',
          mimeType: 'video/mp4',
          parents: ['course_fld_1'],
          trashed: false,
          videoMediaMetadata: { durationMillis: '90000' },
        },
      });
      const driveCtx = makeDriveMockCtx(tmpDir, { files: { get: getMock } });
      const setPerm = vi.fn().mockResolvedValue(true);

      // Legacy positional student signature: fails when folder mismatches
      const wrongFolder = await verifyUploadedVideoFile(
        driveCtx,
        'vid_abc',
        'student_fld_other',
        5 * 1024 * 1024,
        setPerm,
      );
      expect(wrongFolder.valid).toBe(false);

      // Options signature without expectedFolderId & with setViewerPermission: false
      const adminNoFolder = await verifyUploadedVideoFile(
        driveCtx,
        'vid_abc',
        { setViewerPermission: false },
        setPerm,
      );
      expect(adminNoFolder.valid).toBe(true);
      expect(adminNoFolder.fileMeta).toEqual({
        id: 'vid_abc',
        name: 'lecture1.mp4',
        size: 2048000,
        sizeBytes: 2048000,
        mimeType: 'video/mp4',
        durationSec: 90,
      });
      expect(setPerm).not.toHaveBeenCalled();

      // Options signature with matching expectedFolderId & setViewerPermission: true
      const adminWithFolder = await verifyUploadedVideoFile(
        driveCtx,
        'vid_abc',
        { expectedFolderId: 'course_fld_1', maxBytes: 1024 },
        setPerm,
      );
      expect(adminWithFolder.valid).toBe(false);
      expect(adminWithFolder.error).toContain('exceeds maximum allowed size');

      const adminOk = await verifyUploadedVideoFile(
        driveCtx,
        'vid_abc',
        { expectedFolderId: 'course_fld_1', setViewerPermission: true },
        setPerm,
      );
      expect(adminOk.valid).toBe(true);
      expect(setPerm).toHaveBeenCalledWith('vid_abc');
    });

    it('uses VIDEO_MAX_FILE_MB as default maxBytes when omitted', async () => {
      const originalMaxMb = env.VIDEO_MAX_FILE_MB;
      (env as any).VIDEO_MAX_FILE_MB = 1;
      try {
        const getMock = vi.fn().mockResolvedValue({
          data: {
            id: 'vid_big',
            name: 'big.mp4',
            size: String(2 * 1024 * 1024),
            mimeType: 'video/mp4',
            parents: ['fld_1'],
            trashed: false,
          },
        });
        const driveCtx = makeDriveMockCtx(tmpDir, { files: { get: getMock } });
        const res = await verifyUploadedVideoFile(driveCtx, 'vid_big');
        expect(res.valid).toBe(false);
        expect(res.error).toContain('1 MB');
      } finally {
        (env as any).VIDEO_MAX_FILE_MB = originalMaxMb;
      }
    });
  });

  describe('createResumableUploadSession, getFileStream & getStorageQuota retries', () => {
    it('passes explicit course folderId and retries transient resumable session init', async () => {
      const listMock = vi.fn().mockResolvedValue({ data: { files: [] } });
      const driveCtx = makeDriveMockCtx(tmpDir, { files: { list: listMock } });

      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 503,
          text: async () => 'Service Unavailable',
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers({
            location: 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=abc',
          }),
        });
      global.fetch = fetchMock as any;

      const sessionUrl = await createResumableUploadSession(
        driveCtx,
        'lecture-1.mp4',
        'video/mp4',
        1024,
        'course_fld_99',
        { clientOrigin: 'https://admin.example.com' },
      );

      expect(sessionUrl).toBe('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=abc');
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const bodyArg = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(bodyArg.parents).toEqual(['course_fld_99']);
      // Object options default replaceExisting to false so existing lectures aren't deleted
      expect(listMock).not.toHaveBeenCalled();
    });

    it('retries transient errors in getFileStream and getStorageQuota', async () => {
      const getMock = vi
        .fn()
        .mockRejectedValueOnce(Object.assign(new Error('rate limit'), { status: 429 }))
        .mockResolvedValueOnce({
          data: { id: 'f1', mimeType: 'video/mp4', size: '5', md5Checksum: 'abc' },
        })
        .mockResolvedValueOnce({
          data: Readable.from(Buffer.from('12345')),
        });

      const aboutMock = vi
        .fn()
        .mockRejectedValueOnce(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' }))
        .mockResolvedValueOnce({
          data: {
            storageQuota: { limit: '1000', usage: '250', usageInDrive: '200' },
          },
        });

      const driveCtx = makeDriveMockCtx(tmpDir, {
        files: { get: getMock },
        about: { get: aboutMock },
      });

      const streamRes = await getFileStream(driveCtx, 'f1');
      expect(streamRes.sizeBytes).toBe(5);
      expect(getMock).toHaveBeenCalledTimes(3);
      streamRes.stream.destroy();

      const quota = await getStorageQuota(driveCtx);
      expect(quota).toEqual({
        limitBytes: 1000,
        usageBytes: 250,
        usageInDriveBytes: 200,
        availableBytes: 750,
      });
      expect(aboutMock).toHaveBeenCalledTimes(2);
    });
  });
});
