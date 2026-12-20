import React, { useState } from 'react';
import { CheckCircle2, XCircle, Clock, ChevronDown } from 'lucide-react';
import { EmailHistoryResponse } from '../types';
import { MorphAccordion } from '@/shared/motion';

interface EmailLogsTableProps {
  logs: EmailHistoryResponse['emailLogs'];
}

export const EmailLogsTable: React.FC<EmailLogsTableProps> = ({ logs }) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const safeLogs = logs || [];
  if (safeLogs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-center">
        <div className="w-12 h-12 rounded-full bg-surface-sunken flex items-center justify-center text-ink-muted mb-3 border border-edge">
          <Clock className="w-6 h-6" />
        </div>
        <h4 className="text-base font-semibold text-ink">No Recipient Dispatch Logs Found</h4>
        <p className="text-xs text-ink-muted mt-1 max-w-sm">
          Individual event and resume email delivery receipts will populate here.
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
            <th className="px-5 py-3.5">Event</th>
            <th className="px-5 py-3.5">Template Type</th>
            <th className="px-5 py-3.5">Reference ID</th>
            <th className="px-5 py-3.5">Status</th>
            <th className="px-5 py-3.5 text-right">Details</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-edge text-ink-secondary">
          {safeLogs.map((log) => {
            const isExpanded = expandedId === log.id;
            const normalizedStatus = (log.status || '').toLowerCase();
            const isSent = normalizedStatus === 'sent';
            const isQueued = normalizedStatus === 'queued';
            const reference = log.resumeJobId || log.submissionId;
            return (
              <React.Fragment key={log.id}>
                <tr className="hover:bg-brand-soft/40 transition-colors">
                  <td className="px-5 py-3.5 font-mono tabular-nums text-ink-muted whitespace-nowrap">
                    {new Date(log.sentAt).toLocaleString()}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-ink">{log.event?.name || log.eventId}</div>
                    <div className="font-mono text-ink-muted">{log.eventId}</div>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs">
                    <span className="px-2 py-0.5 rounded-full bg-surface-sunken border border-edge">
                      {log.templateType}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-ink-muted max-w-xs truncate">
                    {reference}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    {isSent ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-status-approved/10 text-status-approved border border-status-approved/20 uppercase">
                        <CheckCircle2 className="w-3 h-3" />
                        SENT
                      </span>
                    ) : isQueued ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-surface-sunken text-ink-muted border border-edge uppercase">
                        <Clock className="w-3 h-3" />
                        QUEUED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-status-rejected/10 text-status-rejected border border-status-rejected/20 uppercase">
                        <XCircle className="w-3 h-3" />
                        {log.status || 'FAILED'}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : log.id)}
                      aria-expanded={isExpanded}
                      className="btn btn-ghost min-h-[44px] px-2.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{isExpanded ? 'Hide' : 'Inspect'}</span>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                    </button>
                  </td>
                </tr>
                {isExpanded && (
                  <tr className="bg-surface-sunken/50">
                    <td colSpan={6} className="px-5 py-3">
                      <MorphAccordion
                        defaultOpen
                        title={`Dispatch Log · ${log.templateType}`}
                        subtitle={`ID: ${log.id} · Sent: ${new Date(log.sentAt).toISOString()}`}
                      >
                        <pre className="font-mono text-xs text-ink-secondary whitespace-pre-wrap break-all bg-surface-inset p-3 rounded-lg border border-edge">
                          {JSON.stringify(log, null, 2)}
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

export default EmailLogsTable;
