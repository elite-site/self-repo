import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Maximize2,
  Minimize2,
  Loader2,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/Button';
import { ErrorState } from '@/shared/ui/ErrorState';
import { getApiBaseUrl } from '@/shared/api/client';
import { useAutoHideControls } from '@/shared/hooks/useAutoHideControls';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { formatTimestamp, formatAriaTimestamp } from '../lib/timecode';
import { usePlayback } from '../hooks/usePlayback';
import { useLessonShortcuts } from '../hooks/useLessonShortcuts';

export interface VideoLessonPlayerProps {
  lessonId: string;
  initialSeconds?: number;
  initialCompleted?: boolean;
  maxPositionSec?: number;
  durationSec?: number | null;
  onProgress?: (progress: { secondsWatched: number; maxPositionSec: number; completed?: boolean }) => void;
  onTimeUpdate?: (seconds: number) => void;
  onPlaybackProgress?: (state: { currentTime: number; durationSec: number; isEnded: boolean }) => void;
  onPlayerReady?: (controller: {
    seekTo: (seconds: number) => void;
    play: () => void;
    pause: () => void;
    setPlaybackRate: (rate: number) => void;
  }) => void;
  isTheater?: boolean;
  onToggleTheater?: () => void;
  nextLessonTitle?: string;
  onNextLesson?: () => void;
  className?: string;
}

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
const SEEK_STEP_SEC = 5;
const PREPARING_SLOW_THRESHOLD_SEC = 15;
const COMPLETION_THRESHOLD = 0.9;
const RESUME_END_RESET_THRESHOLD = 0.95;

function computeResumeSeconds(
  initialSeconds: number,
  durationSec: number | null | undefined,
  initialCompleted?: boolean,
): number {
  const raw = Math.max(0, initialSeconds || 0);
  if (initialCompleted) return 0;
  const dur = durationSec && durationSec > 0 ? durationSec : 0;
  if (dur > 0 && raw / dur >= RESUME_END_RESET_THRESHOLD) return 0;
  return raw;
}

export const VideoLessonPlayer: React.FC<VideoLessonPlayerProps> = ({
  lessonId,
  initialSeconds = 0,
  initialCompleted = false,
  maxPositionSec = 0,
  durationSec,
  onProgress,
  onTimeUpdate,
  onPlaybackProgress,
  onPlayerReady,
  isTheater = false,
  onToggleTheater,
  nextLessonTitle,
  onNextLesson,
  className,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const speedMenuRef = useRef<HTMLDivElement>(null);
  const timeBarRef = useRef<HTMLDivElement>(null);

  // Playback lease & presigned URL from hook
  const { status, url, errorMessage, refreshUrl } = usePlayback(lessonId);

  // Video playback states
  const [displayUrl, setDisplayUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isEnded, setIsEnded] = useState(false);
  const [currentTime, setCurrentTime] = useState(() =>
    computeResumeSeconds(initialSeconds, durationSec, initialCompleted),
  );
  const [duration, setDuration] = useState(durationSec || 0);
  const [bufferedFraction, setBufferedFraction] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(100);
  const [isSpeedOpen, setIsSpeedOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [preparingElapsedSec, setPreparingElapsedSec] = useState(0);
  const [hoverPreview, setHoverPreview] = useState<{ pct: number; time: string } | null>(null);

  // Auto-next countdown
  const [countdown, setCountdown] = useState<number | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Tracking refs
  const hasInitializedTimeRef = useRef(false);
  const displayUrlRef = useRef<string | null>(null);
  const prevUrlLessonRef = useRef(lessonId);
  const swapStateRef = useRef<{ time: number; wasPlaying: boolean; rate: number } | null>(null);
  const initialSecondsRef = useRef(initialSeconds);
  const initialCompletedRef = useRef(Boolean(initialCompleted));
  const currentTimeRef = useRef(
    computeResumeSeconds(initialSeconds, durationSec, initialCompleted),
  );
  const lastTickTimeRef = useRef(currentTimeRef.current);
  const durationRef = useRef(durationSec || 0);
  const maxPosRef = useRef(Math.max(currentTimeRef.current, maxPositionSec || 0));
  const secondsWatchedRef = useRef(Math.max(0, initialSeconds || 0));
  const isCompletedRef = useRef(Boolean(initialCompleted));
  const playbackRateRef = useRef<number>(1);
  const isDraggingRef = useRef(false);
  const dragValueRef = useRef(0);

  const onProgressRef = useRef(onProgress);
  const onTimeUpdateRef = useRef(onTimeUpdate);
  const onPlaybackProgressRef = useRef(onPlaybackProgress);
  const onPlayerReadyRef = useRef(onPlayerReady);
  const onNextLessonRef = useRef(onNextLesson);

  const metricsByLessonRef = useRef<
    Map<string, { secondsWatched: number; maxPositionSec: number; completed: boolean }>
  >(new Map());
  const progressCbByLessonRef = useRef<
    Map<string, NonNullable<VideoLessonPlayerProps['onProgress']>>
  >(new Map());
  const pageUnloadingRef = useRef(false);

  useEffect(() => {
    onProgressRef.current = onProgress;
    onTimeUpdateRef.current = onTimeUpdate;
    onPlaybackProgressRef.current = onPlaybackProgress;
    onPlayerReadyRef.current = onPlayerReady;
    onNextLessonRef.current = onNextLesson;
  });

  useEffect(() => {
    if (lessonId && onProgress) {
      progressCbByLessonRef.current.set(lessonId, onProgress);
    }
  }, [lessonId, onProgress]);

  const { visible: controlsVisible, reveal, scheduleHide } = useAutoHideControls();
  const prefersReducedMotion = useReducedMotion();

  // Initialize playback state strictly on [lessonId] change so 10s progressMutation
  // cache updates never reset currentTime, hasInitializedTimeRef, isEnded, or videoError.
  useEffect(() => {
    hasInitializedTimeRef.current = false;
    swapStateRef.current = null;
    displayUrlRef.current = null;
    setDisplayUrl(null);
    setVideoError(null);
    setIsPlaying(false);
    setIsBuffering(false);
    setIsEnded(false);
    setPreparingElapsedSec(0);
    setHoverPreview(null);
    setCountdown(null);
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }

    initialSecondsRef.current = initialSeconds;
    initialCompletedRef.current = Boolean(initialCompleted);
    isCompletedRef.current = Boolean(initialCompleted);

    const start = computeResumeSeconds(initialSeconds, durationSec, initialCompleted);
    currentTimeRef.current = start;
    lastTickTimeRef.current = start;
    maxPosRef.current = Math.max(start, maxPositionSec || 0);
    secondsWatchedRef.current = Math.max(0, initialSeconds || 0);
    setCurrentTime(start);
    if (lessonId) {
      metricsByLessonRef.current.set(lessonId, {
        secondsWatched: Math.floor(secondsWatchedRef.current),
        maxPositionSec: Math.floor(maxPosRef.current),
        completed: Boolean(initialCompleted),
      });
    }

    if (durationSec && durationSec > 0) {
      setDuration(durationSec);
      durationRef.current = durationSec;
    } else {
      setDuration(0);
      durationRef.current = 0;
    }
  }, [lessonId]);

  // Metadata fallback: fill duration if prop arrives after mount without resetting playback state.
  useEffect(() => {
    if (durationSec && durationSec > 0 && durationRef.current <= 0) {
      setDuration(durationSec);
      durationRef.current = durationSec;
    }
  }, [durationSec]);

  // Elapsed timer while cache preparation is running.
  useEffect(() => {
    if (status !== 'PREPARING') {
      setPreparingElapsedSec(0);
      return;
    }
    setPreparingElapsedSec(0);
    const interval = setInterval(() => {
      setPreparingElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [status, lessonId]);

  // Emit unified playback state for next-lesson pre-warming.
  useEffect(() => {
    if (status !== 'READY') return;
    onPlaybackProgressRef.current?.({
      currentTime,
      durationSec: duration,
      isEnded,
    });
  }, [status, currentTime, duration, isEnded]);

  // Report progress callback
  const syncLessonMetrics = useCallback(
    (targetLessonId: string) => {
      const video = videoRef.current;
      const cur = video && Number.isFinite(video.currentTime) ? video.currentTime : currentTimeRef.current;
      const maxPos = Math.max(maxPosRef.current, cur);
      maxPosRef.current = maxPos;

      const dur = durationRef.current || durationSec || 0;
      const secWatched = dur > 0 ? Math.min(dur, secondsWatchedRef.current) : secondsWatchedRef.current;
      secondsWatchedRef.current = secWatched;
      const completed = isCompletedRef.current || (dur > 0 && secWatched / dur >= COMPLETION_THRESHOLD);
      if (completed) {
        isCompletedRef.current = true;
      }

      const payload = {
        secondsWatched: Math.floor(secWatched),
        maxPositionSec: Math.floor(maxPos),
        completed,
      };
      if (targetLessonId) {
        metricsByLessonRef.current.set(targetLessonId, payload);
      }
      return payload;
    },
    [durationSec],
  );

  const reportProgress = useCallback(() => {
    const payload = syncLessonMetrics(lessonId);
    const cb = progressCbByLessonRef.current.get(lessonId) ?? onProgressRef.current;
    cb?.(payload);
  }, [lessonId, syncLessonMetrics]);

  const sendKeepaliveProgressForLesson = useCallback(
    (targetLessonId: string) => {
      if (!targetLessonId || typeof fetch !== 'function') {
        return;
      }
      try {
        const payload =
          targetLessonId === lessonId
            ? syncLessonMetrics(targetLessonId)
            : metricsByLessonRef.current.get(targetLessonId) ?? {
                secondsWatched: 0,
                maxPositionSec: 0,
                completed: false,
              };
        const url = `${getApiBaseUrl()}/student/learning/lessons/${targetLessonId}/progress`;
        let token: string | null = null;
        try {
          token =
            typeof window !== 'undefined' ? window.localStorage.getItem('student_token') : null;
        } catch {
          // Ignore storage access errors
        }
        void fetch(url, {
          method: 'POST',
          keepalive: true,
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(payload),
        })?.catch?.(() => {});
      } catch (err) {
        console.warn('VideoLessonPlayer: keepalive progress failed non-fatally:', err);
      }
    },
    [lessonId, syncLessonMetrics],
  );

  // Flush progress strictly to capturedLessonId:
  // - keepalive fetch only on browser pagehide/beforeunload
  // - reportProgress (axios mutation) only on SPA unmount/lesson transition
  useEffect(() => {
    const capturedLessonId = lessonId;
    const capturedOnProgress = onProgress;
    pageUnloadingRef.current = false;

    const handlePageUnload = () => {
      if (pageUnloadingRef.current) return;
      pageUnloadingRef.current = true;
      sendKeepaliveProgressForLesson(capturedLessonId);
    };

    window.addEventListener('pagehide', handlePageUnload);
    window.addEventListener('beforeunload', handlePageUnload);

    return () => {
      window.removeEventListener('pagehide', handlePageUnload);
      window.removeEventListener('beforeunload', handlePageUnload);

      const isUnloading =
        pageUnloadingRef.current ||
        (typeof document !== 'undefined' && document.visibilityState === 'hidden');
      if (!isUnloading && capturedLessonId) {
        const metrics = metricsByLessonRef.current.get(capturedLessonId);
        const cb = progressCbByLessonRef.current.get(capturedLessonId) ?? capturedOnProgress;
        if (cb && metrics && (metrics.secondsWatched > 0 || metrics.maxPositionSec > 0 || metrics.completed)) {
          cb(metrics);
        }
      }
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
    };
  }, [lessonId]);

  // Periodic 10s progress reporter while playing
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      reportProgress();
    }, 10_000);
    return () => clearInterval(interval);
  }, [isPlaying, reportProgress]);

  // Auto-hide controls triggers
  useEffect(() => {
    scheduleHide({ isPlaying, containerRef });
  }, [isPlaying, scheduleHide]);

  // Seamless URL swap: capture video state BEFORE updating displayUrl in DOM
  useEffect(() => {
    if (prevUrlLessonRef.current !== lessonId) {
      prevUrlLessonRef.current = lessonId;
      displayUrlRef.current = null;
      setDisplayUrl(null);
      return;
    }
    if (status !== 'READY' || !url) {
      if (status !== 'READY') {
        displayUrlRef.current = null;
        setDisplayUrl(null);
      }
      return;
    }
    const currentDisplay = displayUrlRef.current;
    if (currentDisplay && currentDisplay !== url && videoRef.current) {
      const video = videoRef.current;
      swapStateRef.current = {
        time: Number.isFinite(video.currentTime) ? video.currentTime : currentTimeRef.current,
        wasPlaying: !video.paused && !video.ended,
        rate:
          Number.isFinite(video.playbackRate) && video.playbackRate > 0
            ? video.playbackRate
            : playbackRateRef.current,
      };
    }
    displayUrlRef.current = url;
    setDisplayUrl(url);
  }, [url, status, lessonId]);

  const restoreSwapStateOrInitial = useCallback(
    (phase: 'loadedMetadata' | 'canPlay') => {
      const video = videoRef.current;
      if (!video) return;

      if (swapStateRef.current) {
        const { time, wasPlaying, rate } = swapStateRef.current;
        video.playbackRate = rate;
        setPlaybackRate(rate);
        playbackRateRef.current = rate;

        if (phase === 'loadedMetadata' || Math.abs(video.currentTime - time) > 0.5) {
          video.currentTime = time;
        }
        setCurrentTime(time);
        currentTimeRef.current = time;
        lastTickTimeRef.current = time;

        // Clear swap state only once canPlay fires and seeking has succeeded (iOS Safari safe)
        if (phase === 'canPlay') {
          swapStateRef.current = null;
          if (wasPlaying) {
            video.play().catch(() => {});
          }
        }
      } else if (!hasInitializedTimeRef.current) {
        const effectiveDur =
          video.duration && Number.isFinite(video.duration)
            ? video.duration
            : durationRef.current || durationSec || 0;
        const start = computeResumeSeconds(
          initialSecondsRef.current,
          effectiveDur,
          initialCompletedRef.current,
        );
        if (start > 0 && Number.isFinite(start)) {
          const clampedStart = effectiveDur > 0 ? Math.min(start, effectiveDur) : start;
          video.currentTime = clampedStart;
          setCurrentTime(clampedStart);
          currentTimeRef.current = clampedStart;
          lastTickTimeRef.current = clampedStart;
        } else {
          video.currentTime = 0;
          setCurrentTime(0);
          currentTimeRef.current = 0;
          lastTickTimeRef.current = 0;
        }
        if (playbackRateRef.current !== 1) {
          video.playbackRate = playbackRateRef.current;
        }
        hasInitializedTimeRef.current = true;
      }
    },
    [durationSec],
  );

  // Video event handlers
  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.duration && Number.isFinite(video.duration)) {
      setDuration(video.duration);
      durationRef.current = video.duration;
    }

    restoreSwapStateOrInitial('loadedMetadata');
    updateBuffered();
  };

  const handleCanPlay = () => {
    restoreSwapStateOrInitial('canPlay');
    setIsBuffering(false);
  };

  const updateBuffered = () => {
    const video = videoRef.current;
    if (!video || video.buffered.length === 0 || !video.duration) return;
    try {
      const bufferedEnd = video.buffered.end(video.buffered.length - 1);
      setBufferedFraction(Math.min(1, Math.max(0, bufferedEnd / video.duration)));
    } catch {
      // ignore
    }
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    const cur = video.currentTime;
    const delta = cur - lastTickTimeRef.current;
    // Count only continuous forward playback (<= 3s between ticks) so a single
    // forward scrub to 90%+ does not prematurely mark secondsWatched complete.
    if (!isDraggingRef.current && delta > 0 && delta <= 3) {
      const dur = durationRef.current || durationSec || 0;
      const nextWatched = secondsWatchedRef.current + delta;
      secondsWatchedRef.current = dur > 0 ? Math.min(dur, nextWatched) : nextWatched;
      if (dur > 0 && secondsWatchedRef.current / dur >= COMPLETION_THRESHOLD) {
        isCompletedRef.current = true;
      }
    }
    lastTickTimeRef.current = cur;
    currentTimeRef.current = cur;
    maxPosRef.current = Math.max(maxPosRef.current, cur);
    if (lessonId) {
      const dur = durationRef.current || durationSec || 0;
      const secWatched = dur > 0 ? Math.min(dur, secondsWatchedRef.current) : secondsWatchedRef.current;
      metricsByLessonRef.current.set(lessonId, {
        secondsWatched: Math.floor(secWatched),
        maxPositionSec: Math.floor(maxPosRef.current),
        completed: isCompletedRef.current,
      });
    }
    if (!isDraggingRef.current) {
      setCurrentTime(cur);
    }
    onTimeUpdateRef.current?.(cur);
    updateBuffered();
  };

  const handlePlay = () => {
    setIsPlaying(true);
    setIsEnded(false);
    setIsBuffering(false);
    setCountdown(null);
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  };

  const handlePause = () => {
    setIsPlaying(false);
    reportProgress();
  };

  const handleWaiting = () => {
    setIsBuffering(true);
  };

  const handlePlaying = () => {
    setIsBuffering(false);
    setIsPlaying(true);
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setIsEnded(true);
    reportProgress();

    if (onNextLessonRef.current) {
      setCountdown(5);
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
      }
      countdownTimerRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev === null) return null;
          if (prev <= 1) {
            clearInterval(countdownTimerRef.current!);
            countdownTimerRef.current = null;
            onNextLessonRef.current?.();
            return null;
          }
          return prev - 1;
        });
      }, 1000);
    }
  };

  const handleVideoError = () => {
    const video = videoRef.current;
    const code = video?.error?.code;
    const msg =
      code === 2
        ? 'Network error while fetching video'
        : code === 3
        ? 'Video decoding error'
        : code === 4
        ? 'Playback lease expired or video format unsupported'
        : 'Playback error occurred';
    setVideoError(msg);
  };

  // Playback control actions
  const togglePlayPause = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      if (video.ended) {
        video.currentTime = 0;
        lastTickTimeRef.current = 0;
        currentTimeRef.current = 0;
        setCurrentTime(0);
        setIsEnded(false);
        setCountdown(null);
      }
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, []);

  const seekTo = useCallback(
    (targetSec: number) => {
      const video = videoRef.current;
      const maxDur = durationRef.current || duration || 100;
      const clamped = Math.max(0, Math.min(maxDur, targetSec));
      if (video) {
        video.currentTime = clamped;
      }
      lastTickTimeRef.current = clamped;
      currentTimeRef.current = clamped;
      setCurrentTime(clamped);
      onTimeUpdateRef.current?.(clamped);
    },
    [duration],
  );

  const seekDelta = useCallback(
    (deltaSec: number) => {
      const video = videoRef.current;
      const base = video && Number.isFinite(video.currentTime) ? video.currentTime : currentTimeRef.current;
      seekTo(base + deltaSec);
    },
    [seekTo],
  );

  // Drag-on-release scrub bar (prevents R2 Range request storms while dragging)
  const handleSeekPointerDown = useCallback((e: React.PointerEvent<HTMLInputElement>) => {
    isDraggingRef.current = true;
    dragValueRef.current = Number((e.target as HTMLInputElement).value);
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Non-fatal in environments without pointer capture support
      }
    }
  }, []);

  const handleSeekPointerMove = useCallback((e: React.PointerEvent<HTMLInputElement>) => {
    if (!isDraggingRef.current) return;
    const nextVal = Number((e.target as HTMLInputElement).value);
    dragValueRef.current = nextVal;
    setCurrentTime(nextVal);
  }, []);

  const commitPointerSeek = useCallback(
    (e: React.PointerEvent<HTMLInputElement>) => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      if (typeof e.currentTarget.releasePointerCapture === 'function') {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Non-fatal
        }
      }
      seekTo(dragValueRef.current);
    },
    [seekTo],
  );

  const handleSeekKeyboard = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const target = Number.parseFloat(e.target.value);
      if (!Number.isFinite(target)) return;

      if (isDraggingRef.current) {
        dragValueRef.current = target;
        setCurrentTime(target);
        return;
      }
      seekTo(target);
    },
    [seekTo],
  );

  const handleTimeBarMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const bar = timeBarRef.current;
    const dur = durationRef.current;
    if (!bar || dur <= 0) return;
    const rect = bar.getBoundingClientRect();
    const width = rect.width > 0 ? rect.width : bar.clientWidth > 0 ? bar.clientWidth : 100;
    const rawPct = (e.clientX - rect.left) / width;
    const pct = Number.isFinite(rawPct) ? Math.max(0, Math.min(1, rawPct)) : 0;
    const hoverSec = pct * dur;
    setHoverPreview({ pct: pct * 100, time: formatTimestamp(hoverSec) });
  }, []);

  const handleTimeBarMouseLeave = useCallback(() => {
    setHoverPreview(null);
  }, []);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
  }, []);

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);
    const video = videoRef.current;
    if (video) {
      video.volume = newVol / 100;
      if (newVol > 0 && video.muted) {
        video.muted = false;
        setIsMuted(false);
      } else if (newVol === 0 && !video.muted) {
        video.muted = true;
        setIsMuted(true);
      }
    }
  };

  const handleSpeedChange = useCallback((rate: number) => {
    const video = videoRef.current;
    if (video) {
      video.playbackRate = rate;
    }
    playbackRateRef.current = rate;
    setPlaybackRate(rate);
    setIsSpeedOpen(false);
  }, []);

  useEffect(() => {
    onPlayerReadyRef.current?.({
      seekTo,
      play: () => {
        videoRef.current?.play().catch(() => {});
      },
      pause: () => {
        videoRef.current?.pause();
      },
      setPlaybackRate: handleSpeedChange,
    });
  }, [lessonId, seekTo, handleSpeedChange]);

  const toggleFullscreen = useCallback(async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.warn('Fullscreen toggle failed non-fatally:', err);
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Cancel auto-next countdown
  const handleCancelCountdown = () => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdown(null);
  };

  // Replay action
  const handleReplay = () => {
    const video = videoRef.current;
    if (!video) return;
    setIsEnded(false);
    setCountdown(null);
    video.currentTime = 0;
    lastTickTimeRef.current = 0;
    currentTimeRef.current = 0;
    setCurrentTime(0);
    video.play().catch(() => {});
  };

  // Attach keyboard shortcuts
  useLessonShortcuts({
    onPlayPause: togglePlayPause,
    onSeek: seekDelta,
    onToggleMute: toggleMute,
    onToggleFullscreen: toggleFullscreen,
    enabled: status === 'READY' && !videoError,
  });

  const handleContainerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 't' || e.key === 'T') {
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      e.preventDefault();
      onToggleTheater?.();
    } else if (e.key === 'Escape') {
      setIsSpeedOpen(false);
    }
  };

  // Click / pointer handlers for UI activity
  const handlePointerMove = useCallback(() => {
    reveal();
    scheduleHide({ isPlaying, containerRef });
  }, [reveal, scheduleHide, isPlaying]);

  // Progress bar percentages
  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const bufferedPercent = Math.min(100, bufferedFraction * 100);
  const maxPositionPercent =
    duration > 0 && maxPositionSec ? Math.min(100, Math.max(0, (maxPositionSec / duration) * 100)) : 0;

  // ── UI States (ERR-17) ──────────────────────────────────────────────────────

  if (status === 'PREPARING') {
    const isSlowSync = preparingElapsedSec >= PREPARING_SLOW_THRESHOLD_SEC;
    return (
      <div
        className={cn(
          'relative flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-edge bg-surface-sunken p-8 text-center shadow-md',
          className,
        )}
        role="status"
        aria-live="polite"
      >
        <Loader2
          className={cn('mb-3 size-10 text-brand', !prefersReducedMotion && 'animate-spin')}
          aria-hidden="true"
        />
        <h4 className="font-ui text-body-md font-semibold text-ink">
          {isSlowSync
            ? 'Still syncing large video to edge cache…'
            : 'Preparing lecture stream from vault…'}
        </h4>
        <p className="mt-1 max-w-sm text-label-xs text-ink-muted">
          {isSlowSync
            ? 'Large lectures take a little longer on first load. You can wait, retry, or move to the next lesson.'
            : 'Securing your playback session and warming the lecture stream. This usually takes a few moments.'}
        </p>
        <span className="mt-3 inline-flex items-center rounded-full border border-edge bg-surface px-3 py-1 font-mono text-label-xs tabular-nums text-ink-secondary">
          Elapsed {formatTimestamp(preparingElapsedSec)}
        </span>
        {isSlowSync && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refreshUrl()}
              className="min-h-[44px]"
            >
              Retry
            </Button>
            {onNextLesson && (
              <Button
                variant="primary"
                size="sm"
                onClick={onNextLesson}
                className="min-h-[44px] gap-1.5"
              >
                <span>Next lesson</span>
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }

  if (status === 'ERROR') {
    return (
      <div
        className={cn(
          'relative flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-edge bg-surface-sunken p-6 text-center shadow-md',
          className,
        )}
      >
        <ErrorState
          title="Unable to load video playback"
          message={errorMessage || 'We encountered an error while securing your playback session.'}
          onRetry={refreshUrl}
        />
      </div>
    );
  }

  if (videoError) {
    return (
      <div
        className={cn(
          'relative flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-edge bg-surface-sunken p-6 text-center shadow-md',
          className,
        )}
      >
        <AlertTriangle className="mb-3 size-10 text-warning" aria-hidden="true" />
        <h4 className="font-ui text-body-md font-semibold text-ink">Video Playback Error</h4>
        <p className="mt-1 max-w-sm text-label-xs text-ink-muted">{videoError}</p>
        <Button
          variant="primary"
          onClick={() => {
            setVideoError(null);
            void refreshUrl();
          }}
          className="mt-4 min-h-[44px]"
        >
          Retry Video
        </Button>
      </div>
    );
  }

  const controlsClass = cn(
    'absolute inset-x-0 bottom-0 select-none transition-opacity duration-quick z-20',
    controlsVisible || !isPlaying ? 'opacity-100' : 'pointer-events-none opacity-0',
  );

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleContainerKeyDown}
      onPointerMove={handlePointerMove}
      onTouchStart={handlePointerMove}
      onFocus={reveal}
      role="region"
      aria-label="Video Player"
      className={cn(
        'group relative flex w-full flex-col overflow-hidden rounded-xl bg-black shadow-md transition-shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black',
        isTheater && 'w-full max-w-none shadow-2xl',
        isFullscreen && 'h-full w-full justify-between rounded-none',
        className,
      )}
    >
      {/* HTML5 video element */}
      <div
        className={cn(
          'relative w-full overflow-hidden bg-black',
          isFullscreen ? 'flex flex-1 items-center justify-center' : 'aspect-video',
        )}
        onClick={togglePlayPause}
        onDoubleClick={toggleFullscreen}
        aria-hidden="true"
      >
        {displayUrl && (
          <video
            ref={videoRef}
            src={displayUrl}
            preload="metadata"
            playsInline
            onLoadedMetadata={handleLoadedMetadata}
            onCanPlay={handleCanPlay}
            onTimeUpdate={handleTimeUpdate}
            onPlay={handlePlay}
            onPause={handlePause}
            onWaiting={handleWaiting}
            onPlaying={handlePlaying}
            onEnded={handleEnded}
            onError={handleVideoError}
            className="h-full w-full object-contain"
            aria-label="Lesson video content"
          />
        )}
      </div>

      {/* Centre play / pause overlay (when paused & not ended) */}
      {!isBuffering && !isEnded && (
        <button
          type="button"
          onClick={togglePlayPause}
          tabIndex={-1}
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 m-auto flex size-16 items-center justify-center rounded-full',
            'bg-black/40 text-on-brand backdrop-blur-sm transition-opacity duration-normal z-10',
            isPlaying ? 'opacity-0' : 'pointer-events-auto opacity-100',
          )}
        >
          <Play className="ml-1 size-7 fill-current" aria-hidden="true" />
        </button>
      )}

      {/* Buffering spinner */}
      {isBuffering && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
          <Loader2
            className={cn('size-10 text-on-brand', !prefersReducedMotion && 'animate-spin')}
            aria-hidden="true"
          />
          <p role="status" className="sr-only">
            Loading video
          </p>
        </div>
      )}

      {/* End screen / Auto-next countdown overlay */}
      {isEnded && (
        <div
          className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-black/85 p-6 text-center text-on-brand"
          role="dialog"
          aria-label="Video ended"
        >
          {countdown !== null ? (
            <div className="flex flex-col items-center gap-3">
              <div
                className={cn(
                  'flex size-14 items-center justify-center rounded-full bg-brand font-mono text-heading-md font-bold text-on-brand shadow-lg',
                  !prefersReducedMotion && 'animate-pulse',
                )}
                aria-live="assertive"
              >
                {countdown}
              </div>
              <h3 className="text-body-lg font-semibold">Next lesson in {countdown}...</h3>
              {nextLessonTitle && (
                <p className="max-w-md text-label-sm text-on-brand/80 truncate">{nextLessonTitle}</p>
              )}
              <div className="mt-2 flex items-center gap-3">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleCancelCountdown}
                  className="min-h-[44px] min-w-[80px]"
                >
                  Cancel
                </Button>
                {onNextLesson && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      if (countdownTimerRef.current) {
                        clearInterval(countdownTimerRef.current);
                        countdownTimerRef.current = null;
                      }
                      setCountdown(null);
                      onNextLesson();
                    }}
                    className="min-h-[44px] gap-1.5"
                  >
                    <span>Play Now</span>
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <p className="text-label-lg font-semibold text-on-brand">Video ended</p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleReplay}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-white/15 px-4 text-label-sm font-semibold text-on-brand transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  <span>Replay</span>
                </button>
                {onNextLesson && (
                  <button
                    type="button"
                    onClick={onNextLesson}
                    aria-label={nextLessonTitle ? `Next lesson: ${nextLessonTitle}` : 'Next lesson'}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand px-4 text-label-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                  >
                    <span>{nextLessonTitle ? `Next: ${nextLessonTitle}` : 'Next lesson'}</span>
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Controls overlay */}
      <div className={controlsClass}>
        {/* Smooth gradient scrim behind controls */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />

        {/* Time / Seek bar */}
        <div
          ref={timeBarRef}
          className="relative px-3 pt-8 sm:px-4"
          onMouseMove={handleTimeBarMouseMove}
          onMouseLeave={handleTimeBarMouseLeave}
        >
          {/* Hover preview bubble */}
          {hoverPreview && (
            <div
              className="pointer-events-none absolute bottom-full z-10 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md border border-white/10 bg-zinc-950/95 px-2.5 py-1 text-label-xs text-white shadow-xl backdrop-blur-sm"
              style={{ left: `${Math.min(92, Math.max(8, hoverPreview.pct))}%` }}
              aria-hidden="true"
            >
              <span className="font-mono font-semibold tabular-nums">{hoverPreview.time}</span>
            </div>
          )}

          <div className="group/bar relative flex h-5 cursor-pointer items-center">
            <div className="relative h-1 w-full overflow-visible rounded-full bg-white/25 transition-[height] duration-fast group-hover/bar:h-1.5">
              {/* Buffered progress layer */}
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-white/35"
                style={{ width: `${bufferedPercent}%` }}
              />
              {/* Max position (previously reached) layer */}
              {maxPositionPercent > progressPercent && (
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-brand/45"
                  style={{ width: `${maxPositionPercent}%` }}
                  aria-hidden="true"
                />
              )}
              {/* Played progress layer */}
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-brand transition-[width] duration-100 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
              {/* Scrubber thumb */}
              <div
                className="pointer-events-none absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 scale-90 rounded-full bg-brand ring-2 ring-white shadow-md transition-transform duration-fast group-hover/bar:scale-110 group-focus-within/bar:scale-110"
                style={{ left: `${progressPercent}%` }}
                aria-hidden="true"
              />
            </div>

            {/* Accessible range input for drag-on-release seeking */}
            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : 100}
              step={0.1}
              value={currentTime}
              onPointerDown={handleSeekPointerDown}
              onPointerMove={handleSeekPointerMove}
              onPointerUp={commitPointerSeek}
              onPointerCancel={commitPointerSeek}
              onChange={handleSeekKeyboard}
              aria-label="Seek video"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              aria-valuetext={formatAriaTimestamp(currentTime, duration)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
        </div>

        {/* Controls toolbar */}
        <div className="relative flex items-center justify-between gap-1 px-2 pb-2 pt-1 sm:gap-2 sm:px-4">
          {/* Left group */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 min-w-0">
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause video (Space or k)' : 'Play video (Space or k)'}
              title={isPlaying ? 'Pause (k)' : 'Play (k)'}
              className="inline-flex size-10 sm:size-11 shrink-0 items-center justify-center rounded-lg text-on-brand transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              {isPlaying ? (
                <Pause className="size-5 fill-current" aria-hidden="true" />
              ) : (
                <Play className="ml-0.5 size-5 fill-current" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => seekDelta(-SEEK_STEP_SEC)}
              aria-label={`Jump back ${SEEK_STEP_SEC} seconds (j or Left Arrow)`}
              title={`Rewind ${SEEK_STEP_SEC}s (j)`}
              className="hidden sm:inline-flex h-11 min-w-[44px] items-center justify-center gap-0.5 rounded-lg px-2 text-on-brand transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              <span className="text-label-xs font-semibold tabular-nums">{SEEK_STEP_SEC}</span>
            </button>

            <button
              type="button"
              onClick={() => seekDelta(SEEK_STEP_SEC)}
              aria-label={`Jump forward ${SEEK_STEP_SEC} seconds (l or Right Arrow)`}
              title={`Forward ${SEEK_STEP_SEC}s (l)`}
              className="hidden sm:inline-flex h-11 min-w-[44px] items-center justify-center gap-0.5 rounded-lg px-2 text-on-brand transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              <RotateCw className="size-4" aria-hidden="true" />
              <span className="text-label-xs font-semibold tabular-nums">{SEEK_STEP_SEC}</span>
            </button>

            <div
              className="flex items-center pl-1 font-mono text-[11px] sm:text-label-xs font-medium tabular-nums text-on-brand/80 select-none shrink-0 sm:pl-2"
              aria-live="off"
            >
              <span className="text-on-brand">{formatTimestamp(currentTime)}</span>
              <span className="mx-1 text-on-brand/50">/</span>
              <span>{formatTimestamp(duration)}</span>
            </div>

            {/* Mute button */}
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute video (m)' : 'Mute video (m)'}
              title={isMuted ? 'Unmute (m)' : 'Mute (m)'}
              className="inline-flex size-10 sm:size-11 shrink-0 items-center justify-center rounded-lg text-on-brand transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              {isMuted ? (
                <VolumeX className="size-4" aria-hidden="true" />
              ) : (
                <Volume2 className="size-4" aria-hidden="true" />
              )}
            </button>

            {/* Volume slider */}
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              aria-label="Volume"
              aria-valuetext={`${isMuted ? 0 : volume} percent`}
              className="hidden h-1.5 w-20 cursor-pointer appearance-none rounded-full accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black md:block"
            />
          </div>

          {/* Right group */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            {/* Playback speed selector */}
            <div className="relative" ref={speedMenuRef}>
              <button
                type="button"
                onClick={() => setIsSpeedOpen((prev) => !prev)}
                aria-label={`Playback speed: ${playbackRate}x`}
                aria-haspopup="listbox"
                aria-expanded={isSpeedOpen}
                title="Playback speed"
                className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-lg px-2.5 text-label-xs font-semibold text-on-brand transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                <span>{playbackRate}x</span>
              </button>

              {isSpeedOpen && (
                <div
                  role="listbox"
                  aria-label="Select playback speed"
                  className="absolute bottom-full right-0 z-30 mb-2 w-24 overflow-hidden rounded-xl border border-white/15 bg-zinc-950/95 py-1 shadow-2xl backdrop-blur-md"
                >
                  {PLAYBACK_RATES.map((rate) => {
                    const isSelected = playbackRate === rate;
                    return (
                      <button
                        key={rate}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSpeedChange(rate)}
                        className={cn(
                          'flex min-h-[40px] w-full items-center justify-between px-3 py-1.5 text-left text-label-xs font-mono tabular-nums transition-colors',
                          isSelected
                            ? 'bg-brand/20 font-semibold text-white'
                            : 'text-white/80 hover:bg-white/10 hover:text-white',
                        )}
                      >
                        <span>{rate}x</span>
                        {isSelected && (
                          <span className="text-xs text-brand" aria-hidden="true">
                            ✓
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Theater mode button */}
            {onToggleTheater && (
              <button
                type="button"
                onClick={onToggleTheater}
                aria-label={isTheater ? 'Exit theater mode (t)' : 'Theater mode (t)'}
                title={isTheater ? 'Exit theater mode (t)' : 'Theater mode (t)'}
                className="hidden lg:inline-flex size-11 items-center justify-center rounded-lg text-on-brand transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                {isTheater ? (
                  <Minimize2 className="size-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="size-4" aria-hidden="true" />
                )}
              </button>
            )}

            {/* Fullscreen button */}
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen (f)' : 'Fullscreen (f)'}
              title={isFullscreen ? 'Exit fullscreen (f)' : 'Fullscreen (f)'}
              className="inline-flex size-10 sm:size-11 shrink-0 items-center justify-center rounded-lg text-on-brand transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              {isFullscreen ? (
                <Minimize className="size-4" aria-hidden="true" />
              ) : (
                <Maximize className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
