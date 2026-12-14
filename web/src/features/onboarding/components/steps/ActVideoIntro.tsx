import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Mic,
  Sparkles,
  Square,
  UploadCloud,
  Video,
} from 'lucide-react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { FileUploadZone, type FileUploader } from '@/shared/ui/FileUploadZone';
import { useMicLevelMeter } from '../../hooks/useMicLevelMeter';
import type { LiveCardDraftState, OnboardingData } from '../../types';
import { onboardingSfx } from '../../utils/soundEffects';

export interface ActVideoIntroProps {
  student: OnboardingData['student'];
  integrations: OnboardingData['integrations'];
  draft: LiveCardDraftState;
  isUploadingVideo: boolean;
  onUploadVideo: (
    file: File,
    onProgress?: (pct: number) => void,
    signal?: AbortSignal,
  ) => Promise<void>;
  onValidationError: (message: string) => void;
  onSaveForLater: () => void;
  onBack: () => void;
  onNext: () => void;
}

const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const EQUALIZER_BARS = [0.45, 0.72, 1, 0.85, 0.6, 0.92, 0.7, 0.5] as const;

export const ActVideoIntro: React.FC<ActVideoIntroProps> = ({
  student,
  integrations,
  draft,
  isUploadingVideo,
  onUploadVideo,
  onValidationError,
  onSaveForLater,
  onBack,
  onNext,
}) => {
  const shouldReduce = useReducedMotion();
  const [micCameraActive, setMicCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedFile, setRecordedFile] = useState<File | null>(null);
  const [recordedPreviewUrl, setRecordedPreviewUrl] = useState<string | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { level: micLevel, error: micError } = useMicLevelMeter(micCameraActive);

  const supportsMediaRecorder =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  // Manage camera preview stream lifecycle cleanly
  useEffect(() => {
    if (!micCameraActive) {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = null;
      }
      setCameraError(null);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera preview unavailable—you can still upload a video file below.');
      return;
    }

    let cancelled = false;

    void navigator.mediaDevices
      .getUserMedia({ video: true, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        cameraStreamRef.current = stream;
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = stream;
        }
        setCameraError(null);
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError('Camera permission denied or unavailable—mic check & file upload still work.');
        }
      });

    return () => {
      cancelled = true;
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }
    };
  }, [micCameraActive]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      if (recordedPreviewUrl) {
        URL.revokeObjectURL(recordedPreviewUrl);
      }
    };
  }, [recordedPreviewUrl]);

  const top3Skills = useMemo(() => {
    const names = draft.mergedSkills.slice(0, 3).map((s) => s.name);
    return names.length > 0 ? names.join(', ') : 'full-stack engineering & problem solving';
  }, [draft.mergedSkills]);

  const topRepo = useMemo(() => {
    const repos = integrations.repos ?? [];
    const featured = repos.find((r) => draft.featuredRepoIds.includes(r.id)) ?? repos[0];
    return featured?.name ?? 'my favorite software project';
  }, [integrations.repos, draft.featuredRepoIds]);

  const teleprompterBullets = useMemo(
    () => [
      `Hi! I'm ${student.firstName || student.name || 'a student'}, a Year ${student.year} ${student.branch || 'Engineering'} student at ELITE.`,
      `My core stack centers on ${top3Skills}, and I love building reliable software from idea to launch.`,
      `Check out ${topRepo} on my profile—I'm excited to bring this builder energy to internships and teams!`,
    ],
    [student.firstName, student.name, student.year, student.branch, top3Skills, topRepo],
  );

  const handleUpload: FileUploader = async (file, { onProgress, signal }) => {
    await onUploadVideo(
      file,
      (pct) => onProgress({ pct, loaded: Math.round((file.size * pct) / 100), total: file.size }),
      signal,
    );
  };

  const handleStartRecording = async () => {
    if (!supportsMediaRecorder) {
      onValidationError('In-browser recording is unavailable. Please upload a video file instead.');
      return;
    }
    try {
      const avStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      cameraStreamRef.current = avStream;
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = avStream;
      }
      setMicCameraActive(true);
      chunksRef.current = [];
      setRecordedFile(null);
      setRecordingSeconds(0);

      const recorder = new MediaRecorder(avStream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        avStream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'video/webm' });
        const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
        const file = new File([blob], `intro-clip.${ext}`, { type: blob.type });
        setRecordedFile(file);
        setRecordedPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        setIsRecording(false);
        setMicCameraActive(false);
      };

      recorder.start();
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((sec) => sec + 1);
      }, 1000);
    } catch {
      onValidationError('Could not access camera/mic for recording. You can upload a video file below.');
    }
  };

  const handleStopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleUploadRecordedClip = async () => {
    if (!recordedFile) return;
    await onUploadVideo(recordedFile);
    setRecordedFile(null);
  };

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div>
        <h2 className="font-heading text-headline-sm font-bold text-ink">
          Add a quick voice &amp; face intro—or save it for later
        </h2>
        <p className="mt-1 font-body text-sm text-ink-secondary">
          Recruiters love hearing you explain your work in 60 seconds. Use our auto-generated teleprompter, or skip guilt-free!
        </p>
      </div>

      {draft.hasVideo && (
        <div className="flex items-center gap-2.5 rounded-xl border border-status-approved/40 bg-status-bg-approved px-4 py-3 text-sm font-medium text-status-approved">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>Intro video uploaded! You can replace it anytime or continue to launch.</span>
        </div>
      )}

      {/* Auto-Populated 3-Bullet Teleprompter */}
      <div className="rounded-xl border border-brand-ring bg-brand-soft/40 p-4">
        <div className="mb-2 flex items-center gap-2">
          <Sparkles className="size-4 text-ink-brand" aria-hidden="true" />
          <h3 className="font-ui text-sm font-bold text-ink">
            Your Personalized 3-Bullet Teleprompter
          </h3>
        </div>
        <ol className="space-y-2 font-body text-xs leading-relaxed text-ink sm:text-sm">
          {teleprompterBullets.map((line, index) => (
            <li key={index} className="flex items-start gap-2">
              <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-on-primary">
                {index + 1}
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* Loom-style Pre-flight Mic & Camera Readiness Check */}
      <div className="rounded-xl border border-edge bg-surface-sunken/50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mic className="size-4 text-ink-brand" aria-hidden="true" />
            <h3 className="font-ui text-sm font-bold text-ink">
              Mic &amp; Camera Studio Check
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={Camera}
              disabled={isRecording}
              onClick={() => {
                onboardingSfx.chipTap();
                setMicCameraActive((prev) => !prev);
              }}
              className="min-h-[44px]"
            >
              {micCameraActive ? 'Stop Test' : 'Test Mic & Camera'}
            </Button>

            {supportsMediaRecorder && (
              isRecording ? (
                <Button
                  variant="danger"
                  size="sm"
                  icon={Square}
                  onClick={handleStopRecording}
                  className="min-h-[44px]"
                >
                  Stop ({recordingSeconds}s)
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Video}
                  onClick={handleStartRecording}
                  className="min-h-[44px]"
                >
                  Record Quick Clip
                </Button>
              )
            )}
          </div>
        </div>

        {/* Live Audio Equalizer Bars */}
        {micCameraActive && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-lg border border-edge bg-surface px-3 py-2.5">
              <span className="font-ui text-xs font-medium text-ink-secondary">Mic level</span>
              <div
                aria-label="Microphone audio level"
                className="flex h-7 flex-1 items-end gap-1.5"
              >
                {EQUALIZER_BARS.map((weight, idx) => {
                  const scale = Math.max(0.18, Math.min(1, micLevel * weight * 1.4));
                  return (
                    <span
                      key={idx}
                      aria-hidden="true"
                      className={cn(
                        'h-full flex-1 origin-bottom rounded-full bg-brand',
                        shouldReduce ? '' : 'transition-transform duration-75',
                      )}
                      style={{ transform: `scaleY(${scale.toFixed(3)})` }}
                    />
                  );
                })}
              </div>
              <span className="font-mono text-xs text-ink-muted">
                {micLevel > 0.05 ? 'Live' : 'Speak'}
              </span>
            </div>

            {micError && (
              <p className="font-body text-xs text-warning" role="status">
                {micError}
              </p>
            )}
            {cameraError && (
              <p className="font-body text-xs text-ink-muted" role="status">
                {cameraError}
              </p>
            )}

            {!cameraError && (
              <div className="overflow-hidden rounded-xl border border-edge bg-surface-inverse">
                <video
                  ref={previewVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="aspect-video w-full max-h-56 object-cover"
                />
              </div>
            )}
          </div>
        )}

        {/* Recorded Clip Upload Box */}
        {recordedFile && recordedPreviewUrl && (
          <div className="space-y-2.5 rounded-xl border border-brand-ring bg-surface p-3">
            <video
              src={recordedPreviewUrl}
              controls
              playsInline
              className="aspect-video w-full max-h-56 rounded-lg bg-surface-inverse"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-ui text-xs text-ink-secondary">
                Recorded clip ready ({Math.max(1, Math.round(recordedFile.size / 1024))} KB)
              </span>
              <Button
                variant="primary"
                size="sm"
                loading={isUploadingVideo}
                loadingLabel="Uploading clip…"
                icon={UploadCloud}
                onClick={handleUploadRecordedClip}
                className="min-h-[44px]"
              >
                Upload Recorded Clip
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* File Upload Zone for pre-recorded video */}
      <FileUploadZone
        accept="video/*"
        maxBytes={MAX_VIDEO_BYTES}
        acceptLabel="Video (MP4, WebM, MOV)"
        title={
          <>
            Drop your intro video here, or <span className="text-ink-brand underline">browse</span>
          </>
        }
        description="MP4, WebM, or MOV · Up to 100 MB"
        icon={Video}
        size="md"
        upload={handleUpload}
        onError={(msg) => onValidationError(msg)}
      />

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-4">
        <Button
          variant="ghost"
          size="md"
          icon={ArrowLeft}
          onClick={onBack}
          className="min-h-[44px]"
        >
          Back
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="md"
            icon={Clock}
            disabled={isUploadingVideo}
            onClick={onSaveForLater}
            className="min-h-[44px]"
          >
            Save Video for Later
          </Button>

          {draft.hasVideo && (
            <Button
              variant="primary"
              size="md"
              icon={ArrowRight}
              iconPosition="end"
              disabled={isUploadingVideo}
              onClick={onNext}
              className="min-h-[44px]"
            >
              Continue to Launch
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
};
