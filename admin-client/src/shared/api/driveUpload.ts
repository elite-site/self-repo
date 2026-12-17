import { apiClient, normalizeApiError } from './client';

export const DEFAULT_MAX_VIDEO_BYTES = 1024 * 1024 * 1024; // 1 GiB
export const DEFAULT_DRIVE_CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB (multiple of 256 KB)

const ALLOWED_VIDEO_EXTS = new Set(['mp4', 'mov', 'webm', 'mkv']);
const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-matroska',
  'video/matroska',
]);

const EXT_TO_MIME: Record<string, string> = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
};

export interface VideoValidationResult {
  valid: boolean;
  error?: string;
  durationSec: number | null;
  mimeType: string;
}

export interface DriveUploadProgress {
  loaded: number;
  total: number;
  percent: number;
  speedBps: number;
  etaSec: number | null;
}

export interface CourseVideoUploadResult {
  success: boolean;
  driveFileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number | null;
  lesson?: Record<string, unknown> | null;
}

export interface CourseVideoUploadParams {
  courseId: string;
  file: File;
  title?: string;
  durationSec?: number | null;
  notes?: string | null;
  order?: number;
  lessonId?: string;
  createLesson?: boolean;
  onProgress?: (progress: DriveUploadProgress) => void;
  signal?: AbortSignal;
}

export interface StreamCourseVideoParams {
  courseId: string;
  file: File;
  mimeType?: string;
  title?: string;
  durationSec?: number | null;
  notes?: string | null;
  order?: number;
  lessonId?: string;
  createLesson?: boolean;
  onProgress?: (progress: DriveUploadProgress) => void;
  signal?: AbortSignal;
}

function getFileExtension(fileName: string): string {
  const parts = fileName.trim().toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function inferVideoMimeType(file: File): string {
  const raw = file.type ? file.type.split(';')[0].trim().toLowerCase() : '';
  if (raw && raw.startsWith('video/')) {
    return raw;
  }
  const ext = getFileExtension(file.name);
  return EXT_TO_MIME[ext] || 'video/mp4';
}

export function deriveTitleFromFilename(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, '');
  return withoutExt.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return '—';
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Probes local video metadata via an offscreen `<video preload="metadata">` element
 * to extract `durationSec` before upload begins. Never rejects.
 */
export async function probeLocalVideoDuration(file: File): Promise<number | null> {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return null;
  }

  return new Promise<number | null>((resolve) => {
    let settled = false;
    const video = document.createElement('video');
    let objectUrl = '';

    const cleanup = () => {
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute('src');
      if (objectUrl && typeof URL.revokeObjectURL === 'function') {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // ignore
        }
      }
    };

    const finish = (duration: number | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve(duration);
    };

    const timeoutMs = /jsdom/i.test(globalThis.navigator?.userAgent || '') ? 50 : 3000;
    const timer = window.setTimeout(() => finish(null), timeoutMs);

    try {
      objectUrl = URL.createObjectURL(file);
    } catch {
      finish(null);
      return;
    }

    video.preload = 'metadata';
    video.muted = true;
    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : null;
      finish(dur);
    };
    video.onerror = () => finish(null);
    video.src = objectUrl;
  });
}

/**
 * Client-side pre-flight validation for lecture video files.
 * Checks extension/MIME (MP4, MOV, WebM, MKV), size limit (default 1 GiB),
 * and probes local `<video preload="metadata">` duration.
 */
export async function validateVideoFile(
  file: File,
  maxBytes: number = DEFAULT_MAX_VIDEO_BYTES,
): Promise<VideoValidationResult> {
  if (!file) {
    return { valid: false, error: 'Please select a video file.', durationSec: null, mimeType: '' };
  }

  const ext = getFileExtension(file.name);
  const cleanMime = file.type ? file.type.split(';')[0].trim().toLowerCase() : '';

  const extAllowed = Boolean(ext) && ALLOWED_VIDEO_EXTS.has(ext);
  const mimeAllowed = Boolean(cleanMime) && (ALLOWED_VIDEO_MIMES.has(cleanMime) || cleanMime.startsWith('video/'));

  if ((ext && !extAllowed) || (!extAllowed && !mimeAllowed)) {
    return {
      valid: false,
      error: 'Unsupported video format. Allowed formats: MP4, MOV, WebM, MKV.',
      durationSec: null,
      mimeType: cleanMime,
    };
  }

  if (cleanMime && !cleanMime.startsWith('video/') && cleanMime !== 'application/octet-stream') {
    return {
      valid: false,
      error: 'Only video files are allowed.',
      durationSec: null,
      mimeType: cleanMime,
    };
  }

  if (!file.size || file.size <= 0) {
    return {
      valid: false,
      error: 'Selected video file is empty.',
      durationSec: null,
      mimeType: inferVideoMimeType(file),
    };
  }

  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      valid: false,
      error: `Video must be under ${maxMb} MB.`,
      durationSec: null,
      mimeType: inferVideoMimeType(file),
    };
  }

  const durationSec = await probeLocalVideoDuration(file);

  return {
    valid: true,
    durationSec,
    mimeType: inferVideoMimeType(file),
  };
}

class ChunkNetworkError extends Error {
  readonly status = 0;
  constructor(message: string) {
    super(message);
    this.name = 'ChunkNetworkError';
  }
}

function discardResumableSession(sessionUrl: string): void {
  if (typeof fetch !== 'function') return;
  void fetch(sessionUrl, { method: 'DELETE' }).catch((err) => {
    console.warn('Resumable upload session cleanup failed non-fatally:', err);
  });
}

function createProgressEmitter(total: number, onProgress?: (progress: DriveUploadProgress) => void) {
  let lastTime = Date.now();
  let lastLoaded = 0;
  let currentSpeed = 0;

  return (loaded: number) => {
    if (!onProgress) return;
    const clampedLoaded = Math.min(total, Math.max(0, loaded));
    const now = Date.now();
    const timeDiff = (now - lastTime) / 1000;
    if (timeDiff >= 0.25 || clampedLoaded === total) {
      const bytesDiff = clampedLoaded - lastLoaded;
      if (timeDiff > 0 && bytesDiff >= 0) {
        currentSpeed = bytesDiff / timeDiff;
      }
      lastTime = now;
      lastLoaded = clampedLoaded;
    }

    const remainingBytes = Math.max(0, total - clampedLoaded);
    const etaSec = currentSpeed > 50_000 ? Math.ceil(remainingBytes / currentSpeed) : null;

    onProgress({
      loaded: clampedLoaded,
      total,
      percent: total > 0 ? Math.min(100, Math.round((clampedLoaded * 100) / total)) : 0,
      speedBps: currentSpeed,
      etaSec,
    });
  };
}

/**
 * Queries Google Drive for the current state of a resumable upload session
 * using `Content-Range: bytes * / totalSize`.
 */
export async function queryResumableSessionStatus(
  sessionUrl: string,
  totalSize: number,
  signal?: AbortSignal,
): Promise<{ completed: boolean; driveFileId?: string; nextByte?: number }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', sessionUrl);
    xhr.setRequestHeader('Content-Range', `bytes */${totalSize}`);

    let onAbort: (() => void) | null = null;
    const cleanupAbort = () => {
      if (signal && onAbort) {
        signal.removeEventListener('abort', onAbort);
      }
    };

    if (signal) {
      onAbort = () => {
        xhr.abort();
        discardResumableSession(sessionUrl);
        reject(new Error('Upload was cancelled.'));
      };
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    xhr.onload = () => {
      cleanupAbort();
      if (xhr.status === 200 || xhr.status === 201) {
        try {
          const data = JSON.parse(xhr.responseText);
          resolve({ completed: true, driveFileId: data.id });
        } catch {
          resolve({ completed: false });
        }
      } else if (xhr.status === 308) {
        const range = xhr.getResponseHeader('Range');
        if (range) {
          const match = range.match(/bytes=0-(\d+)/);
          if (match) {
            resolve({ completed: false, nextByte: parseInt(match[1], 10) + 1 });
            return;
          }
        }
        resolve({ completed: false, nextByte: 0 });
      } else {
        resolve({ completed: false });
      }
    };

    xhr.onerror = () => {
      cleanupAbort();
      resolve({ completed: false });
    };
    xhr.ontimeout = () => {
      cleanupAbort();
      resolve({ completed: false });
    };
    xhr.timeout = 30_000;

    xhr.send();
  });
}

async function uploadDirectChunksToDrive(params: {
  sessionUrl: string;
  file: File;
  mimeType: string;
  chunkSize?: number;
  onProgress?: (progress: DriveUploadProgress) => void;
  signal?: AbortSignal;
}): Promise<{ driveFileId: string }> {
  const { sessionUrl, file, mimeType, onProgress, signal } = params;
  const chunkSize =
    params.chunkSize && params.chunkSize > 0 && params.chunkSize % 262_144 === 0
      ? params.chunkSize
      : DEFAULT_DRIVE_CHUNK_SIZE;
  const total = file.size;
  const emitProgress = createProgressEmitter(total, onProgress);

  if (signal?.aborted) {
    discardResumableSession(sessionUrl);
    throw new Error('Upload was cancelled.');
  }

  let currentByte = 0;

  while (currentByte < total) {
    if (signal?.aborted) {
      discardResumableSession(sessionUrl);
      throw new Error('Upload was cancelled.');
    }

    const chunkEnd = Math.min(currentByte + chunkSize, total);
    const chunk = file.slice(currentByte, chunkEnd);
    let chunkUploaded = false;
    let driveFileId: string | null = null;

    for (let attempt = 1; attempt <= 3; attempt++) {
      if (signal?.aborted) {
        discardResumableSession(sessionUrl);
        throw new Error('Upload was cancelled.');
      }

      try {
        const result = await new Promise<{
          status: number;
          driveFileId?: string;
          rangeHeader?: string | null;
        }>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('PUT', sessionUrl);
          xhr.setRequestHeader('Content-Range', `bytes ${currentByte}-${chunkEnd - 1}/${total}`);
          xhr.setRequestHeader('Content-Type', mimeType);

          let onAbort: (() => void) | null = null;
          const cleanupAbort = () => {
            if (signal && onAbort) {
              signal.removeEventListener('abort', onAbort);
            }
          };

          if (signal) {
            onAbort = () => {
              xhr.abort();
              discardResumableSession(sessionUrl);
              reject(new Error('Upload was cancelled.'));
            };
            if (signal.aborted) {
              onAbort();
              return;
            }
            signal.addEventListener('abort', onAbort, { once: true });
          }

          if (onProgress && xhr.upload) {
            xhr.upload.onprogress = (e) => {
              if (e.lengthComputable) {
                emitProgress(currentByte + e.loaded);
              }
            };
          }

          xhr.onload = () => {
            cleanupAbort();
            if (xhr.status === 200 || xhr.status === 201) {
              try {
                const data = JSON.parse(xhr.responseText);
                resolve({ status: xhr.status, driveFileId: data.id });
              } catch {
                resolve({ status: xhr.status });
              }
            } else if (xhr.status === 308) {
              resolve({ status: 308, rangeHeader: xhr.getResponseHeader('Range') });
            } else if (xhr.status === 0) {
              reject(new ChunkNetworkError('Network or CORS failure uploading video chunk'));
            } else {
              reject(new Error(`Chunk upload failed with status ${xhr.status}`));
            }
          };

          xhr.onerror = () => {
            cleanupAbort();
            reject(new ChunkNetworkError('Network error uploading video chunk'));
          };
          xhr.ontimeout = () => {
            cleanupAbort();
            reject(new Error('Upload chunk timed out'));
          };
          xhr.timeout = 120_000;

          xhr.send(chunk);
        });

        if (result.status === 200 || result.status === 201) {
          if (result.driveFileId) {
            driveFileId = result.driveFileId;
          }
          chunkUploaded = true;
          currentByte = total;
          emitProgress(total);
          break;
        }

        if (result.status === 308) {
          chunkUploaded = true;
          if (result.rangeHeader) {
            const match = result.rangeHeader.match(/bytes=0-(\d+)/);
            if (match) {
              currentByte = parseInt(match[1], 10) + 1;
            } else {
              currentByte = chunkEnd;
            }
          } else {
            currentByte = chunkEnd;
          }
          emitProgress(currentByte);
          break;
        }
      } catch (err: any) {
        if (signal?.aborted || err?.message?.includes('cancelled')) {
          discardResumableSession(sessionUrl);
          throw new Error('Upload was cancelled.', { cause: err });
        }

        // Chunk-0 CORS/network failure triggers immediate backend stream fallback.
        if (currentByte === 0 && err instanceof ChunkNetworkError) {
          discardResumableSession(sessionUrl);
          throw err;
        }

        if (attempt < 3) {
          await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
          try {
            const status = await queryResumableSessionStatus(sessionUrl, total, signal);
            if (status.completed && status.driveFileId) {
              driveFileId = status.driveFileId;
              chunkUploaded = true;
              currentByte = total;
              emitProgress(total);
              break;
            }
            if (status.nextByte !== undefined) {
              currentByte = status.nextByte;
              emitProgress(currentByte);
            }
          } catch (retryErr) {
            console.warn('Resumable session status query failed non-fatally:', retryErr);
          }
        } else {
          throw new Error(`Failed to upload video chunk after 3 attempts: ${err?.message || err}`, {
            cause: err,
          });
        }
      }
    }

    if (!chunkUploaded) {
      throw new Error(`Upload failed at byte ${currentByte}`);
    }

    if (driveFileId) {
      return { driveFileId };
    }
  }

  const finalStatus = await queryResumableSessionStatus(sessionUrl, total, signal);
  if (finalStatus.driveFileId) {
    return { driveFileId: finalStatus.driveFileId };
  }

  throw new Error('Google Drive upload did not return a valid file ID.');
}

/**
 * Fallback piped pass-through upload through the backend when Google Drive rejects
 * direct browser CORS on chunk 0 (`status === 0`). Uses `timeout = 0` for streaming.
 */
export async function uploadCourseVideoViaStream(
  params: StreamCourseVideoParams,
): Promise<CourseVideoUploadResult> {
  const { courseId, file, title, durationSec, notes, order, lessonId, createLesson, onProgress, signal } =
    params;
  const mimeType = params.mimeType || inferVideoMimeType(file);
  const emitProgress = createProgressEmitter(file.size, onProgress);

  return new Promise<CourseVideoUploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/admin/api/learning/courses/${encodeURIComponent(courseId)}/videos/stream`);
    xhr.withCredentials = true;
    xhr.timeout = 0;

    xhr.setRequestHeader('Content-Type', mimeType);
    xhr.setRequestHeader('x-file-name', encodeURIComponent(file.name));
    xhr.setRequestHeader('x-mime-type', mimeType);
    if (title?.trim()) {
      xhr.setRequestHeader('x-lesson-title', encodeURIComponent(title.trim()));
    }
    if (durationSec !== null && durationSec !== undefined && Number.isFinite(durationSec)) {
      xhr.setRequestHeader('x-duration-sec', String(Math.round(durationSec)));
    }
    if (lessonId) {
      xhr.setRequestHeader('x-lesson-id', lessonId);
    }
    if (createLesson !== undefined) {
      xhr.setRequestHeader('x-create-lesson', createLesson ? 'true' : 'false');
    }
    if (order !== undefined && Number.isFinite(order)) {
      xhr.setRequestHeader('x-order', String(order));
    }
    if (notes) {
      xhr.setRequestHeader('x-notes', encodeURIComponent(notes));
    }

    let onAbort: (() => void) | null = null;
    const cleanupAbort = () => {
      if (signal && onAbort) {
        signal.removeEventListener('abort', onAbort);
      }
    };

    if (signal) {
      onAbort = () => {
        xhr.abort();
        reject(new Error('Upload was cancelled.'));
      };
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    if (onProgress && xhr.upload) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          emitProgress(e.loaded);
        }
      };
    }

    xhr.onload = () => {
      cleanupAbort();
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText) as CourseVideoUploadResult;
          emitProgress(file.size);
          resolve(parsed);
        } catch {
          reject(new Error('Invalid response from video upload stream endpoint.'));
        }
      } else {
        let message = `Video stream upload failed with status ${xhr.status}`;
        try {
          const errBody = JSON.parse(xhr.responseText);
          if (errBody?.message) message = errBody.message;
        } catch {
          // ignore non-JSON body
        }
        reject(new Error(message));
      }
    };

    xhr.onerror = () => {
      cleanupAbort();
      reject(new Error('Network error streaming video upload.'));
    };
    xhr.onabort = () => {
      cleanupAbort();
      reject(new Error('Upload was cancelled.'));
    };

    xhr.send(file);
  });
}

/**
 * Uploads a course lecture video directly to Google Drive in 8 MB resumable chunks,
 * falling back automatically to `POST /admin/api/learning/courses/:id/videos/stream`
 * if chunk 0 fails with CORS / network error (`status === 0`).
 */
export async function uploadCourseVideoToDrive(
  params: CourseVideoUploadParams,
): Promise<CourseVideoUploadResult> {
  const { courseId, file, title, durationSec, notes, order, lessonId, createLesson, onProgress, signal } =
    params;

  if (signal?.aborted) {
    throw new Error('Upload was cancelled.');
  }

  const mimeType = inferVideoMimeType(file);

  let session: { sessionUrl: string; chunkSize: number; driveFolderId: string };
  try {
    const res = await apiClient.post(
      `/admin/api/learning/courses/${encodeURIComponent(courseId)}/videos/session`,
      {
        fileName: file.name,
        fileSize: file.size,
        mimeType,
      },
      { signal },
    );
    session = res.data;
  } catch (err) {
    if (signal?.aborted) {
      throw new Error('Upload was cancelled.', { cause: err });
    }
    throw normalizeApiError(err);
  }

  if (!session?.sessionUrl) {
    return uploadCourseVideoViaStream({
      courseId,
      file,
      mimeType,
      title,
      durationSec,
      notes,
      order,
      lessonId,
      createLesson,
      onProgress,
      signal,
    });
  }

  let driveFileId: string;
  try {
    const direct = await uploadDirectChunksToDrive({
      sessionUrl: session.sessionUrl,
      file,
      mimeType,
      chunkSize: session.chunkSize,
      onProgress,
      signal,
    });
    driveFileId = direct.driveFileId;
  } catch (err) {
    if (signal?.aborted) {
      throw new Error('Upload was cancelled.', { cause: err });
    }
    if (err instanceof ChunkNetworkError) {
      return uploadCourseVideoViaStream({
        courseId,
        file,
        mimeType,
        title,
        durationSec,
        notes,
        order,
        lessonId,
        createLesson,
        onProgress,
        signal,
      });
    }
    throw err;
  }

  try {
    const completeRes = await apiClient.post(
      `/admin/api/learning/courses/${encodeURIComponent(courseId)}/videos/complete`,
      {
        driveFileId,
        ...(title?.trim() ? { title: title.trim() } : {}),
        ...(durationSec !== null && durationSec !== undefined ? { durationSec } : {}),
        ...(notes !== undefined ? { notes } : {}),
        ...(order !== undefined ? { order } : {}),
        ...(lessonId ? { lessonId } : {}),
        ...(createLesson !== undefined ? { createLesson } : {}),
      },
      { signal },
    );
    return completeRes.data as CourseVideoUploadResult;
  } catch (err) {
    throw normalizeApiError(err);
  }
}
