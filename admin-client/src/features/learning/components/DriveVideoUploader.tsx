import React, { useEffect, useId, useRef, useState } from 'react';
import {
  UploadCloud,
  FileVideo,
  CheckCircle2,
  AlertCircle,
  X,
  RotateCcw,
  Loader2,
} from 'lucide-react';
import {
  DEFAULT_MAX_VIDEO_BYTES,
  DriveUploadProgress,
  deriveTitleFromFilename,
  formatBytes,
  formatDuration,
  uploadCourseVideoToDrive,
  validateVideoFile,
} from '@/shared/api/driveUpload';

export interface DriveVideoUploaderProps {
  courseId: string;
  lessonId?: string;
  currentTitle?: string;
  onAutoFillTitle?: (derivedTitle: string) => void;
  onUploadComplete: (result: {
    driveFileId: string;
    fileName: string;
    durationSec: number | null;
  }) => void;
  disabled?: boolean;
}

type UploadPhase = 'idle' | 'validating' | 'ready' | 'uploading' | 'completed' | 'error';

export const DriveVideoUploader: React.FC<DriveVideoUploaderProps> = ({
  courseId,
  lessonId,
  currentTitle,
  onAutoFillTitle,
  onUploadComplete,
  disabled = false,
}) => {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [isDragOver, setIsDragOver] = useState(false);
  const [phase, setPhase] = useState<UploadPhase>('idle');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [detectedDurationSec, setDetectedDurationSec] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progress, setProgress] = useState<DriveUploadProgress | null>(null);
  const [uploadedFileId, setUploadedFileId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleSelectedFile = async (file: File | null | undefined) => {
    if (!file) return;

    setErrorMsg(null);
    setUploadedFileId(null);
    setProgress(null);
    setSelectedFile(file);
    setPhase('validating');

    const validation = await validateVideoFile(file, DEFAULT_MAX_VIDEO_BYTES);
    if (!validation.valid) {
      setDetectedDurationSec(null);
      setPhase('error');
      setErrorMsg(validation.error || 'Invalid video file.');
      return;
    }

    setDetectedDurationSec(validation.durationSec);
    setPhase('ready');

    if (!currentTitle?.trim() && onAutoFillTitle) {
      const derived = deriveTitleFromFilename(file.name);
      if (derived) onAutoFillTitle(derived);
    }
  };

  const handleStartUpload = async () => {
    if (!selectedFile || disabled) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setErrorMsg(null);
    setPhase('uploading');
    setProgress({
      loaded: 0,
      total: selectedFile.size,
      percent: 0,
      speedBps: 0,
      etaSec: null,
    });

    try {
      const result = await uploadCourseVideoToDrive({
        courseId,
        file: selectedFile,
        title: currentTitle?.trim() || deriveTitleFromFilename(selectedFile.name),
        durationSec: detectedDurationSec,
        lessonId,
        onProgress: (p) => setProgress(p),
        signal: controller.signal,
      });

      const resolvedDuration = result.durationSec ?? detectedDurationSec;
      setDetectedDurationSec(resolvedDuration);
      setUploadedFileId(result.driveFileId);
      setPhase('completed');
      onUploadComplete({
        driveFileId: result.driveFileId,
        fileName: result.fileName || selectedFile.name,
        durationSec: resolvedDuration,
      });
    } catch (err: any) {
      if (controller.signal.aborted || err?.message?.toLowerCase().includes('cancelled')) {
        setPhase('ready');
        setProgress(null);
        setErrorMsg('Upload cancelled. You can resume or pick another file.');
      } else {
        setPhase('error');
        setErrorMsg(err?.message || 'Failed to upload video to Google Drive.');
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleCancelUpload = () => {
    abortControllerRef.current?.abort();
  };

  const handleReset = () => {
    abortControllerRef.current?.abort();
    setSelectedFile(null);
    setDetectedDurationSec(null);
    setProgress(null);
    setUploadedFileId(null);
    setErrorMsg(null);
    setPhase('idle');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (disabled || phase === 'uploading') return;
    const droppedFile = e.dataTransfer?.files?.[0];
    void handleSelectedFile(droppedFile);
  };

  const speedLabel =
    progress && progress.speedBps > 0
      ? `${(progress.speedBps / (1024 * 1024)).toFixed(1)} MB/s`
      : 'Calculating...';

  const etaLabel =
    progress?.etaSec !== null && progress?.etaSec !== undefined
      ? progress.etaSec >= 60
        ? `~${Math.floor(progress.etaSec / 60)}m ${progress.etaSec % 60}s left`
        : `~${progress.etaSec}s left`
      : '';

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && phase !== 'uploading') setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed p-4 transition-colors ${
          isDragOver
            ? 'border-brand bg-brand-soft/15'
            : 'border-edge bg-surface-sunken hover:border-edge-strong'
        }`}
      >
        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept="video/mp4,video/quicktime,video/webm,video/x-matroska,.mp4,.mov,.webm,.mkv"
          onChange={(e) => void handleSelectedFile(e.target.files?.[0])}
          disabled={disabled || phase === 'uploading'}
          className="sr-only"
          aria-label="Select lecture video file"
        />

        {!selectedFile ? (
          <div className="flex flex-col items-center justify-center text-center gap-2 py-2">
            <div className="w-10 h-10 rounded-full bg-surface border border-edge flex items-center justify-center text-brand">
              <UploadCloud className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-ink">
                Drag and drop a lecture video here, or browse from your device
              </p>
              <p className="text-[11px] text-ink-muted">
                MP4, MOV, WebM, or MKV up to 1 GB · Uploads directly to your Course Drive Vault
              </p>
            </div>
            <label
              htmlFor={inputId}
              className="btn btn-secondary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer mt-1"
            >
              <FileVideo className="w-3.5 h-3.5" aria-hidden="true" />
              Choose Video File
            </label>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-surface border border-edge flex items-center justify-center shrink-0 text-brand">
                  <FileVideo className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink truncate">{selectedFile.name}</p>
                  <p className="text-[11px] font-mono tabular-nums text-ink-muted mt-0.5">
                    {formatBytes(selectedFile.size)}
                    {detectedDurationSec !== null &&
                      detectedDurationSec !== undefined &&
                      ` · ${formatDuration(detectedDurationSec)}`}
                  </p>
                </div>
              </div>
              {phase !== 'uploading' && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="btn btn-ghost min-h-[44px] min-w-[44px] p-2 text-xs text-ink-muted"
                  aria-label="Clear selected video"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {phase === 'validating' && (
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-brand" />
                <span>Inspecting video metadata...</span>
              </div>
            )}

            {phase === 'uploading' && progress && (
              <div className="space-y-2">
                <div className="w-full h-2 rounded-full bg-surface-inset overflow-hidden">
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress.percent}
                    className="h-full w-full bg-brand progress-bar-fill origin-left"
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, progress.percent / 100))})` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-ink-muted">
                  <span>
                    {progress.percent}% ({formatBytes(progress.loaded)} / {formatBytes(progress.total)})
                  </span>
                  <span>
                    {speedLabel}
                    {etaLabel ? ` · ${etaLabel}` : ''}
                  </span>
                </div>
              </div>
            )}

            {phase === 'completed' && uploadedFileId && (
              <div className="p-2.5 rounded-lg bg-status-bg-approved border border-status-approved/25 flex items-center justify-between gap-2 text-xs text-status-approved">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Uploaded to Google Drive ({formatDuration(detectedDurationSec)})
                </span>
                <span className="font-mono text-[11px] truncate max-w-[140px]">
                  {uploadedFileId}
                </span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-2.5 rounded-lg bg-status-bg-rejected border border-status-rejected/25 flex items-center gap-2 text-xs text-status-rejected"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="flex-1">{errorMsg}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {phase === 'ready' && (
                <button
                  type="button"
                  onClick={() => void handleStartUpload()}
                  disabled={disabled}
                  className="btn btn-primary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  Upload to Course Drive
                </button>
              )}

              {phase === 'uploading' && (
                <button
                  type="button"
                  onClick={handleCancelUpload}
                  className="btn btn-secondary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5 text-status-rejected"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel Upload
                </button>
              )}

              {phase === 'error' && selectedFile && !errorMsg?.includes('Unsupported') && !errorMsg?.includes('under') && (
                <button
                  type="button"
                  onClick={() => void handleStartUpload()}
                  disabled={disabled}
                  className="btn btn-secondary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retry Upload
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DriveVideoUploader;
