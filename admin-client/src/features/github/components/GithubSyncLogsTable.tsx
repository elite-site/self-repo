import React from 'react';
import { GithubLog } from '../types';
import { MorphFilterBar, type MorphFilterOption } from '@/shared/motion';

interface GithubSyncLogsTableProps {
  logs: GithubLog[];
  logFilter: string;
  onFilterChange: (val: string) => void;
}

type LogFilterValue = 'all' | 'errors';

const LOG_FILTER_OPTIONS: MorphFilterOption<LogFilterValue>[] = [
  { id: 'all', label: 'All Logs' },
  { id: 'errors', label: 'Errors / Skipped' },
];

export const GithubSyncLogsTable: React.FC<GithubSyncLogsTableProps> = ({
  logs,
  logFilter,
  onFilterChange,
}) => {
  const normalizedFilter: LogFilterValue = logFilter === 'errors' ? 'errors' : 'all';

  return (
    <div className="surface rounded-xl border border-edge overflow-hidden shadow-xs">
      <div className="p-5 border-b border-edge flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-sunken">
        <div>
          <h2 className="text-base font-bold text-ink">Recent Sync Logs (Last 20)</h2>
          <p className="text-xs text-ink-muted">Execution history, rate remaining, and API points consumed</p>
        </div>
        <MorphFilterBar<LogFilterValue>
          options={LOG_FILTER_OPTIONS}
          value={normalizedFilter}
          onChange={onFilterChange}
          layoutId="github-log-filter-pills"
          ariaLabel="Filter GitHub sync logs"
        />
      </div>

      <div className="table-responsive max-h-[55vh]">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="sticky top-0 z-raised bg-surface-sunken text-ink-muted border-b border-edge font-semibold">
              <th className="p-3.5 pl-5" scope="col">Time</th>
              <th className="p-3.5" scope="col">Student</th>
              <th className="p-3.5" scope="col">Trigger</th>
              <th className="p-3.5" scope="col">Status</th>
              <th className="p-3.5 text-right" scope="col">API Calls</th>
              <th className="p-3.5 text-right" scope="col">Rate Remaining</th>
              <th className="p-3.5 pr-5" scope="col">Error / Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-ink-muted">
                  No sync logs recorded yet.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-brand-soft/40 transition-colors">
                  <td className="p-3.5 pl-5 text-ink-muted whitespace-nowrap font-mono tabular-nums">
                    {new Date(log.startedAt).toLocaleString()}
                  </td>
                  <td className="p-3.5">
                    <div className="font-semibold text-ink">{log.student?.name || '—'}</div>
                    <div className="text-[11px] text-ink-muted font-mono tabular-nums">{log.student?.rollNo}</div>
                  </td>
                  <td className="p-3.5">
                    <span className="px-2 py-0.5 rounded-full bg-surface-sunken border border-edge text-[11px] font-mono">
                      {log.trigger}
                    </span>
                  </td>
                  <td className="p-3.5">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        log.status === 'SUCCESS'
                          ? 'bg-status-approved/10 text-status-approved border border-status-approved/20'
                          : log.status === 'FAILED'
                          ? 'bg-status-rejected/10 text-status-rejected border border-status-rejected/20'
                          : 'bg-status-pending/10 text-status-pending border border-status-pending/20'
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                  <td className="p-3.5 text-right font-mono tabular-nums">{log.apiCalls ?? 0}</td>
                  <td className="p-3.5 text-right font-mono tabular-nums">{log.rateRemaining ?? '—'}</td>
                  <td className="p-3.5 pr-5 max-w-xs truncate text-ink-muted">
                    {log.error || log.details ? (
                      <span className="text-status-rejected font-mono text-[11px]">{log.error || log.details}</span>
                    ) : (
                      'Completed without errors'
                    )}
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

export default GithubSyncLogsTable;
