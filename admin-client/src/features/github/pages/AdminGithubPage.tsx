import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { CheckCircle2, AlertCircle, GitBranch, ShieldCheck, RefreshCw } from 'lucide-react';
import { useGithub } from '../hooks/useGithub';
import { isGithubAccountSynced } from '../types';
import { GithubMetricsCards } from '../components/GithubMetricsCards';
import { GithubAccountsTable } from '../components/GithubAccountsTable';
import { GithubSyncLogsTable } from '../components/GithubSyncLogsTable';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymGrid';
import { CountUpNumber, KineticHeading, MorphActionButton } from '@/shared/motion';

export const AdminGithubPage: React.FC = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const {
    loading,
    overview,
    logs,
    logFilter,
    setLogFilter,
    search,
    setSearch,
    yearFilter,
    setYearFilter,
    sectionFilter,
    setSectionFilter,
    syncStatusFilter,
    setSyncStatusFilter,
    languageFilter,
    setLanguageFilter,
    resyncingId,
    batchStatus,
    message,
    fetchData,
    handleResync,
    handleBatchSync,
  } = useGithub();

  const accounts = overview.accounts || [];
  const activeSyncs = accounts.filter(isGithubAccountSynced).length;
  const syncErrors = accounts.filter((a) => a.syncStatus === 'FAILED').length;
  const syncRate = accounts.length > 0 ? Math.round((activeSyncs / accounts.length) * 100) : 100;

  return (
    <div className="space-y-8">
      {/* 1. ASYMMETRICAL SYNC STATUS & HERO */}
      <AsymGrid>
        <AsymFeatured cols={8}>
          <div className="pb-3 border-b border-edge">
            <KineticHeading
              as="h1"
              kicker="INTEGRATIONS · GITHUB"
              subtitle="Monitor student GitHub connections, repository counts, sync activity, and trigger manual re-syncs."
            >
              GitHub Portfolio Management
            </KineticHeading>
          </div>

          {/* Metrics Row */}
          <GithubMetricsCards overview={overview} />
        </AsymFeatured>

        <AsymSide cols={4}>
          <AsymAccent className="flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-brand text-on-primary shadow-xs">
                  <GitBranch size={13} />
                  Sync Pipeline
                </span>
                <span className="text-xs font-mono font-semibold text-brand-soft-text">
                  <CountUpNumber value={syncRate} suffix="%" /> Healthy
                </span>
              </div>
              <h2 className="font-display text-base font-bold text-ink">Automated GitHub Crawler</h2>
              <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                Background workers poll rate limits, parse README showcases, and fetch student commit histories.
              </p>
              <div className="mt-4 pt-3 border-t border-brand/20 grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-xs">Successful Syncs</span>
                  <span className="font-mono font-bold text-status-approved text-sm tabular-nums">
                    <CountUpNumber value={activeSyncs} />
                  </span>
                </div>
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-xs">Errors / Blocked</span>
                  <span className={`font-mono font-bold text-sm tabular-nums ${syncErrors > 0 ? 'text-status-rejected' : 'text-ink'}`}>
                    <CountUpNumber value={syncErrors} />
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <MorphActionButton
                status={batchStatus}
                onClick={handleBatchSync}
                disabled={loading || accounts.length === 0}
                variant="primary"
                idleLabel={syncErrors > 0 ? `Sync ${syncErrors} Errored` : 'Batch Sync Queue'}
                loadingLabel="Syncing queue…"
                successLabel="Batch Queued"
                errorLabel="Retry Sync"
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                className="w-full"
              />
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <ShieldCheck size={14} className="text-brand shrink-0" />
                <span>Authenticated GitHub App token rotation</span>
              </div>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {message && (
        <div
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`p-4 rounded-xl text-xs sm:text-sm flex items-center gap-2.5 ${
            message.type === 'success'
              ? 'bg-status-approved/10 text-status-approved border border-status-approved/20'
              : 'bg-status-rejected/10 text-status-rejected border border-status-rejected/20'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Connected Accounts Section */}
      <GithubAccountsTable
        accounts={overview.accounts || []}
        search={search}
        onSearchChange={setSearch}
        yearFilter={yearFilter}
        onYearFilterChange={setYearFilter}
        sectionFilter={sectionFilter}
        onSectionFilterChange={setSectionFilter}
        syncStatusFilter={syncStatusFilter}
        onSyncStatusFilterChange={setSyncStatusFilter}
        languageFilter={languageFilter}
        onLanguageFilterChange={setLanguageFilter}
        loading={loading}
        onRefresh={fetchData}
        resyncingId={resyncingId}
        onResync={handleResync}
      />

      {/* Recent Sync Logs Section (SUPER_ADMIN only) */}
      {isSuperAdmin && (
        <GithubSyncLogsTable
          logs={logs}
          logFilter={logFilter}
          onFilterChange={setLogFilter}
        />
      )}
    </div>
  );
};

export default AdminGithubPage;
