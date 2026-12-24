import React from 'react';
import { Search, RefreshCw, ExternalLink } from 'lucide-react';
import { GithubAccount } from '../types';

interface GithubAccountsTableProps {
  accounts: GithubAccount[];
  search: string;
  onSearchChange: (val: string) => void;
  yearFilter: string;
  onYearFilterChange: (val: string) => void;
  sectionFilter: string;
  onSectionFilterChange: (val: string) => void;
  syncStatusFilter: string;
  onSyncStatusFilterChange: (val: string) => void;
  languageFilter: string;
  onLanguageFilterChange: (val: string) => void;
  loading: boolean;
  onRefresh: () => void;
  resyncingId: string | null;
  onResync: (studentId: string, studentName: string) => void;
}

const GITHUB_LANGUAGES = [
  'JavaScript',
  'TypeScript',
  'Python',
  'Java',
  'C++',
  'C',
  'Go',
  'Rust',
  'HTML',
  'CSS',
];

export const GithubAccountsTable: React.FC<GithubAccountsTableProps> = ({
  accounts,
  search,
  onSearchChange,
  yearFilter,
  onYearFilterChange,
  sectionFilter,
  onSectionFilterChange,
  syncStatusFilter,
  onSyncStatusFilterChange,
  languageFilter,
  onLanguageFilterChange,
  loading,
  onRefresh,
  resyncingId,
  onResync,
}) => {
  return (
    <div className="surface rounded-xl border border-edge overflow-hidden shadow-xs">
      <div className="p-5 border-b border-edge flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-sunken">
        <div>
          <h2 className="text-base font-bold text-ink">Connected Student Accounts</h2>
          <p className="text-xs text-ink-muted">List of students with verified GitHub SSO connections</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
            <input
              type="search"
              placeholder="Search name, roll no, or handle…"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="input pl-9 text-xs py-1.5 w-full sm:w-56 min-h-[44px]"
            />
          </div>
          <select
            aria-label="Filter by year"
            value={yearFilter}
            onChange={(e) => onYearFilterChange(e.target.value)}
            className="select text-xs min-h-[44px] cursor-pointer"
          >
            <option value="">All Years</option>
            <option value="1">1st Year</option>
            <option value="2">2nd Year</option>
            <option value="3">3rd Year</option>
            <option value="4">4th Year</option>
          </select>
          <select
            aria-label="Filter by section"
            value={sectionFilter}
            onChange={(e) => onSectionFilterChange(e.target.value)}
            className="select text-xs min-h-[44px] cursor-pointer"
          >
            <option value="">All Sections</option>
            <option value="A">Section A</option>
            <option value="B">Section B</option>
            <option value="C">Section C</option>
          </select>
          <select
            aria-label="Filter by sync status"
            value={syncStatusFilter}
            onChange={(e) => onSyncStatusFilterChange(e.target.value)}
            className="select text-xs min-h-[44px] cursor-pointer"
          >
            <option value="">All Statuses</option>
            <option value="SYNCED">Synced</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="FAILED">Failed</option>
            <option value="NEVER">Never Synced</option>
          </select>
          <select
            aria-label="Filter by language"
            value={languageFilter}
            onChange={(e) => onLanguageFilterChange(e.target.value)}
            className="select text-xs min-h-[44px] cursor-pointer"
          >
            <option value="">All Languages</option>
            {GITHUB_LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="btn btn-secondary text-xs min-h-[44px] px-3.5 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            title="Refresh"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin text-brand' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="table-responsive max-h-[60vh]">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="sticky top-0 z-raised bg-surface-sunken text-ink-muted border-b border-edge font-semibold">
              <th className="p-3.5 pl-5" scope="col">Student</th>
              <th className="p-3.5" scope="col">GitHub Login</th>
              <th className="p-3.5 text-right" scope="col">Repos</th>
              <th className="p-3.5 text-right" scope="col">Showcased</th>
              <th className="p-3.5" scope="col">Sync Status</th>
              <th className="p-3.5" scope="col">Last Synced</th>
              <th className="p-3.5 pr-5 text-right" scope="col">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge">
            {accounts.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-ink-muted">
                  No connected GitHub accounts found.
                </td>
              </tr>
            ) : (
              accounts.map((acc) => (
                <tr key={acc.id} className="hover:bg-brand-soft/40 transition-colors">
                  <td className="p-3.5 pl-5">
                    <div className="font-semibold text-sm text-ink">{acc.student?.name}</div>
                    <div className="text-xs text-ink-muted font-mono tabular-nums font-medium mt-0.5">{acc.student?.rollNo}</div>
                  </td>
                  <td className="p-3.5">
                    <a
                      href={`https://github.com/${encodeURIComponent(acc.login)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-brand hover:underline font-mono text-xs font-semibold"
                    >
                      @{acc.login}
                      <ExternalLink size={11} />
                    </a>
                  </td>
                  <td className="p-3.5 text-right font-mono font-medium text-xs text-ink tabular-nums">{acc.reposCount}</td>
                  <td className="p-3.5 text-right font-mono font-medium text-xs text-ink tabular-nums">{acc.showcasedCount}</td>
                  <td className="p-3.5">
                    {(() => {
                      const synced = acc.syncStatus === 'IDLE' && Boolean(acc.lastSyncedAt);
                      const inProgress = acc.syncStatus === 'QUEUED' || acc.syncStatus === 'RUNNING';
                      const label = synced
                        ? 'SYNCED'
                        : acc.syncStatus === 'IDLE'
                        ? 'PENDING'
                        : acc.syncStatus;
                      return (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            synced
                              ? 'bg-status-approved/10 text-status-approved border border-status-approved/20'
                              : acc.syncStatus === 'FAILED'
                              ? 'bg-status-rejected/10 text-status-rejected border border-status-rejected/20'
                              : inProgress
                              ? 'bg-status-pending/10 text-status-pending border border-status-pending/20'
                              : 'bg-surface-sunken text-ink-muted border border-edge'
                          }`}
                        >
                          {label}
                        </span>
                      );
                    })()}
                    {acc.syncError && (
                      <div className="text-xs text-status-rejected truncate max-w-xs mt-0.5" title={acc.syncError}>
                        {acc.syncError}
                      </div>
                    )}
                  </td>
                  <td className="p-3.5 text-xs text-ink-muted font-mono tabular-nums whitespace-nowrap">
                    {acc.lastSyncedAt ? new Date(acc.lastSyncedAt).toLocaleString() : 'Never'}
                  </td>
                  <td className="p-3.5 pr-5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onResync(acc.studentId, acc.student?.name || 'student')}
                      disabled={resyncingId === acc.studentId}
                      className="btn btn-secondary text-xs px-3 py-1.5 min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer shadow-2xs hover:border-brand/40"
                    >
                      <RefreshCw size={12} className={resyncingId === acc.studentId ? 'animate-spin text-brand' : ''} />
                      <span>Re-sync</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default GithubAccountsTable;
