import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { UploadCloud, Loader2, FileUp } from 'lucide-react';
import { BentoCard } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionFast, transitionReduced } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/cn';

interface ResumeUploadCardProps {
  uploading: boolean;
  fileInputRef: React.RefObject<HTMLInputElement>;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  hasResume?: boolean;
}

export const ResumeUploadCard: React.FC<ResumeUploadCardProps> = ({
  uploading,
  fileInputRef,
  onFileSelect,
  hasResume,
}) => {
  const shouldReduce = useReducedMotion();
  const [isDragOver, setIsDragOver] = useState(false);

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
        accept="application/pdf"
        className="hidden"
        id="resume-file-input"
      />

      <motion.label
        htmlFor="resume-file-input"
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
          e.preventDefault();
          if (!isDragOver) setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={() => setIsDragOver(false)}
        className={cn(
          'border-2 border-dashed p-8 flex flex-col items-center justify-center cursor-pointer transition-colors text-center group min-h-[200px]',
          'focus-within:ring-2 focus-within:ring-brand-ring',
          isDragOver
            ? 'border-brand bg-brand-soft/30'
            : uploading
              ? 'border-brand/50 bg-brand-soft/15'
              : 'border-edge hover:border-brand bg-surface-sunken',
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {uploading ? (
            <motion.div
              key="uploading"
              initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
              transition={shouldReduce ? transitionReduced : transitionFast}
              className="flex flex-col items-center"
            >
              <Loader2 className="w-10 h-10 text-brand animate-spin mb-3" aria-hidden="true" />
              <span className="font-bold text-body-sm text-ink">Uploading resume…</span>
              <span className="text-label-xs text-ink-muted mt-1">Validating PDF format</span>
            </motion.div>
          ) : (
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
          )}
        </AnimatePresence>
      </motion.label>
    </BentoCard>
  );
};
