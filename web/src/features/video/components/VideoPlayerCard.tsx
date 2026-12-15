import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { resolveMediaUrl } from '@/shared/api';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { transitionNormal, transitionReduced } from '@/shared/lib/motion';
import { StudentIntroVideo } from '../types';

interface VideoPlayerCardProps {
  playbackUrl: string | null;
  previewError: boolean;
  video: StudentIntroVideo | null;
  videoRef: React.RefObject<HTMLVideoElement>;
  onPlaybackError: () => void;
  onRetryPlayback: () => void;
}

export const VideoPlayerCard: React.FC<VideoPlayerCardProps> = ({
  playbackUrl,
  previewError,
  video,
  videoRef,
  onPlaybackError,
  onRetryPlayback,
}) => {
  const shouldReduce = useReducedMotion();
  const transition = shouldReduce ? transitionReduced : transitionNormal;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {previewError ? (
        <motion.div
          key="player-error"
          initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
          transition={transition}
          className="mx-auto max-w-2xl min-h-[220px] aspect-video bg-surface-canvas rounded-2xl border border-status-rejected/30 flex flex-col items-center justify-center p-6 text-center space-y-3"
        >
          <AlertCircle className="w-8 h-8 text-status-rejected" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-ink">This video won't play right now.</p>
            <p className="text-xs text-ink-muted mt-1 max-w-md">
              Check your connection and try again.
            </p>
          </div>
          <button
            type="button"
            onClick={onRetryPlayback}
            className="btn btn-secondary min-h-[44px] text-xs font-semibold inline-flex items-center gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Try again
          </button>
        </motion.div>
      ) : (
        <motion.div
          key={playbackUrl || 'player-frame'}
          initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={transition}
          className="mx-auto max-w-2xl max-h-[60dvh] bg-surface-inverse rounded-2xl overflow-hidden aspect-[4/3] min-h-[240px] sm:aspect-video sm:min-h-0 border border-edge-strong shadow-inner"
        >
          {playbackUrl ? (
            <video
              ref={videoRef}
              key={playbackUrl}
              src={playbackUrl}
              poster={video?.thumbnailUrl ? resolveMediaUrl(video.thumbnailUrl) : undefined}
              controls
              controlsList="nodownload"
              onContextMenu={(e) => e.preventDefault()}
              playsInline
              preload="none"
              crossOrigin="use-credentials"
              onError={onPlaybackError}
              className="w-full h-full object-contain"
            >
              Your browser cannot play this video.
            </video>
          ) : null}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
