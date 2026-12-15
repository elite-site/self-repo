import React from 'react';
import { ThumbsUp, ThumbsDown, MessageSquareQuote } from 'lucide-react';
import { BentoCard } from '@/shared/motion';
import { StudentSubmission } from '../types';

interface VideoReviewFeedbackProps {
  submission: StudentSubmission | null;
}

export const VideoReviewFeedback: React.FC<VideoReviewFeedbackProps> = ({ submission }) => {
  if (!submission || (!submission.reviewText && !submission.adminNotes && !submission.reviewPros?.length && !submission.reviewCons?.length)) {
    return null;
  }

  return (
    <BentoCard className="space-y-4">
      <h2 className="text-sm font-bold text-ink font-heading flex items-center gap-2">
        <MessageSquareQuote className="w-4 h-4 text-brand" aria-hidden="true" />
        <span>Faculty Review Feedback</span>
      </h2>

      {submission.reviewText && (
        <div className="p-3.5 bg-surface-canvas rounded-xl border border-edge text-xs text-ink-secondary italic leading-relaxed">
          "{submission.reviewText}"
        </div>
      )}

      {submission.adminNotes && (
        <div className="p-3.5 bg-status-bg-changes rounded-xl border border-edge text-xs text-ink">
          <span className="font-bold block mb-1">Reviewer Note:</span>
          {submission.adminNotes}
        </div>
      )}

      {submission.reviewPros && submission.reviewPros.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-xs font-bold text-ink flex items-center gap-1.5">
            <ThumbsUp className="w-3.5 h-3.5 text-status-approved" aria-hidden="true" /> Strengths
          </span>
          <ul className="space-y-1">
            {submission.reviewPros.map((pro, i) => (
              <li key={i} className="text-xs text-ink-secondary pl-2.5 border-l-2 border-status-approved">
                {pro}
              </li>
            ))}
          </ul>
        </div>
      )}

      {submission.reviewCons && submission.reviewCons.length > 0 && (
        <div className="space-y-1.5 pt-2">
          <span className="text-xs font-bold text-ink flex items-center gap-1.5">
            <ThumbsDown className="w-3.5 h-3.5 text-status-pending" aria-hidden="true" /> Suggestions
          </span>
          <ul className="space-y-1">
            {submission.reviewCons.map((con, i) => (
              <li key={i} className="text-xs text-ink-secondary pl-2.5 border-l-2 border-status-pending">
                {con}
              </li>
            ))}
          </ul>
        </div>
      )}
    </BentoCard>
  );
};
