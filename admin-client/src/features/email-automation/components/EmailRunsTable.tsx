import React, { useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, ChevronDown } from 'lucide-react';
import { EmailHistoryResponse } from '../types';
import { MorphAccordion } from '@/shared/motion';

interface EmailRunsTableProps {
  runs: EmailHistoryResponse['automationRuns'];
}

export const EmailRunsTable: React.FC<EmailRunsTableProps> = ({ runs }) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const safeRuns = runs || [];
  if (safeRuns.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-center">
        <div className="w-12 h-12 rounded-full bg-surface-sunken flex items-center justify-center text-ink-muted mb-3 border border-edge">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h4 className="text-base font-semibold text-ink">No Automation Execution Runs Found</h4>
        <p className="text-xs text-ink-muted mt-1 max-w-sm">
          Workflow triggers will appear here once automated batches or event listeners are dispatched.
        </p>
      </div>
    );
  }

  return (
    <div className="table-responsive max-h-[70vh] overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        <thead className="bg-surface-sunken text-ink-secondary font-semibold border-b border-edge">
          <tr>
            <th className="px-5 py-3.5">Timestamp</th>
            <th className="px-5 py-3.5">Workflow Rule</th>
            <th className="px-5 py-3.5">Trigger Type</th>
            <th className="px-5 py-3.5">Delivery</th>
            <th className="px-5 py-3.5">Dispatch Status</th>
            <th className="px-5 py-3.5">Diagnostics</th>
            <th className="px-5 py-3.5 text-right">Payload</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-edge text-ink-secondary">
          {safeRuns.map((run) => {
            const isExpanded = expandedId === run.id;
            const normalizedStatus = (run.status || '').toLowerCase();
            const isSuccess = normalizedStatus === 'success' || normalizedStatus === 'completed';
            const isPartial = normalizedStatus === 'partial';
            const trigger = run.automation?.trigger || 'UNKNOWN';
            return (
              <React.Fragment key={run.id}>
                <tr className="hover:bg-brand-soft/40 transition-colors">
                  <td className="px-5 py-3.5 font-mono tabular-nums text-ink-muted whitespace-nowrap">
                    {run.runAt ? new Date(run.runAt).toLocaleString() : '—'}
                  </td>
                  <td className="px-5 py-3.5 font-bold text-ink">
                    {run.automation?.name || 'Manual Batch Dispatch'}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs">
                    <span className="px-2 py-0.5 rounded-full bg-surface-sunken border border-edge font-mono">
                      {trigger}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap font-mono tabular-nums">
                    <span className="font-semibold text-ink">{run.sentCount}/{run.recipientCount}</span>
                    {run.failedCount > 0 && (
                      <span className="ml-1.5 text-status-rejected">({run.failedCount} failed)</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    {isSuccess ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-status-approved/10 text-status-approved border border-status-approved/20 uppercase">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        SUCCESS
                      </span>
                    ) : isPartial ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-status-pending/10 text-status-pending border border-status-pending/20 uppercase">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        PARTIAL
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-status-rejected/10 text-status-rejected border border-status-rejected/20 uppercase">
                        <XCircle className="w-3.5 h-3.5" />
                        {run.status || 'FAILED'}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 max-w-xs truncate font-mono text-xs">
                    {run.errorMessage ? (
                      <span className="text-status-rejected font-medium">{run.errorMessage}</span>
                    ) : (
                      <span className="text-ink-muted">Delivered without error</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : run.id)}
                      aria-expanded={isExpanded}
                      className="btn btn-ghost min-h-[44px] px-2.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{isExpanded ? 'Hide' : 'Details'}</span>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                    </button>
                  </td>
                </tr>
                {isExpanded && (
                  <tr className="bg-surface-sunken/50">
                    <td colSpan={7} className="px-5 py-3">
                      <MorphAccordion
                        defaultOpen
                        title={`Execution Run · ${run.automation?.name || trigger}`}
                        subtitle={`Run ID: ${run.id}`}
                      >
                        <pre className="font-mono text-xs text-ink-secondary whitespace-pre-wrap break-all bg-surface-inset p-3 rounded-lg border border-edge">
                          {JSON.stringify(run, null, 2)}
                        </pre>
                      </MorphAccordion>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default EmailRunsTable;
