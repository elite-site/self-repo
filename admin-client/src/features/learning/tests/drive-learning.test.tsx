import type { ReactElement } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createQueryClient } from '@/shared/lib/queryClient';
import { apiClient } from '@/shared/api/client';
import {
  DEFAULT_DRIVE_CHUNK_SIZE,
  uploadCourseVideoToDrive,
  validateVideoFile,
} from '@/shared/api/driveUpload';
import { learningAdminApi } from '../api';
import { CourseFormModal } from '../components/CourseFormModal';
import { LessonListEditor } from '../components/LessonListEditor';
import { DriveFolderImportModal } from '../components/DriveFolderImportModal';
import { AdminLessonItem } from '../types';

const renderWithQuery = (ui: ReactElement) =>
  render(<QueryClientProvider client={createQueryClient()}>{ui}</QueryClientProvider>);

describe('driveUpload helper', () => {
  const OriginalXHR = globalThis.XMLHttpRequest;
  const OriginalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.XMLHttpRequest = OriginalXHR;
    globalThis.fetch = OriginalFetch;
  });

  it('validates allowed extensions, MIME types, and size limits', async () => {
    const badFile = new File(['hello'], 'notes.pdf', { type: 'application/pdf' });
    const badRes = await validateVideoFile(badFile);
    expect(badRes.valid).toBe(false);
    expect(badRes.error).toMatch(/Unsupported video format/i);

    const bigFile = new File(['x'], 'lecture.mp4', { type: 'video/mp4' });
    const bigRes = await validateVideoFile(bigFile, 0); // invalid maxBytes = 0
    expect(bigRes.valid).toBe(false);
    expect(bigRes.error).toMatch(/under/i);

    const validMkv = new File([new Uint8Array(1024)], 'lecture.mkv', { type: '' });
    const validRes = await validateVideoFile(validMkv);
    expect(validRes.valid).toBe(true);
    expect(validRes.mimeType).toBe('video/x-matroska');
  });

  it('extracts local video duration via <video preload="metadata"> when available', async () => {
    const createObjectURLSpy = vi.fn(() => 'blob:mock-video');
    const revokeObjectURLSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURLSpy, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURLSpy, configurable: true });

    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreateElement(tagName);
      if (tagName.toLowerCase() === 'video') {
        Object.defineProperty(el, 'duration', { value: 124.6, configurable: true });
        setTimeout(() => {
          el.onloadedmetadata?.(new Event('loadedmetadata'));
        }, 0);
      }
      return el;
    });

    const mp4File = new File([new Uint8Array(2048)], 'intro.mp4', { type: 'video/mp4' });
    const res = await validateVideoFile(mp4File);
    expect(res.valid).toBe(true);
    expect(res.durationSec).toBe(125);
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-video');
  });

  it('uploads 8 MB chunks to Drive with 308 Resume Incomplete recovery and completes upload', async () => {
    const totalSize = DEFAULT_DRIVE_CHUNK_SIZE + 1024; // > 8 MB (2 chunks)
    const file = new File([new Uint8Array(totalSize)], 'architecture.mp4', { type: 'video/mp4' });

    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (url) => {
      if (url.endsWith('/videos/session')) {
        return {
          data: {
            sessionUrl: 'https://upload.googleapis.com/session-123',
            chunkSize: DEFAULT_DRIVE_CHUNK_SIZE,
            driveFolderId: 'folder-1',
          },
        } as any;
      }
      if (url.endsWith('/videos/complete')) {
        return {
          data: {
            success: true,
            driveFileId: 'drive-file-999',
            fileName: 'architecture.mp4',
            mimeType: 'video/mp4',
            sizeBytes: totalSize,
            durationSec: 420,
          },
        } as any;
      }
      throw new Error(`Unexpected POST ${url}`);
    });

    const sentHeaders: Array<Record<string, string>> = [];
    let callIndex = 0;

    class MockXHR {
      upload: { onprogress?: (e: any) => void } = {};
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      timeout = 0;
      status = 0;
      responseText = '';
      private headers: Record<string, string> = {};
      private respHeaders: Record<string, string> = {};

      open() {}
      setRequestHeader(k: string, v: string) {
        this.headers[k] = v;
      }
      getResponseHeader(k: string) {
        return this.respHeaders[k] ?? null;
      }
      abort() {}
      send() {
        sentHeaders.push({ ...this.headers });
        callIndex += 1;
        queueMicrotask(() => {
          if (callIndex === 1) {
            this.status = 308;
            this.respHeaders['Range'] = `bytes=0-${DEFAULT_DRIVE_CHUNK_SIZE - 1}`;
          } else {
            this.status = 200;
            this.responseText = JSON.stringify({ id: 'drive-file-999' });
          }
          this.onload?.();
        });
      }
    }

    globalThis.XMLHttpRequest = MockXHR as any;

    const progressUpdates: number[] = [];
    const result = await uploadCourseVideoToDrive({
      courseId: 'course-1',
      file,
      title: 'Architecture Intro',
      durationSec: 420,
      onProgress: (p) => progressUpdates.push(p.percent),
    });

    expect(result.driveFileId).toBe('drive-file-999');
    expect(sentHeaders).toHaveLength(2);
    expect(sentHeaders[0]['Content-Range']).toBe(`bytes 0-${DEFAULT_DRIVE_CHUNK_SIZE - 1}/${totalSize}`);
    expect(sentHeaders[1]['Content-Range']).toBe(`bytes ${DEFAULT_DRIVE_CHUNK_SIZE}-${totalSize - 1}/${totalSize}`);
    expect(postSpy).toHaveBeenCalledWith(
      '/admin/api/learning/courses/course-1/videos/complete',
      expect.objectContaining({ driveFileId: 'drive-file-999', title: 'Architecture Intro', durationSec: 420 }),
      expect.any(Object),
    );
    expect(progressUpdates[progressUpdates.length - 1]).toBe(100);
  });

  it('aborts active upload and issues DELETE cleanup on AbortSignal', async () => {
    const file = new File([new Uint8Array(2048)], 'lecture.mp4', { type: 'video/mp4' });
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        sessionUrl: 'https://upload.googleapis.com/session-abort',
        chunkSize: DEFAULT_DRIVE_CHUNK_SIZE,
        driveFolderId: 'folder-1',
      },
    } as any);

    const fetchSpy = vi.fn().mockResolvedValue({ ok: true });
    globalThis.fetch = fetchSpy as any;

    const controller = new AbortController();

    class HangingXHR {
      upload: { onprogress?: (e: any) => void } = {};
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      timeout = 0;
      aborted = false;
      open() {}
      setRequestHeader() {}
      abort() {
        this.aborted = true;
      }
      send() {
        setTimeout(() => controller.abort(), 5);
      }
    }

    globalThis.XMLHttpRequest = HangingXHR as any;

    await expect(
      uploadCourseVideoToDrive({
        courseId: 'course-1',
        file,
        signal: controller.signal,
      }),
    ).rejects.toThrow(/cancelled/i);

    expect(fetchSpy).toHaveBeenCalledWith('https://upload.googleapis.com/session-abort', {
      method: 'DELETE',
    });
  });

  it('falls back to POST /videos/stream when chunk 0 hits a CORS/network failure (status 0)', async () => {
    const file = new File([new Uint8Array(4096)], 'cors_fallback.mp4', { type: 'video/mp4' });
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        sessionUrl: 'https://upload.googleapis.com/session-cors',
        chunkSize: DEFAULT_DRIVE_CHUNK_SIZE,
        driveFolderId: 'folder-1',
      },
    } as any);
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true }) as any;

    const openedUrls: string[] = [];

    class FallbackMockXHR {
      upload: { onprogress?: (e: any) => void } = {};
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      withCredentials = false;
      timeout = 0;
      status = 0;
      responseText = '';
      private currentUrl = '';

      open(_method: string, url: string) {
        this.currentUrl = url;
        openedUrls.push(url);
      }
      setRequestHeader() {}
      abort() {}
      send() {
        queueMicrotask(() => {
          if (this.currentUrl.includes('googleapis.com')) {
            this.status = 0;
            this.onerror?.();
          } else {
            this.status = 201;
            this.responseText = JSON.stringify({
              success: true,
              driveFileId: 'stream-file-1',
              fileName: 'cors_fallback.mp4',
              mimeType: 'video/mp4',
              sizeBytes: 4096,
              durationSec: 60,
            });
            this.onload?.();
          }
        });
      }
    }

    globalThis.XMLHttpRequest = FallbackMockXHR as any;

    const result = await uploadCourseVideoToDrive({
      courseId: 'course-42',
      file,
      title: 'CORS Fallback Lecture',
    });

    expect(openedUrls).toEqual([
      'https://upload.googleapis.com/session-cors',
      '/admin/api/learning/courses/course-42/videos/stream',
    ]);
    expect(result.driveFileId).toBe('stream-file-1');
  });
});

describe('CourseFormModal Drive folder & Plan-1 parity', () => {
  it('supports Drive folder auto-create toggle and custom folder URL without emojis or raw after:bg-white', async () => {
    const onSubmit = vi.fn();
    const { baseElement } = renderWithQuery(
      <CourseFormModal open={true} onClose={vi.fn()} onSubmit={onSubmit} />,
    );

    expect(baseElement.innerHTML).not.toContain('after:bg-white');
    expect(baseElement.textContent).not.toContain('ℹ️');
    expect(baseElement.textContent).not.toContain('✨');

    fireEvent.change(screen.getByLabelText(/course title/i), { target: { value: 'Systems Design' } });

    const toggle = screen.getByLabelText(/create dedicated google drive folder/i);
    expect(toggle).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: 'Create Course' }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Systems Design',
          createDriveFolder: true,
        }),
      );
    });

    onSubmit.mockClear();
    fireEvent.click(toggle);
    const folderInput = screen.getByLabelText(/existing shared google drive folder/i);
    fireEvent.change(folderInput, {
      target: { value: 'https://drive.google.com/drive/folders/abc123XYZ' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create Course' }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          driveFolderUrl: 'https://drive.google.com/drive/folders/abc123XYZ',
        }),
      );
    });
    expect(onSubmit.mock.calls[0][0].createDriveFolder).toBeUndefined();
  });
});

describe('LessonListEditor Drive workflow & R2 cache badges', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders R2 cache status pills and triggers Pre-warm / Retry callbacks', async () => {
    const onPrewarmLesson = vi.fn().mockResolvedValue(undefined);
    const lessons: AdminLessonItem[] = [
      {
        id: 'l-ready',
        courseId: 'c-1',
        title: 'Lesson Ready',
        order: 1,
        type: 'VIDEO',
        youtubeVideoId: null,
        url: null,
        hasVideo: true,
        cacheStatus: 'READY',
        cacheSizeMb: 142,
        notes: null,
        durationSec: 600,
      },
      {
        id: 'l-copying',
        courseId: 'c-1',
        title: 'Lesson Copying',
        order: 2,
        type: 'VIDEO',
        youtubeVideoId: null,
        url: null,
        hasVideo: true,
        cacheStatus: 'COPYING',
        cacheSizeMb: null,
        notes: null,
        durationSec: 300,
      },
      {
        id: 'l-failed',
        courseId: 'c-1',
        title: 'Lesson Failed',
        order: 3,
        type: 'VIDEO',
        youtubeVideoId: null,
        url: null,
        hasVideo: true,
        cacheStatus: 'FAILED',
        cacheSizeMb: null,
        notes: null,
        durationSec: 300,
      },
      {
        id: 'l-uncached',
        courseId: 'c-1',
        title: 'Lesson Uncached',
        order: 4,
        type: 'VIDEO',
        youtubeVideoId: null,
        url: null,
        hasVideo: true,
        cacheStatus: 'UNCACHED',
        cacheSizeMb: null,
        notes: null,
        durationSec: 300,
      },
    ];

    render(
      <LessonListEditor
        courseId="c-1"
        lessons={lessons}
        onReorder={vi.fn()}
        onAddLesson={vi.fn()}
        onEditLesson={vi.fn()}
        onDeleteLesson={vi.fn()}
        onPrewarmLesson={onPrewarmLesson}
      />,
    );

    expect(screen.getByText('Cached · 142 MB')).toBeInTheDocument();
    expect(screen.getByText('Copying...')).toBeInTheDocument();
    expect(screen.getByText('Failed')).toBeInTheDocument();
    expect(screen.getByText('Not cached yet')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Pre-warm' }));
    expect(onPrewarmLesson).toHaveBeenCalledWith('l-uncached');

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onPrewarmLesson).toHaveBeenCalledWith('l-failed');
  });

  it('probes Drive links, awaits onAddLesson, keeps modal open on error, and closes on success', async () => {
    const probeSpy = vi.spyOn(learningAdminApi, 'probeDriveVideo').mockResolvedValue({
      valid: true,
      driveFileId: 'drv-file-77',
      name: 'Lecture_02_Caching.mp4',
      mimeType: 'video/mp4',
      sizeBytes: 50 * 1024 * 1024,
      durationSec: 720,
    });

    const onAddLesson = vi
      .fn()
      .mockRejectedValueOnce(new Error('Drive permission denied'))
      .mockResolvedValueOnce(undefined);

    render(
      <LessonListEditor
        courseId="c-1"
        lessons={[]}
        onReorder={vi.fn()}
        onAddLesson={onAddLesson}
        onEditLesson={vi.fn()}
        onDeleteLesson={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /add lesson/i }));
    fireEvent.change(screen.getByLabelText(/^type$/i), { target: { value: 'VIDEO' } });

    expect(screen.getByRole('button', { name: /upload video to drive/i })).toBeInTheDocument();
    const linkTab = screen.getByRole('button', { name: /paste drive link \/ pick from folder/i });
    fireEvent.click(linkTab);

    const urlInput = screen.getByLabelText(/google drive video link or file id/i);
    fireEvent.change(urlInput, {
      target: { value: 'https://drive.google.com/file/d/drv-file-77/view' },
    });

    await waitFor(() => {
      expect(probeSpy).toHaveBeenCalledWith('https://drive.google.com/file/d/drv-file-77/view');
      expect(screen.getByText(/accessible by service account/i)).toBeInTheDocument();
    });

    expect(screen.getByLabelText(/lesson title/i)).toHaveValue('Lecture 02 Caching');
    expect(screen.getByLabelText(/duration \(sec\)/i)).toHaveValue(720);

    // First submit rejects -> modal stays open and displays inline error
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.getByText('Drive permission denied')).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: 'Add Lesson' })).toBeInTheDocument();

    // Second submit succeeds -> modal closes
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Add Lesson' })).not.toBeInTheDocument();
    });
  });
});

describe('DriveFolderImportModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists folder videos, disables already-linked videos, and bulk-imports new selections', async () => {
    vi.spyOn(learningAdminApi, 'listCourseDriveVideos').mockResolvedValue({
      courseId: 'c-1',
      driveFolderId: 'fld-1',
      driveFolderUrl: 'https://drive.google.com/drive/folders/fld-1',
      nextPageToken: null,
      videos: [
        {
          driveFileId: 'vid-linked',
          name: '01_Intro.mp4',
          mimeType: 'video/mp4',
          sizeBytes: 1024 * 1024 * 25,
          durationSec: 300,
          thumbnailLink: null,
          modifiedTime: null,
          alreadyLinked: true,
          linkedLessonId: 'les-1',
          linkedLessonTitle: 'Intro',
          cacheStatus: 'READY',
          cacheSizeMb: 25,
        },
        {
          driveFileId: 'vid-new-1',
          name: '02_Deep_Dive.mp4',
          mimeType: 'video/mp4',
          sizeBytes: 1024 * 1024 * 80,
          durationSec: 900,
          thumbnailLink: null,
          modifiedTime: null,
          alreadyLinked: false,
          linkedLessonId: null,
          linkedLessonTitle: null,
          cacheStatus: null,
          cacheSizeMb: null,
        },
      ],
    });

    const onImport = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <DriveFolderImportModal
        open={true}
        onClose={onClose}
        courseId="c-1"
        existingLessonCount={1}
        onImport={onImport}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('01_Intro.mp4')).toBeInTheDocument();
      expect(screen.getByText('02_Deep_Dive.mp4')).toBeInTheDocument();
    });

    expect(screen.getByText(/Already linked \(Intro\)/i)).toBeInTheDocument();
    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes[0]).toBeDisabled();
    expect(checkboxes[1]).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: /import 1 video/i }));

    await waitFor(() => {
      expect(onImport).toHaveBeenCalledWith([
        {
          title: '02 Deep Dive',
          type: 'VIDEO',
          driveFileId: 'vid-new-1',
          durationSec: 900,
          order: 2,
        },
      ]);
      expect(onClose).toHaveBeenCalled();
    });
  });
});
