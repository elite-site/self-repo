import React from 'react';
import { Send, Users } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';
import { MorphActionButton } from '@/shared/motion';
import { Event } from '../types';
import { Team } from '@/features/teams/types';
import type { RegistrationTeamMode } from '../hooks/useEventDetail';

interface RegistrationModalProps {
  isOpen: boolean;
  event: Event;
  answers: Record<string, string>;
  eligibleTeams?: Team[];
  teamMode?: RegistrationTeamMode;
  selectedTeamId?: string;
  newTeamName?: string;
  submitting: boolean;
  regError: string | null;
  onAnswerChange: (fieldId: string, value: string) => void;
  onTeamModeChange?: (mode: RegistrationTeamMode) => void;
  onSelectedTeamChange?: (teamId: string) => void;
  onNewTeamNameChange?: (name: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const RegistrationModal: React.FC<RegistrationModalProps> = ({
  isOpen,
  event,
  answers,
  eligibleTeams = [],
  teamMode = 'solo',
  selectedTeamId = '',
  newTeamName = '',
  submitting,
  regError,
  onAnswerChange,
  onTeamModeChange,
  onSelectedTeamChange,
  onNewTeamNameChange,
  onClose,
  onSubmit,
}) => {
  const isTeamEvent = Boolean(event.teamEnabled || (event.maxTeamSize && event.maxTeamSize > 1) || (event.teamMax && event.teamMax > 1));

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={`Register for ${event.title}`}
      description="Complete the required details to secure your spot"
      size="md"
      disableClose={submitting}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {regError && (
          <div className="p-3 bg-status-bg-rejected border border-edge-strong rounded-xl text-body-sm text-status-rejected" role="alert">
            {regError}
          </div>
        )}

          {isTeamEvent && onTeamModeChange && (
            <div className="p-3.5 rounded-xl border border-edge bg-surface-sunken space-y-3">
              <div className="flex items-center gap-2 text-label-sm font-bold text-ink">
                <Users className="w-4 h-4 text-brand" aria-hidden="true" />
                <span>Team participation (optional)</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['solo', 'existing', 'new'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={mode === 'existing' && eligibleTeams.length === 0}
                    onClick={() => {
                      onTeamModeChange(mode);
                      if (mode === 'existing' && !selectedTeamId && eligibleTeams.length > 0 && onSelectedTeamChange) {
                        onSelectedTeamChange(eligibleTeams[0].id);
                      }
                    }}
                    className={`min-h-[44px] px-2 rounded-lg text-label-xs font-semibold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      teamMode === mode
                        ? 'bg-brand text-on-primary border-brand'
                        : 'bg-surface text-ink-secondary border-edge hover:border-brand'
                    }`}
                  >
                    {mode === 'solo' ? 'Solo' : mode === 'existing' ? 'Existing Team' : 'New Team'}
                  </button>
                ))}
              </div>

              {teamMode === 'existing' && eligibleTeams.length > 0 && onSelectedTeamChange && (
                <div>
                  <label htmlFor="reg-existing-team" className="label">Select squad</label>
                  <select
                    id="reg-existing-team"
                    value={selectedTeamId}
                    onChange={(e) => onSelectedTeamChange(e.target.value)}
                    required
                    className="select min-h-[44px]"
                  >
                    {eligibleTeams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.members?.length ?? 0} members{t.eventId ? '' : ' · Standalone'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {teamMode === 'new' && onNewTeamNameChange && (
                <div>
                  <label htmlFor="reg-new-team-name" className="label">New team name *</label>
                  <input
                    id="reg-new-team-name"
                    type="text"
                    required
                    value={newTeamName}
                    onChange={(e) => onNewTeamNameChange(e.target.value)}
                    placeholder="e.g. Binary Beasts"
                    className="input min-h-[44px]"
                  />
                </div>
              )}
            </div>
          )}

          {event.registrationFields && event.registrationFields.length > 0 ? (
            event.registrationFields.map((field) => {
              const fType = field.fieldType || field.type || 'text';
              const isReq = Boolean(field.isRequired ?? field.required);
              return (
                <div key={field.id}>
                  <label htmlFor={`reg-field-${field.id}`} className="label">
                    {field.label} {isReq && '*'}
                  </label>
                  {fType === 'select' && field.options ? (
                    <select
                      id={`reg-field-${field.id}`}
                      value={answers[field.id] || ''}
                      onChange={(e) => onAnswerChange(field.id, e.target.value)}
                      required={isReq}
                      className="select min-h-[44px]"
                    >
                      <option value="">Select an option</option>
                      {field.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : fType === 'textarea' ? (
                    <textarea
                      id={`reg-field-${field.id}`}
                      value={answers[field.id] || ''}
                      onChange={(e) => onAnswerChange(field.id, e.target.value)}
                      required={isReq}
                      rows={3}
                      className="textarea"
                    />
                  ) : (
                    <input
                      id={`reg-field-${field.id}`}
                      type={fType === 'number' ? 'number' : fType === 'phone' ? 'tel' : 'text'}
                      value={answers[field.id] || ''}
                      onChange={(e) => onAnswerChange(field.id, e.target.value)}
                      required={isReq}
                      className="input min-h-[44px]"
                    />
                  )}
                </div>
              );
            })
          ) : (
            <p className="text-body-sm text-ink-secondary">
              No additional registration fields required. Confirm to register with your student profile credentials.
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-edge">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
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
    </Modal>
  );
};
