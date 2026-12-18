import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { videoApi } from '../api';
import { profileApi } from '@/features/profile/api';
import { invalidateApiCache, resolveMediaUrl, UploadProgressInfo } from '@/shared/api';
import { pauseNotificationPolling, resumeNotificationPolling } from '@/shared/api';
import {
  ONBOARDING_QUERY_KEY,
  PUBLIC_VIDEOS_QUERY_KEY,
  SESSION_QUERY_KEY,
} from '@/shared/lib/queryClient';
import { StudentIntroVideo, StudentSubmission, UploadStats, VideoMeta } from '../types';
import { useSession } from '@/context/SessionContext';
import { useToast } from '@/shared/ui/Toast';
import { useConfirm } from '@/shared/ui/ConfirmDialog';

const DEFAULT_MAX_VIDEO_MB = 25;

export const videoKeys = {
  all: ['video'] as const,
  me: () => [...videoKeys.all, 'me'] as const,
};

interface VideoMeData {
  video: StudentIntroVideo | null;
  submission: StudentSubmission | null;
  maxVideoSizeMb: number;
}

export function useVideoUpload() {
  const { session } = useSession();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStats, setUploadStats] = useState<UploadStats | null>(null);
  const [videoMeta, setVideoMeta] = useState<VideoMeta | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState<string | null>(null);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const [useProxy, setUseProxy] = useState(false);
  const [playbackTicket, setPlaybackTicket] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);
  const uploadGenerationRef = useRef(0);

  const setLocalPreview = (url: string | null) => {
    if (objectUrlRef.current && objectUrlRef.current !== url) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    objectUrlRef.current = url;
    setLocalPreviewUrl(url);
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      uploadGenerationRef.current += 1;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const initialSessionData: VideoMeData | undefined =
    session?.student &&
    (session.student.video !== undefined || session.student.submission !== undefined)
      ? {
          video: session.student.video ?? null,
          submission: session.student.submission ?? null,
          maxVideoSizeMb: session.student.maxVideoSizeMb || DEFAULT_MAX_VIDEO_MB,
        }
      : undefined;

  const { data, isPending, isError, refetch } = useQuery<VideoMeData>({
    queryKey: videoKeys.me(),
    queryFn: async () => {
      const res = await profileApi.getMe();
      const student = res?.student;
      if (!student) {
        throw new Error('Could not load your submission details.');
      }
      return {
        video: (student.video as StudentIntroVideo | null | undefined) || null,
        submission: (student.submission as StudentSubmission | null | undefined) || null,
        maxVideoSizeMb: student.maxVideoSizeMb || DEFAULT_MAX_VIDEO_MB,
      };
    },
    initialData: initialSessionData,
    staleTime: 60_000,
  });

  const video = data?.video ?? null;
  const submission = data?.submission ?? null;
  const maxVideoSizeMb = data?.maxVideoSizeMb ?? DEFAULT_MAX_VIDEO_MB;

  useEffect(() => {
    if (data && !data.video?.hasFile) {
      setLocalPreview(null);
      setPreviewError(false);
    }
  }, [data]);

  const loadSubmission = useCallback(
    async (_isInitial = true) => {
      setActionError(null);
      await refetch();
    },
    [refetch],
  );

  const storedVideoUrl = useMemo(() => {
    if (!video?.hasFile) return null;
    const base = resolveMediaUrl('/api/student/submission/media/video');
    const stamp = new Date(video.submittedAt || 0).getTime() || 0;
    const ticketParam = playbackTicket ? `&ticket=${encodeURIComponent(playbackTicket)}` : '';
    const proxyParam = useProxy ? '&proxy=1' : '';
    return `${base}?v=${encodeURIComponent(video.id)}-${stamp}${ticketParam}${proxyParam}`;
  }, [video?.id, video?.submittedAt, video?.hasFile, playbackTicket, useProxy]);

  const playbackUrl = localPreviewUrl ?? storedVideoUrl;

  const handlePlaybackError = useCallback(() => {
    if (!storedVideoUrl || localPreviewUrl) return;
    if (!useProxy) {
      setUseProxy(true);
      setPreviewError(false);
      if (!playbackTicket && typeof videoApi.getVideoTicket === 'function') {
        void videoApi
          .getVideoTicket()
          .then((res) => {
            if (res?.ticket) {
              setPlaybackTicket(res.ticket);
            }
          })
          .catch(() => {
            // Cookie auth or existing playback fallback will handle failure if ticket fails.
          });
      }
    } else {
      setPreviewError(true);
    }
  }, [storedVideoUrl, localPreviewUrl, useProxy, playbackTicket]);

  const handleRetryPlayback = useCallback(() => {
    setPreviewError(false);
    setUseProxy(false);
    setPlaybackTicket(null);
    if (videoRef.current) {
      videoRef.current.load();
    }
  }, []);

  const prevVideoIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (prevVideoIdRef.current !== undefined && prevVideoIdRef.current !== video?.id) {
      setPreviewError(false);
      setUseProxy(false);
      setPlaybackTicket(null);
    }
    prevVideoIdRef.current = video?.id;
  }, [video?.id]);

  const syncRelatedCaches = () => {
    invalidateApiCache();
    void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['profile'] });
    void queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: PUBLIC_VIDEOS_QUERY_KEY });
  };

  const handleTogglePublish = async (next: boolean) => {
    setPublishing(true);
    setPublishNotice(null);
    try {
      const res = await videoApi.setVideoPublic(next);
      queryClient.setQueryData<VideoMeData>(videoKeys.me(), (prev) =>
        prev && prev.video
          ? {
              ...prev,
              video: {
                ...prev.video,
                isPublic: res.isPublic,
                publishedAt: res.isPublic ? new Date().toISOString() : null,
              },
            }
          : prev,
      );
      const notice =
        res.message || (next ? 'Your video is now public.' : 'Your video is no longer public.');
      setPublishNotice(notice);
      showToast(notice);
      syncRelatedCaches();
    } catch (err: unknown) {
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      const notice = apiMsg || 'Could not update public visibility.';
      setPublishNotice(notice);
      showToast(notice, 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleDelete = async () => {
    const confirmed = await confirm({
      title: 'Delete your introduction video?',
      description: 'The video file and its submission record will be removed. This cannot be undone.',
      confirmLabel: 'Delete video',
      tone: 'danger',
    });
    if (!confirmed) return;
    setDeleting(true);
    setActionError(null);
    try {
      const res = await videoApi.deleteVideo();
      setLocalPreview(null);
      queryClient.setQueryData<VideoMeData>(videoKeys.me(), (prev) => ({
        video: null,
        submission: null,
        maxVideoSizeMb: prev?.maxVideoSizeMb ?? DEFAULT_MAX_VIDEO_MB,
      }));
      setUploadSuccess(false);
      const notice = res.message || 'Your introduction video has been deleted.';
      setDeleteNotice(notice);
      showToast(notice);
      await refetch();
      syncRelatedCaches();
    } catch (err: unknown) {
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      const notice = apiMsg || 'Could not delete your video. Please try again.';
      setActionError(notice);
      showToast(notice, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const inspectVideoFile = (file: File): Promise<VideoMeta> => {
    return new Promise((resolve) => {
      const sizeMb = parseFloat((file.size / (1024 * 1024)).toFixed(1));
      const isLarge = sizeMb > maxVideoSizeMb * 0.6;
      const tempVideo = document.createElement('video');
      tempVideo.preload = 'metadata';
      const tempUrl = URL.createObjectURL(file);
      tempVideo.src = tempUrl;

      const timeout = setTimeout(() => {
        URL.revokeObjectURL(tempUrl);
        resolve({
          durationSec: null,
          durationFormatted: null,
          resolutionFormatted: null,
          sizeMb,
          isLarge,
          durationNotice: null,
        });
      }, 2000);

      tempVideo.onloadedmetadata = () => {
        clearTimeout(timeout);
        URL.revokeObjectURL(tempUrl);
        const durationSec = Math.round(tempVideo.duration || 0);
        const mins = Math.floor(durationSec / 60);
        const secs = durationSec % 60;
        const durationFormatted = mins > 0 ? `${mins}m ${secs < 10 ? '0' : ''}${secs}s` : `${secs}s`;

        let resolutionFormatted = null;
        if (tempVideo.videoHeight) {
          resolutionFormatted = `${tempVideo.videoHeight}p`;
        }

        let durationNotice: string | null = null;
        if (durationSec > 0 && durationSec < 55) {
          durationNotice = `Video duration is ${durationFormatted} (recommended is 60–90 seconds).`;
        } else if (durationSec > 95) {
          durationNotice = `Video duration is ${durationFormatted} (longer than recommended 90s).`;
        }

        resolve({
          durationSec,
          durationFormatted,
          resolutionFormatted,
          sizeMb,
          isLarge,
          durationNotice,
        });
      };

      tempVideo.onerror = () => {
        clearTimeout(timeout);
        URL.revokeObjectURL(tempUrl);
        resolve({
          durationSec: null,
          durationFormatted: null,
          resolutionFormatted: null,
          sizeMb,
          isLarge,
          durationNotice: null,
        });
      };
    });
  };

  const handleCancelUpload = () => {
    uploadGenerationRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setUploading(false);
    setUploadProgress(0);
    setUploadStats(null);
    showToast('Upload cancelled. Your current video is unchanged.', 'info');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const processSelectedFile = async (file: File) => {
    const hasVideoMime = file.type.startsWith('video/');
    const hasVideoExt = /\.(mp4|m4v|webm|mov|ogv)$/i.test(file.name);
    if (!hasVideoMime && !(file.type === '' && hasVideoExt)) {
      setActionError('Choose an MP4, WebM or MOV video.');
      showToast('Choose an MP4, WebM or MOV video.', 'error');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > maxVideoSizeMb * 1024 * 1024) {
      const message = `This video is ${(file.size / (1024 * 1024)).toFixed(1)} MB. The limit is ${maxVideoSizeMb} MB.`;
      setActionError(message);
      showToast(message, 'error');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const generation = ++uploadGenerationRef.current;

    setActionError(null);
    setUploading(true);
    setUploadProgress(0);
    setUploadStats(null);
    setUploadSuccess(false);

    pauseNotificationPolling();
    const meta = await inspectVideoFile(file);
    if (!isMountedRef.current || uploadGenerationRef.current !== generation) {
      resumeNotificationPolling();
      return;
    }
    setVideoMeta(meta);

    const localUrl = URL.createObjectURL(file);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const onProgressStats = (info: UploadProgressInfo) => {
        if (!isMountedRef.current || uploadGenerationRef.current !== generation) return;
        setUploadProgress(info.pct);
        const loadedMb = parseFloat((info.loaded / (1024 * 1024)).toFixed(1));
        const totalMb = parseFloat((info.total / (1024 * 1024)).toFixed(1));
        const speedMb = info.speedBytesPerSec / (1024 * 1024);
        const speedFormatted =
          speedMb >= 0.1
            ? `${speedMb.toFixed(1)} MB/s`
            : `${Math.max(1, Math.round(info.speedBytesPerSec / 1024))} KB/s`;

        const etaFormatted =
          info.estimatedRemainingSec !== null
            ? info.estimatedRemainingSec > 60
              ? `~${Math.ceil(info.estimatedRemainingSec / 60)} min left`
              : `~${info.estimatedRemainingSec}s left`
            : null;

        setUploadStats({
          loadedMb,
          totalMb,
          speedFormatted,
          etaFormatted,
          phase: info.pct >= 100 ? 'confirming' : 'uploading',
        });
      };

      let res: {
        success: boolean;
        id: string;
        driveFileId?: string | null;
        videoDriveId?: string | null;
        previewUrl?: string | null;
        message?: string;
        data?: { driveFileId?: string | null };
      };
      let directUploadFailed = false;

      let uploadSession: { sessionUrl: string | null; chunkSize: number } | null = null;
      try {
        uploadSession = await videoApi.createVideoUploadSession({
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type || 'video/mp4',
        });
      } catch {
        directUploadFailed = true;
      }

      if (!isMountedRef.current || uploadGenerationRef.current !== generation || controller.signal.aborted) {
        URL.revokeObjectURL(localUrl);
        return;
      }

      if (uploadSession?.sessionUrl && !directUploadFailed) {
        try {
          const { driveFileId } = await videoApi.uploadDirectToDrive({
            sessionUrl: uploadSession.sessionUrl,
            file,
            chunkSize: uploadSession.chunkSize,
            onProgress: onProgressStats,
            signal: controller.signal,
          });

          res = await videoApi.completeVideoUpload({ driveFileId });
        } catch (uploadErr: unknown) {
          const msg = uploadErr instanceof Error ? uploadErr.message : '';
          if (controller.signal.aborted || msg.includes('cancelled')) {
            throw uploadErr;
          }
          res = await videoApi.submitVideoStream(
            file,
            onProgressStats,
            controller.signal,
          );
        }
      } else {
        res = await videoApi.submitVideoStream(
          file,
          onProgressStats,
          controller.signal,
        );
      }

      if (!isMountedRef.current || uploadGenerationRef.current !== generation) {
        URL.revokeObjectURL(localUrl);
        return;
      }

      setUploadSuccess(true);
      showToast(res.message || 'Video uploaded. Faculty will review it next.');
      const newDriveId = res.driveFileId || res.videoDriveId || res.data?.driveFileId || null;
      queryClient.setQueryData<VideoMeData>(videoKeys.me(), (prev) => ({
        maxVideoSizeMb: prev?.maxVideoSizeMb ?? DEFAULT_MAX_VIDEO_MB,
        submission: {
          id: res.id || prev?.submission?.id || 'submission',
          status: 'SUBMITTED',
          submittedAt: new Date().toISOString(),
          videoUploaded: true,
          reviewText: null,
          reviewPros: [],
          reviewCons: [],
          reviewedAt: null,
        },
        video: {
          ...(prev?.video || {}),
          id: res.id || prev?.video?.id || 'submission',
          driveFileId: newDriveId || prev?.video?.driveFileId || null,
          filename: file.name,
          sizeMb: parseFloat((file.size / (1024 * 1024)).toFixed(2)),
          mimeType: file.type || 'video/mp4',
          hasFile: true,
          submittedAt: new Date().toISOString(),
          status: 'PENDING',
          reviewNote: null,
          isPublic: false,
          publishedAt: null,
          changeRequestedAt: null,
          changeRequestNote: null,
        },
      }));

      if (newDriveId) {
        URL.revokeObjectURL(localUrl);
        setLocalPreview(null);
      } else {
        setLocalPreview(localUrl);
      }
      void refetch();
      syncRelatedCaches();
    } catch (err: unknown) {
      URL.revokeObjectURL(localUrl);
      if (!isMountedRef.current || uploadGenerationRef.current !== generation) return;
      const errName = err instanceof Error ? err.name : '';
      const errMsg = err instanceof Error ? err.message : '';
      if (errName !== 'AbortError' && !errMsg.includes('cancelled')) {
        const notice = errMsg || 'Failed to upload video. Please try again.';
        setActionError(notice);
        showToast(notice, 'error');
      }
    } finally {
      resumeNotificationPolling();
      if (isMountedRef.current && uploadGenerationRef.current === generation) {
        setUploading(false);
        abortControllerRef.current = null;
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processSelectedFile(file);
  };

  const handleFileDrop = async (file: File) => {
    await processSelectedFile(file);
  };

  return {
    submission,
    video,
    maxVideoSizeMb,
    loading: isPending && !data,
    uploading,
    uploadProgress,
    uploadStats,
    videoMeta,
    error: actionError ?? (isError && !data ? 'Could not load your submission details.' : null),
    uploadSuccess,
    publishing,
    deleting,
    deleteNotice,
    publishNotice,
    previewError,
    useProxy,
    playbackUrl,
    fileInputRef,
    videoRef,
    loadSubmission,
    handlePlaybackError,
    handleRetryPlayback,
    handleTogglePublish,
    handleDelete,
    handleCancelUpload,
    handleFileSelect,
    handleFileDrop,
  };
}
