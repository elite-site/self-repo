import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { UploadCloud, Loader2, FileUp, X } from 'lucide-react';
import { BentoCard } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionFast, transitionReduced } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/cn';

interface ResumeUploadCardProps {
  uploading: boolean;
  uploadProgress?: number;
  disabled?: boolean;
  fileInputRef: React.RefObject<HTMLInputElement>;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onFileDrop?: (file: File) => void;
  onCancelUpload?: () => void;
  hasResume?: boolean;
}

export const ResumeUploadCard: React.FC<ResumeUploadCardProps> = ({
  uploading,
  uploadProgress = 0,
  disabled = false,
  fileInputRef,
  onFileSelect,
  onFileDrop,
  onCancelUpload,
  hasResume,
}) => {
  const shouldReduce = useReducedMotion();
  const [isDragOver, setIsDragOver] = useState(false);
  const isInert = uploading || disabled;
  const pct = Math.max(0, Math.min(100, Math.round(uploadProgress)));

  return (
    <BentoCard className="space-y-4">
      <h2 className="font-heading text-body-md font-bold text-ink">
        {hasResume ? 'Replace Resume' : 'Upload Resume'}
      </h2>
      <p className="text-body-sm text-ink-secondary">
        Upload your latest professional resume in PDF format (maximum 10 MB).
      </p>

      <input
        type="file"
        ref={fileInputRef}
        onChange={onFileSelect}
        accept="application/pdf,.pdf"
        disabled={isInert}
        className="hidden"
        id="resume-file-input"
      />

      <AnimatePresence mode="wait" initial={false}>
        {uploading ? (
          <motion.div
            key="uploading"
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            transition={shouldReduce ? transitionReduced : transitionFast}
            className="border-2 border-dashed border-brand/50 bg-brand-soft/15 rounded-2xl p-8 flex flex-col items-center justify-center text-center min-h-[200px]"
          >
            <div className="flex w-full max-w-xs flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 text-brand animate-spin" aria-hidden="true" />
              <div>
                <span className="font-bold text-body-sm text-ink block">
                  Uploading resume… {pct}%
                </span>
                <span className="text-label-xs text-ink-muted">Validating PDF format</span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Resume upload progress"
                className="h-2 w-full overflow-hidden rounded-full bg-surface-inset"
              >
                <div
                  className="h-full w-full origin-left rounded-full bg-brand transition-transform duration-150 ease-out"
                  style={{ transform: `scaleX(${pct / 100})` }}
                />
              </div>
              {onCancelUpload && (
                <button
                  type="button"
                  onClick={onCancelUpload}
                  className="btn btn-ghost min-h-[44px] text-xs text-ink-secondary hover:text-status-rejected inline-flex items-center gap-1.5"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cancel upload</span>
                </button>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.label
            key="dropzone"
            htmlFor={isInert ? undefined : 'resume-file-input'}
            role="button"
            tabIndex={isInert ? -1 : 0}
            onKeyDown={(e) => {
              if (isInert) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            layout={!shouldReduce}
            animate={
              shouldReduce
                ? undefined
                : {
                    scale: isDragOver ? 1.01 : 1,
                    borderRadius: isDragOver ? '24px' : '16px',
                  }
            }
            transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
            onDragOver={(e) => {
              if (isInert) return;
              e.preventDefault();
              e.stopPropagation();
              if (!isDragOver) setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDragOver(false);
              if (isInert) return;
              const file = e.dataTransfer?.files?.[0];
              if (file && onFileDrop) {
                onFileDrop(file);
              }
            }}
            aria-disabled={isInert ? true : undefined}
            className={cn(
              'border-2 border-dashed p-8 flex flex-col items-center justify-center transition-colors text-center group min-h-[200px]',
              'focus-within:ring-2 focus-within:ring-brand-ring',
              isInert ? 'cursor-not-allowed opacity-75' : 'cursor-pointer',
              isDragOver
                ? 'border-brand bg-brand-soft/30'
                : 'border-edge hover:border-brand bg-surface-sunken',
            )}
          >
            <motion.div
              key={isDragOver ? 'dragover' : 'idle'}
              initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={shouldReduce ? transitionReduced : transitionFast}
              className="flex flex-col items-center"
            >
              {isDragOver ? (
                <FileUp className="w-10 h-10 text-brand mb-3" aria-hidden="true" />
              ) : (
                <UploadCloud className="w-10 h-10 text-ink-muted group-hover:text-brand transition-colors mb-3" aria-hidden="true" />
              )}
              <span className="font-bold text-body-sm text-ink group-hover:text-brand transition-colors">
                {isDragOver ? 'Drop your PDF resume here' : 'Choose a PDF file or drag and drop'}
              </span>
              <span className="text-label-xs text-ink-muted mt-1">PDF up to 10 MB</span>
            </motion.div>
          </motion.label>
        )}
      </AnimatePresence>
    </BentoCard>
  );
};
