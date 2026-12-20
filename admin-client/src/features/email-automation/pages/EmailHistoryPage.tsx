import React from 'react';
import { Search, RefreshCw, AlertTriangle, Zap, Mail, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useEmailHistory } from '../hooks/useEmailHistory';
import { EmailRunsTable } from '../components/EmailRunsTable';
import { EmailLogsTable } from '../components/EmailLogsTable';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymGrid';
import {
  BentoCard,
  CountUpNumber,
  KineticHeading,
  MorphActionButton,
  MorphFilterBar,
  ViewModeStage,
} from '@/shared/motion';

export const EmailHistoryPage: React.FC = () => {
  const {
    data,
    loading,
    refreshing,
    activeView,
    setActiveView,
    search,
    setSearch,
    error,
    filteredRuns,
    filteredLogs,
    loadHistory,
  } = useEmailHistory();

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="space-y-2">
          <div className="skeleton h-8 w-64 max-w-full rounded-lg" />
          <div className="skeleton h-4 w-96 max-w-full rounded-lg" />
        </div>
        <div className="flex flex-col sm:flex-row justify-between gap-4">
          <div className="skeleton h-9 w-64 max-w-full rounded-lg" />
          <div className="skeleton h-9 w-72 max-w-full rounded-lg" />
        </div>
        <div className="skeleton h-80 rounded-xl" />
      </div>
    );
  }

  const automationRuns = data?.automationRuns || [];
  const emailLogs = data?.emailLogs || [];
  const provider = data?.provider;
  const successfulRuns = automationRuns.filter((r) => {
    const status = (r.status || '').toLowerCase();
    return status === 'success' || status === 'completed';
  }).length;
  const providerBadge = !provider
    ? 'Unknown'
    : !provider.enabled
      ? 'Unconfigured'
      : provider.primary === 'brevo' && provider.fallback === 'resend'
        ? 'Brevo + Resend'
        : provider.primary === 'brevo'
          ? 'Brevo Live'
          : 'Resend Live';

  return (
    <div className="space-y-8">
      {/* 1. ASYMMETRICAL TOP SECTION */}
      <AsymGrid>
        <AsymFeatured cols={8}>
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-3 border-b border-edge">
            <KineticHeading
              kicker="MAIL TELEMETRY"
              subtitle="Forensic audit trail of triggered emails, batch automations, and delivery status verification."
            >
              Outbound Mail Dispatch Logs
            </KineticHeading>
            <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
              <MorphActionButton
                status={refreshing ? 'loading' : 'idle'}
                idleLabel="Refresh"
                loadingLabel="Refreshing"
                variant="secondary"
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={() => loadHistory(true)}
              />
            </div>
          </div>

          {/* Quick Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-1">
            <BentoCard className="p-4">
              <span className="text-xs text-ink-muted block font-medium">Recorded Runs</span>
              <CountUpNumber value={automationRuns.length} className="mt-1 block text-2xl font-bold text-ink" />
            </BentoCard>
            <BentoCard className="p-4">
              <span className="text-xs text-ink-muted block font-medium">Completed Runs</span>
              <CountUpNumber value={successfulRuns} className="mt-1 block text-2xl font-bold text-status-approved" />
            </BentoCard>
            <BentoCard className="p-4 col-span-2 sm:col-span-1">
              <span className="text-xs text-ink-muted block font-medium">Individual Logs</span>
              <CountUpNumber value={emailLogs.length} className="mt-1 block text-2xl font-bold text-brand" />
            </BentoCard>
          </div>
        </AsymFeatured>

        <AsymSide cols={4}>
          <AsymAccent className="flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-brand text-on-primary shadow-xs">
                  <ShieldCheck size={13} />
                  Delivery Engine
                </span>
                <span className="text-xs font-mono font-semibold text-brand-soft-text">
                  {providerBadge}
                </span>
              </div>
              <h2 className="text-base font-bold text-ink">Transactional Mail Telemetry</h2>
              <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                Tracks automated workflow runs, individual event/resume email logs, and failure diagnostics.
              </p>
              <div className="mt-4 pt-3 border-t border-brand/20 grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-xs">Relay Engine</span>
                  <span className={`font-bold text-sm ${provider?.enabled ? 'text-status-approved' : 'text-status-rejected'}`}>
                    {provider ? (provider.enabled ? 'Configured' : 'Offline') : 'Unknown'}
                  </span>
                </div>
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-xs">Audit Retention</span>
                  <span className="font-bold text-ink text-sm">{provider?.retentionDays ?? 60} Days</span>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-ink-muted">
              <CheckCircle2 size={14} className="text-brand shrink-0" />
              <span>Full payload metadata recorded</span>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. CONTROLS BAR: VIEW SWITCHER + SEARCH */}
      <div className="surface p-4 rounded-xl border border-edge shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <MorphFilterBar<'runs' | 'logs'>
          ariaLabel="Email dispatch history view"
          value={activeView}
          onChange={setActiveView}
          options={[
            {
              id: 'runs',
              label: 'Workflow Runs',
              count: automationRuns.length,
              icon: <Zap className="w-3.5 h-3.5" />,
            },
            {
              id: 'logs',
              label: 'Individual Messages',
              count: emailLogs.length,
              icon: <Mail className="w-3.5 h-3.5" />,
            },
          ]}
        />

        {/* Filter Input */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={activeView === 'runs' ? 'Search by workflow name, trigger...' : 'Search event, template type, reference ID...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-9 pr-3 text-xs min-h-[44px] w-full"
          />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-status-rejected/10 border border-status-rejected/20 flex items-center gap-2 text-xs text-status-rejected font-medium">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 3. TABLE VIEW WITH TABLE-RESPONSIVE CONTAINER-LEVEL SCROLLING */}
      <ViewModeStage modeKey={activeView}>
        <div className="surface rounded-xl border border-edge overflow-hidden shadow-xs">
          {activeView === 'runs' ? (
            <EmailRunsTable runs={filteredRuns} />
          ) : (
            <EmailLogsTable logs={filteredLogs} />
          )}
        </div>
      </ViewModeStage>
    </div>
  );
};

export default EmailHistoryPage;
