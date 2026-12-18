import React, { useRef } from 'react';
import { Check } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';
import { Team } from '@/features/teams/types';

interface EventTeamModalProps {
  isOpen: boolean;
  eventTitle: string;
  eligibleTeams?: Team[];
  mode?: 'existing' | 'new';
  selectedTeamId?: string;
  currentTeamId?: string | null;
  teamName: string;
  creatingTeam: boolean;
  teamError: string | null;
  teamSuccess: string | null;
  onModeChange?: (mode: 'existing' | 'new') => void;
  onSelectedTeamChange?: (id: string) => void;
  onTeamNameChange: (name: string) => void;
  onDetachTeam?: () => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const EventTeamModal: React.FC<EventTeamModalProps> = ({
  isOpen,
  eventTitle,
  eligibleTeams = [],
  mode = 'new',
  selectedTeamId = '',
  currentTeamId,
  teamName,
  creatingTeam,
  teamError,
  teamSuccess,
  onModeChange,
  onSelectedTeamChange,
  onTeamNameChange,
  onDetachTeam,
  onClose,
  onSubmit,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const clampedTitle =
    eventTitle.length > 48 ? `${eventTitle.slice(0, 45).trimEnd()}…` : eventTitle;

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={`Team for ${clampedTitle}`}
      size="sm"
      disableClose={creatingTeam}
      initialFocusRef={mode === 'new' ? inputRef : undefined}
    >
      {teamSuccess ? (
        <div className="py-6 text-center space-y-2" role="status" aria-live="polite">
          <Check className="w-10 h-10 text-status-approved mx-auto" aria-hidden="true" />
          <h4 className="text-body-sm font-bold text-ink font-heading">Team updated</h4>
          <p className="text-body-sm text-ink-secondary">{teamSuccess}</p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {teamError && (
            <div className="p-3 bg-status-bg-rejected border border-edge-strong rounded-lg text-body-sm text-status-rejected" role="alert">
              {teamError}
            </div>
          )}

          {onModeChange && eligibleTeams.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onModeChange('existing')}
                className={`min-h-[44px] rounded-lg text-label-xs font-semibold border cursor-pointer ${
                  mode === 'existing'
                    ? 'bg-brand text-on-primary border-brand'
                    : 'bg-surface-sunken text-ink-secondary border-edge'
                }`}
              >
                Use Existing Team
              </button>
              <button
                type="button"
                onClick={() => onModeChange('new')}
                className={`min-h-[44px] rounded-lg text-label-xs font-semibold border cursor-pointer ${
                  mode === 'new'
                    ? 'bg-brand text-on-primary border-brand'
                    : 'bg-surface-sunken text-ink-secondary border-edge'
                }`}
              >
                Create New Team
              </button>
            </div>
          )}

          {mode === 'existing' && eligibleTeams.length > 0 && onSelectedTeamChange ? (
            <div>
              <label htmlFor="attach-team-select" className="label">Choose a team *</label>
              <select
                id="attach-team-select"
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
          ) : (
            <div>
              <label htmlFor="team-name-input" className="label">Team name *</label>
              <input
                ref={inputRef}
                id="team-name-input"
                type="text"
                required
                value={teamName}
                onChange={(e) => onTeamNameChange(e.target.value)}
                placeholder="e.g. Binary Beasts"
                className="input min-h-[44px]"
              />
            </div>
          )}

          <div className="pt-2 flex items-center justify-between gap-2 border-t border-edge">
            {currentTeamId && onDetachTeam ? (
              <button
                type="button"
                onClick={onDetachTeam}
                disabled={creatingTeam}
                className="btn btn-ghost min-h-[44px] text-status-rejected text-xs"
              >
                Switch to Solo
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={creatingTeam}
                className="btn btn-ghost min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingTeam || (mode === 'new' ? !teamName.trim() : !selectedTeamId)}
                className="btn btn-primary min-h-[44px]"
              >
                {creatingTeam ? 'Saving…' : mode === 'existing' ? 'Link team' : 'Create & link'}
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
};
