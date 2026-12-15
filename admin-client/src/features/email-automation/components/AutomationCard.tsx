import React from 'react';
import { Mail, Clock, Users, Play, Pause, Send } from 'lucide-react';
import { EmailAutomationItem } from '../types';
import { BentoCard, MorphActionButton } from '@/shared/motion';

interface AutomationCardProps {
  automation: EmailAutomationItem;
  isToggling: boolean;
  isRunning: boolean;
  onToggle: (id: string) => void;
  onRunNow: (id: string, name: string) => void;
}

export const AutomationCard: React.FC<AutomationCardProps> = ({
  automation: auto,
  isToggling,
  isRunning,
  onToggle,
  onRunNow,
}) => {
  const isActive = auto.status === 'ACTIVE';

  return (
    <BentoCard className="p-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span
              className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                isActive
                  ? 'bg-status-bg-approved text-status-approved border border-edge'
                  : 'bg-surface-sunken text-ink-muted border border-edge'
              }`}
            >
              {auto.status}
            </span>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-status-bg-approved text-status-approved border border-edge">
              Trigger: {auto.trigger}
            </span>
            {auto.targetAll && (
              <span className="text-xs text-ink-muted flex items-center gap-1">
                <Users className="w-3 h-3" /> All Students
              </span>
            )}
          </div>

          <h3 className="text-base font-display font-bold text-ink leading-snug">
            {auto.name}
          </h3>
          {auto.description && (
            <p className="text-xs text-ink-secondary mt-1">
              {auto.description}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
            <span className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-ink-muted" />
              Template: <strong className="text-ink-secondary">{auto.template?.name || 'Default'}</strong>
            </span>
            <span aria-hidden="true">•</span>
            <span className="flex items-center gap-1.5 font-mono tabular-nums">
              <Clock className="w-3.5 h-3.5 text-ink-muted" />
              Last run: {auto.lastRunAt ? new Date(auto.lastRunAt).toLocaleString() : 'Never'}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-edge shrink-0">
          <MorphActionButton
            status={isToggling ? 'loading' : 'idle'}
            idleLabel={isActive ? 'Pause' : 'Activate'}
            loadingLabel={isActive ? 'Pausing' : 'Activating'}
            variant="secondary"
            icon={isActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            onClick={() => onToggle(auto.id)}
            className={
              isActive
                ? 'text-status-pending bg-status-bg-pending'
                : 'text-status-approved bg-status-bg-approved'
            }
          />

          <MorphActionButton
            status={isRunning ? 'loading' : 'idle'}
            idleLabel="Run Now"
            loadingLabel="Dispatching..."
            variant="secondary"
            icon={<Send className="w-3.5 h-3.5" />}
            onClick={() => onRunNow(auto.id, auto.name)}
          />
        </div>
      </div>
    </BentoCard>
  );
};
