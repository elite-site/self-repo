import React from 'react';
import { Eye, EyeOff, Upload, Trash2 } from 'lucide-react';
import { UnifiedModerationItem } from '../../types';
import { MorphAccordion, MorphActionButton } from '@/shared/motion';

interface ModerationPostActionsProps {
  selectedItem: UnifiedModerationItem;
  onToggleVisibility: () => void;
  visibilityBusy: boolean;
  onRequestChanges: () => void;
  actionBusy: boolean;
  onDeleteItem: () => void;
  deleteBusy: boolean;
}

export const ModerationPostActions: React.FC<ModerationPostActionsProps> = ({
  selectedItem,
  onToggleVisibility,
  visibilityBusy,
  onRequestChanges,
  actionBusy,
  onDeleteItem,
  deleteBusy,
}) => {
  const feedbackNote = selectedItem.changeRequestNote || selectedItem.reviewNote;

  return (
    <div className="space-y-3 pt-2 border-t border-edge">
      {/* Expandable Previous Feedback & Notes */}
      {feedbackNote && (
        <MorphAccordion title="Previous feedback history" defaultOpen>
          <p className="text-xs text-ink-secondary leading-relaxed">{feedbackNote}</p>
        </MorphAccordion>
      )}

      {/* Expandable Publication & File Management */}
      <MorphAccordion title="Publication & file controls" subtitle="Visibility, replacement requests & deletion">
        <div className="space-y-2.5">
          <MorphActionButton
            status={visibilityBusy ? 'loading' : 'idle'}
            onClick={onToggleVisibility}
            disabled={visibilityBusy || selectedItem.status !== 'APPROVED'}
            title={
              selectedItem.status !== 'APPROVED'
                ? 'Only approved items can be published'
                : undefined
            }
            variant="secondary"
            idleLabel={selectedItem.isPublic ? 'Hide from public profile' : 'Show on public profile'}
            loadingLabel="Updating…"
            icon={
              selectedItem.isPublic ? (
                <EyeOff className="w-4 h-4 text-ink-muted" />
              ) : (
                <Eye className="w-4 h-4 text-brand" />
              )
            }
            className="w-full text-sm"
          />

          <MorphActionButton
            status={actionBusy ? 'loading' : 'idle'}
            onClick={onRequestChanges}
            disabled={actionBusy}
            variant="secondary"
            idleLabel="Request new upload"
            loadingLabel="Preparing…"
            icon={<Upload className="w-4 h-4 text-status-changes" />}
            className="w-full text-sm"
          />

          <MorphActionButton
            status={deleteBusy ? 'loading' : 'idle'}
            onClick={onDeleteItem}
            disabled={deleteBusy}
            variant="danger"
            idleLabel="Delete file"
            loadingLabel="Deleting…"
            icon={<Trash2 className="w-4 h-4" />}
            className="w-full text-sm"
          />
        </div>
      </MorphAccordion>

      {/* Expandable Keyboard Shortcuts Hint */}
      <MorphAccordion title="Keyboard hotkeys" subtitle="A · R · C · ←/→ · Esc">
        <div className="flex flex-wrap gap-2 text-xs text-ink-muted">
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-surface-sunken border border-edge font-mono font-semibold">A</kbd> Approve
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-surface-sunken border border-edge font-mono font-semibold">R</kbd> Reject
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-surface-sunken border border-edge font-mono font-semibold">C</kbd> Changes
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-surface-sunken border border-edge font-mono font-semibold">←/→</kbd> Navigate
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-surface-sunken border border-edge font-mono font-semibold">Esc</kbd> Close
          </span>
        </div>
      </MorphAccordion>
    </div>
  );
};
