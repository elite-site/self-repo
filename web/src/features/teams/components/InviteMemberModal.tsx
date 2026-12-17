import React, { useRef } from 'react';
import { Check } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';

interface InviteMemberModalProps {
  isOpen: boolean;
  inviteRollNo: string;
  inviting: boolean;
  inviteError: string | null;
  inviteSuccess: boolean;
  onRollNoChange: (rollNo: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const InviteMemberModal: React.FC<InviteMemberModalProps> = ({
  isOpen,
  inviteRollNo,
  inviting,
  inviteError,
  inviteSuccess,
  onRollNoChange,
  onClose,
  onSubmit,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Invite Team Member"
      size="sm"
      disableClose={inviting}
      initialFocusRef={inputRef}
    >
      {inviteSuccess ? (
        <div className="py-6 text-center space-y-2" role="status" aria-live="polite">
          <Check className="w-10 h-10 text-status-approved mx-auto" aria-hidden="true" />
          <h4 className="text-body-sm font-bold text-ink font-heading">Invitation sent</h4>
          <p className="text-body-sm text-ink-secondary">The student will receive an invitation in their portal inbox.</p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {inviteError && (
            <div className="p-3 bg-status-bg-rejected border border-edge-strong rounded-lg text-body-sm text-status-rejected" role="alert">
              {inviteError}
            </div>
          )}

          <div>
            <label htmlFor="invite-roll-no" className="label">
              Student Roll Number *
            </label>
            <input
              ref={inputRef}
              id="invite-roll-no"
              type="text"
              required
              value={inviteRollNo}
              onChange={(e) => onRollNoChange(e.target.value.toUpperCase())}
              placeholder="e.g. 21K61A1201"
              className="input font-mono uppercase min-h-[44px]"
            />
            <p className="hint">Enter the student's exact college roll number.</p>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-edge">
            <button
              type="button"
              onClick={onClose}
              disabled={inviting}
              className="btn btn-ghost min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={inviting || !inviteRollNo.trim()}
              className="btn btn-primary min-h-[44px]"
            >
              {inviting ? 'Sending…' : 'Send invitation'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
