import React from 'react';
import { createPortal } from 'react-dom';
import { X, Send } from 'lucide-react';
import { MorphActionButton } from '@/shared/motion';
import { Event } from '../types';

interface RegistrationModalProps {
  isOpen: boolean;
  event: Event;
  answers: Record<string, string>;
  submitting: boolean;
  regError: string | null;
  onAnswerChange: (fieldId: string, value: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const RegistrationModal: React.FC<RegistrationModalProps> = ({
  isOpen,
  event,
  answers,
  submitting,
  regError,
  onAnswerChange,
  onClose,
  onSubmit,
}) => {
  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-modal flex items-end sm:items-center justify-center p-0 sm:p-4 bg-scrim backdrop-blur-xs animate-fade-in overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="registration-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div
        className="surface bg-surface text-ink max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-modal border border-edge text-left rounded-t-[28px] sm:rounded-2xl sm:my-auto animate-scale-in pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-edge sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between pb-3 border-b border-edge">
          <div>
            <h3 id="registration-modal-title" className="text-body-md font-bold text-ink font-heading">
              Register for {event.title}
            </h3>
            <p className="text-label-sm text-ink-secondary">Complete the required details to secure your spot</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-ink-muted hover:text-ink rounded-lg cursor-pointer transition-colors"
            aria-label="Close registration modal"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 pt-4">
          {regError && (
            <div className="p-3 bg-status-bg-rejected border border-edge-strong rounded-xl text-body-sm text-status-rejected" role="alert">
              {regError}
            </div>
          )}

          {event.registrationFields && event.registrationFields.length > 0 ? (
            event.registrationFields.map((field) => (
              <div key={field.id}>
                <label htmlFor={`reg-field-${field.id}`} className="label">
                  {field.label} {field.required && '*'}
                </label>
                {field.type === 'select' && field.options ? (
                  <select
                    id={`reg-field-${field.id}`}
                    value={answers[field.id] || ''}
                    onChange={(e) => onAnswerChange(field.id, e.target.value)}
                    required={field.required}
                    className="select min-h-[44px]"
                  >
                    <option value="">Select an option</option>
                    {field.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={`reg-field-${field.id}`}
                    type={field.type || 'text'}
                    value={answers[field.id] || ''}
                    onChange={(e) => onAnswerChange(field.id, e.target.value)}
                    required={field.required}
                    className="input min-h-[44px]"
                  />
                )}
              </div>
            ))
          ) : (
            <p className="text-body-sm text-ink-secondary">
              No additional registration fields required. Confirm to register with your student profile credentials.
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-edge">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost min-h-[44px]"
            >
              Cancel
            </button>
            <MorphActionButton
              type="submit"
              status={submitting ? 'loading' : 'idle'}
              disabled={submitting}
              label="Confirm registration"
              loadingLabel="Registering"
              icon={<Send className="w-4 h-4" aria-hidden="true" />}
            />
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
