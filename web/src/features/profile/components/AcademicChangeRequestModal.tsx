import React, { useRef } from 'react';
import { CheckCircle2, AlertCircle, Send, Loader2 } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';

interface AcademicChangeRequestModalProps {
  isOpen: boolean;
  fieldName: string;
  requestedValue: string;
  reason: string;
  submitting: boolean;
  success: boolean;
  error: string | null;
  onFieldNameChange: (val: string) => void;
  onRequestedValueChange: (val: string) => void;
  onReasonChange: (val: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const AcademicChangeRequestModal: React.FC<AcademicChangeRequestModalProps> = ({
  isOpen,
  fieldName,
  requestedValue,
  reason,
  submitting,
  success,
  error,
  onFieldNameChange,
  onRequestedValueChange,
  onReasonChange,
  onClose,
  onSubmit,
}) => {
  const selectRef = useRef<HTMLSelectElement>(null);

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Request Record Correction"
      size="sm"
      disableClose={submitting}
      initialFocusRef={selectRef}
    >
      {success ? (
        <div className="py-6 text-center space-y-2" role="status" aria-live="polite">
          <CheckCircle2 className="w-10 h-10 text-status-approved mx-auto" aria-hidden="true" />
          <h4 className="text-body-sm font-bold text-ink font-heading">Request Submitted</h4>
          <p className="text-body-sm text-ink-secondary">
            Department faculty will review and update your official academic record.
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-status-bg-rejected border border-edge-strong rounded-lg text-body-sm text-status-rejected flex items-center gap-2" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="field-select" className="label">Field to Correct</label>
            <select
              ref={selectRef}
              id="field-select"
              value={fieldName}
              onChange={(e) => onFieldNameChange(e.target.value)}
              className="select min-h-[44px]"
            >
              <option value="name">Full Legal Name</option>
              <option value="rollNo">College Roll Number</option>
              <option value="section">Section</option>
              <option value="year">Academic Year</option>
              <option value="email">Institutional Email</option>
            </select>
          </div>

          <div>
            <label htmlFor="req-val" className="label">Requested Value *</label>
            <input
              id="req-val"
              type="text"
              required
              value={requestedValue}
              onChange={(e) => onRequestedValueChange(e.target.value)}
              placeholder="Enter correct official value"
              className="input min-h-[44px]"
            />
          </div>

          <div>
            <label htmlFor="req-reason" className="label">Justification / Reason *</label>
            <textarea
              id="req-reason"
              required
              rows={3}
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder="Explain the discrepancy (e.g. clerical typo in grade sheet)"
              className="textarea"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-edge">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn btn-ghost min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !requestedValue.trim() || !reason.trim()}
              className="btn btn-primary min-h-[44px] inline-flex items-center gap-1.5"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{submitting ? 'Submitting…' : 'Submit Request'}</span>
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
