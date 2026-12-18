import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FileText, CheckCircle2, Clock, Trash2, Download, Loader2 } from 'lucide-react';
import { ResumeData } from '../types';
import { resolveMediaUrl } from '@/shared/api';
import { formatSubmittedAt } from '@/shared/utils/formatDate';
import { safeUrl } from '@/shared/utils/safeUrl';
import { BentoCard } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionReduced } from '@/shared/lib/motion';

interface ResumeStatusCardProps {
  resume: ResumeData;
  deleting: boolean;
  disabled?: boolean;
  onDelete: () => void;
}

export const ResumeStatusCard: React.FC<ResumeStatusCardProps> = ({
  resume,
  deleting,
  disabled = false,
  onDelete,
}) => {
  const shouldReduce = useReducedMotion();
  const isApproved = resume.status === 'APPROVED';
  const url = resume.fileUrl ? safeUrl(resolveMediaUrl(resume.fileUrl), { allowRelative: true }) : undefined;
  const statusKey = isApproved ? 'approved' : 'pending';

  return (
    <BentoCard className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-edge">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-3 bg-brand-soft text-brand rounded-xl shrink-0">
            <FileText className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="font-heading text-body-md font-bold text-ink truncate">
              {resume.filename || 'Curriculum Vitae'}
            </h3>
            <p className="font-mono text-label-xs tabular-nums text-ink-muted">
              Uploaded on {formatSubmittedAt(resume.submittedAt || resume.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={statusKey}
              initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: -3 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 3 }}
              transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
              className={`badge ${isApproved ? 'badge-approved' : 'badge-pending'} inline-flex items-center gap-1`}
            >
              {isApproved ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Verified
                </>
              ) : (
                <>
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" /> In Review
                </>
              )}
            </motion.span>
          </AnimatePresence>

          {url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary inline-flex items-center gap-1.5 text-xs min-h-[44px]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" /> Download
            </a>
          )}

          <button
            type="button"
            onClick={onDelete}
            disabled={deleting || disabled}
            className="btn btn-ghost text-status-rejected hover:bg-status-bg-rejected inline-flex items-center gap-1.5 text-xs min-h-[44px]"
          >
            {deleting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Delete</span>
          </button>
        </div>
      </div>

      {resume.reviewNotes && (
        <div className="bg-surface-sunken p-4 rounded-xl border border-edge text-body-sm text-ink-secondary">
          <span className="font-bold text-ink block mb-1">Feedback from reviewers:</span>
          {resume.reviewNotes}
        </div>
      )}
    </BentoCard>
  );
};
