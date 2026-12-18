import React, { useRef } from 'react';
import { Modal } from '@/shared/ui/Modal';
import type { Event } from '@/features/events/types';

interface CreateTeamModalProps {
  isOpen: boolean;
  events: Event[];
  selectedEventId: string;
  teamName: string;
  teamDescription: string;
  creating: boolean;
  createError: string | null;
  onEventChange: (id: string) => void;
  onTeamNameChange: (name: string) => void;
  onTeamDescriptionChange: (desc: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const CreateTeamModal: React.FC<CreateTeamModalProps> = ({
  isOpen,
  events,
  selectedEventId,
  teamName,
  teamDescription,
  creating,
  createError,
  onEventChange,
  onTeamNameChange,
  onTeamDescriptionChange,
  onClose,
  onSubmit,
}) => {
  const nameInputRef = useRef<HTMLInputElement>(null);

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Create team"
      size="sm"
      disableClose={creating}
      initialFocusRef={nameInputRef}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {createError && (
          <div className="p-3 bg-status-bg-rejected border border-edge-strong rounded-lg text-body-sm text-status-rejected" role="alert">
            {createError}
          </div>
        )}

        <div>
          <label htmlFor="create-team-name" className="label">Team name *</label>
          <input
            ref={nameInputRef}
            id="create-team-name"
            type="text"
            required
            maxLength={100}
            value={teamName}
            onChange={(e) => onTeamNameChange(e.target.value)}
            placeholder="e.g. AlgoRhythms / CyberKnights"
            className="input min-h-[44px]"
          />
        </div>

        <div>
          <label htmlFor="create-team-description" className="label">Description (optional)</label>
          <textarea
            id="create-team-description"
            rows={2}
            maxLength={500}
            value={teamDescription}
            onChange={(e) => onTeamDescriptionChange(e.target.value)}
            placeholder="What is this squad building or collaborating on?"
            className="textarea resize-none"
          />
        </div>

        <div>
          <label htmlFor="create-team-event" className="label">Link to event (optional)</label>
          <select
            id="create-team-event"
            value={selectedEventId}
            onChange={(e) => onEventChange(e.target.value)}
            className="select min-h-[44px]"
          >
            <option value="">Standalone / Project Team (No Event — 2 to 6 members)</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title || ev.name} ({ev.year || 2026})
              </option>
            ))}
          </select>
          <p className="hint">
            Standalone teams work without any event registration and can be linked to projects or used later when registering for events.
          </p>
        </div>

        <div className="pt-2 flex items-center justify-end gap-3 border-t border-edge">
          <button
            type="button"
            onClick={onClose}
            disabled={creating}
            className="btn btn-ghost min-h-[44px]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={creating || !teamName.trim()}
            className="btn btn-primary min-h-[44px]"
          >
            {creating ? 'Creating…' : 'Create team'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
