import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, FileText, RefreshCw } from 'lucide-react';
import { apiClient } from '@/shared/api';
import type { AdminResumeJob } from '../types';

const statusTone: Record<string, string> = {
  DONE: 'bg-status-bg-approved text-status-approved',
  FAILED: 'bg-status-bg-rejected text-status-rejected',
  QUEUED: 'bg-status-bg-pending text-status-pending',
  RENDERING: 'bg-brand-soft text-brand',
  DISCARDED: 'bg-surface-sunken text-ink-muted',
};

export const AdminResumeJobsPage: React.FC = () => {
  const query = useQuery<AdminResumeJob[]>({
    queryKey: ['admin', 'resume-jobs'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/api/resume/jobs');
      return res.data?.jobs || [];
    },
  });

  const jobs = query.data || [];

  return (
    <div className="space-y-6 animate-fade-in-up text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-edge">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink flex items-center gap-2.5 font-display">
            <FileText className="w-6 h-6 text-brand shrink-0" />
            Resume Builder Jobs
          </h1>
          <p className="text-xs sm:text-sm text-ink-secondary mt-1">
            Track generated resumes, adoption/discard decisions, and open student resume pages.
          </p>
        </div>
        <button type="button" onClick={() => void query.refetch()} className="btn btn-secondary min-h-[44px] px-3.5 inline-flex items-center gap-2 cursor-pointer shadow-xs">
          <RefreshCw className={`w-3.5 h-3.5 ${query.isFetching ? 'animate-spin text-brand' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="surface border border-edge rounded-xl shadow-xs overflow-x-auto">
        <table className="w-full text-xs min-w-[980px]">
          <thead>
            <tr className="border-b border-edge bg-surface-sunken text-ink-muted">
              <th className="text-left px-4 py-3 font-semibold">Student</th>
              <th className="text-left px-4 py-3 font-semibold">Status</th>
              <th className="text-left px-4 py-3 font-semibold">Created</th>
              <th className="text-left px-4 py-3 font-semibold">Adopted</th>
              <th className="text-left px-4 py-3 font-semibold">Discarded</th>
              <th className="text-left px-4 py-3 font-semibold">Emailed</th>
              <th className="text-left px-4 py-3 font-semibold">Links</th>
              <th className="text-left px-4 py-3 font-semibold">Error</th>
            </tr>
          </thead>
          <tbody>
            {query.isLoading && (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-ink-muted">Loading resume jobs…</td></tr>
            )}
            {!query.isLoading && jobs.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-ink-muted">No resume builder jobs yet.</td></tr>
            )}
            {jobs.map((job) => {
              const rollNo = job.student?.rollNo;
              return (
                <tr key={job.id} className="border-b border-edge last:border-b-0 align-top">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">{job.student?.name || 'Unknown student'}</div>
                    <div className="text-ink-muted font-mono">{rollNo || job.studentId}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2 py-1 rounded-full font-semibold ${statusTone[job.status] || 'bg-surface-sunken text-ink-muted'}`}>
                      {job.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">{new Date(job.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3 text-ink-secondary">{job.adoptedAt ? new Date(job.adoptedAt).toLocaleString() : '—'}</td>
                  <td className="px-4 py-3 text-ink-secondary">{job.discardedAt ? new Date(job.discardedAt).toLocaleString() : '—'}</td>
                  <td className="px-4 py-3 text-ink-secondary">{job.emailedAt ? new Date(job.emailedAt).toLocaleString() : '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-2">
                      {rollNo && (
                        <a href={`/students/${encodeURIComponent(rollNo)}/resume`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
                          Public resume page <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {rollNo && (
                        <a href={`/students/${encodeURIComponent(rollNo)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
                          Public profile <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <a href={`/admin/students/${encodeURIComponent(job.studentId)}`} className="inline-flex items-center gap-1 text-brand hover:underline">
                        Admin student detail <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-ink-secondary max-w-[260px] break-words">{job.errorSummary || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminResumeJobsPage;
