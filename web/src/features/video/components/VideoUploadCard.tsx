import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FileVideo, X, Info, UploadCloud } from 'lucide-react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionNormal, transitionReduced } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/cn';
import { UploadStats, VideoMeta } from '../types';

interface VideoUploadCardProps {
  uploading: boolean;
  uploadProgress: number;
  uploadStats: UploadStats | null;
  videoMeta: VideoMeta | null;
  maxVideoSizeMb: number;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onCancelUpload: () => void;
  onSelectClick: () => void;
  onFileDrop?: (file: File) => void;
}

export const VideoUploadCard: React.FC<VideoUploadCardProps> = ({
  uploading,
  uploadProgress,
  uploadStats,
  videoMeta,
  maxVideoSizeMb,
  onCancelUpload,
  onSelectClick,
  onFileDrop,
}) => {
  const shouldReduce = useReducedMotion();
  const [isDragOver, setIsDragOver] = useState(false);

  return (
    <AnimatePresence mode="wait" initial={false}>
      {uploading ? (
        <motion.div
          key="uploading"
          layout={!shouldReduce}
          initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.97, borderRadius: '16px' }}
          animate={{ opacity: 1, scale: 1, borderRadius: '24px' }}
          exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
          transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
          className="border border-dashed border-brand/40 bg-brand-soft/20 rounded-3xl p-8 sm:p-12 text-center space-y-4"
        >
          <div>
            <h3 className="text-sm font-bold text-ink font-heading">
              {uploadStats?.phase === 'confirming'
                ? 'Almost done. Saving your video'
                : 'Uploading your video'}
            </h3>
            <p className="text-xs text-ink-secondary mt-0.5">
              Keep this tab open until it finishes.
            </p>
          </div>

          <div className="w-80 max-w-full mx-auto space-y-2">
            <div className="flex items-center gap-3">
              <div className="flex-1 bg-brand-soft rounded-full h-2.5 overflow-hidden">
                <motion.div
                  className="bg-brand h-full rounded-full"
                  initial={false}
                  animate={{ width: `${uploadProgress}%` }}
                  transition={shouldReduce ? transitionReduced : transitionNormal}
                />
              </div>
              <span className="font-mono text-xs font-bold text-ink shrink-0 tabular-nums">
                {uploadProgress}%
              </span>
            </div>

            {uploadStats && (
              <div className="flex items-center justify-between text-xs text-ink-secondary px-0.5 font-mono tabular-nums">
                <span>{uploadStats.loadedMb} / {uploadStats.totalMb} MB</span>
                <div className="flex items-center gap-2.5">
                  {uploadStats.speedFormatted && (
                    <span className="font-semibold text-ink">{uploadStats.speedFormatted}</span>
                  )}
                  {uploadStats.etaFormatted && (
                    <span className="text-ink-muted">{uploadStats.etaFormatted}</span>
                  )}
                </div>
              </div>
            )}
          </div>

          {videoMeta && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-surface border border-edge font-mono text-[11px] font-medium text-ink-secondary tabular-nums">
                File: {videoMeta.sizeMb} MB
              </span>
              {videoMeta.durationFormatted && (
                <span className="px-2.5 py-1 rounded-full bg-surface border border-edge font-mono text-[11px] font-medium text-ink-secondary tabular-nums">
                  Duration: {videoMeta.durationFormatted}
                </span>
              )}
              {videoMeta.resolutionFormatted && (
                <span className="px-2.5 py-1 rounded-full bg-surface border border-edge font-mono text-[11px] font-medium text-ink-secondary tabular-nums">
                  Resolution: {videoMeta.resolutionFormatted}
                </span>
              )}
            </div>
          )}

          {videoMeta?.durationNotice && (
            <div className="max-w-md mx-auto p-3 bg-brand-soft/40 border border-brand/30 rounded-xl text-xs text-brand-soft-text text-left flex items-start gap-2">
              <Info className="w-4 h-4 text-brand shrink-0 mt-0.5" aria-hidden="true" />
              <span>{videoMeta.durationNotice}</span>
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={onCancelUpload}
              className="text-xs font-semibold text-ink-muted hover:text-status-rejected transition-colors inline-flex items-center gap-1.5 cursor-pointer min-h-[44px] min-w-[44px] px-3 rounded-full"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" /> Cancel upload
            </button>
          </div>
        </motion.div>
      ) : (
        <motion.div
          key="dropzone"
          layout={!shouldReduce}
          initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
          animate={{
            opacity: 1,
            scale: isDragOver && !shouldReduce ? 1.01 : 1,
            borderRadius: isDragOver ? '28px' : '16px',
          }}
          exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
          transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
          onClick={onSelectClick}
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDragOver) setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragOver(false);
            const file = e.dataTransfer?.files?.[0];
            if (file && onFileDrop) {
              onFileDrop(file);
            }
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectClick();
            }
          }}
          aria-label="Upload introduction video"
          className={cn(
            'border-2 border-dashed p-6 sm:p-12 flex flex-col items-center text-center justify-center min-h-[300px] transition-colors cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
            isDragOver
              ? 'border-brand bg-brand-soft/30'
              : 'border-edge hover:border-edge-strong bg-surface-canvas hover:bg-brand-soft/10',
          )}
        >
          <motion.div
            animate={
              shouldReduce
                ? undefined
                : { scale: isDragOver ? 1.08 : 1, rotate: isDragOver ? -3 : 0 }
            }
            transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
            className="w-16 h-16 rounded-2xl bg-surface border border-edge flex items-center justify-center mb-4 group-hover:border-brand/40 shadow-card"
          >
            {isDragOver ? (
              <UploadCloud className="w-8 h-8 text-brand" aria-hidden="true" />
            ) : (
              <FileVideo className="w-8 h-8 text-brand" aria-hidden="true" />
            )}
          </motion.div>
          <h3 className="font-bold text-base text-ink font-heading">
            {isDragOver ? 'Drop to choose your video' : 'Upload your introduction video'}
          </h3>
          <p className="text-xs text-ink-secondary max-w-sm mt-1.5 mb-2">
            MP4, WebM or MOV, up to {maxVideoSizeMb} MB. Aim for 60 to 90 seconds.
          </p>
          <p className="text-xs text-ink-muted max-w-sm mb-6">
            A 720p video is smaller and uploads faster.
          </p>
          <span className="btn btn-primary min-h-[44px] inline-flex items-center gap-2 pointer-events-none">
            <UploadCloud className="w-4 h-4" aria-hidden="true" />
            <span>Upload video</span>
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
