import React from 'react';
import { Layers, Users, RefreshCw, Download, AlertCircle } from 'lucide-react';
import { RegistrationStats } from '../types';
import { KineticHeading, MorphActionButton, MorphFilterBar } from '@/shared/motion';

export interface RegistrationHeaderProps {
  activeView: 'table' | 'teams';
  stats: RegistrationStats;
  loading: boolean;
  teamsLoading: boolean;
  actionError: string | null;
  teamsError: string | null;
  setActiveView: (view: 'table' | 'teams') => void;
  setPage: (page: number) => void;
  onRefresh: () => void;
  onExport: () => void;
  onDismissError: () => void;
}

export const RegistrationHeader: React.FC<RegistrationHeaderProps> = ({
  activeView,
  stats,
  loading,
  teamsLoading,
  actionError,
  teamsError,
  setActiveView,
  setPage,
  onRefresh,
  onExport,
  onDismissError,
}) => {
  return (
    <>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface p-6 rounded-2xl border border-edge shadow-xs">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-status-bg-rejected text-status-rejected flex items-center justify-center shrink-0 border border-edge mt-0.5">
            <Layers className="w-6 h-6" />
          </div>
          <KineticHeading
            kicker="EVENT SIGNUPS"
            as="h1"
            subtitle="Operational participant management, custom questionnaire review, and team administration."
          >
            Event Registrations
          </KineticHeading>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <MorphFilterBar
            ariaLabel="Registration view mode"
            value={activeView}
            onChange={(view) => {
              setActiveView(view);
              setPage(1);
            }}
            options={[
              {
                id: 'table',
                label: 'Registrations',
                count: stats.total,
                icon: <Layers className="w-3.5 h-3.5" />,
              },
              {
                id: 'teams',
                label: 'Team View',
                count: stats.totalTeams ?? 0,
                icon: <Users className="w-3.5 h-3.5" />,
              },
            ]}
          />

          <button
            type="button"
            onClick={onRefresh}
            title="Refresh list"
            aria-label="Refresh list"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 border border-edge rounded-xl hover:bg-surface-sunken text-ink-secondary transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading || teamsLoading ? 'animate-spin' : ''}`} />
          </button>

          <MorphActionButton
            status="idle"
            idleLabel="Export Excel"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={onExport}
            className="bg-surface-inverse text-ink-inverse hover:opacity-90"
          />
        </div>
      </div>

      {(actionError || teamsError) && (
        <div className="flex items-center justify-between gap-3 p-3.5 bg-status-bg-rejected border border-edge-strong rounded-xl text-status-rejected text-xs" role="alert">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError || teamsError}</span>
          </div>
          <button type="button" onClick={onDismissError} className="min-h-[44px] px-2 font-bold underline cursor-pointer shrink-0">
            Dismiss
          </button>
        </div>
      )}
    </>
  );
};
