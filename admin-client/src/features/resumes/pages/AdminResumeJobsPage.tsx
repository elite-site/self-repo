import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, FileText, RefreshCw } from 'lucide-react';
import { apiClient } from '@/shared/api';
import { BentoCard, CountUpNumber, KineticHeading, MorphActionButton } from '@/shared/motion';
import type { AdminResumeJob } from '../types';

const statusTone: Record<string, string> = {
  DONE: 'bg-status-bg-approved text-status-approved',
  FAILED: 'bg-status-bg-rejected text-status-rejected',
  QUEUED: 'bg-status-bg-pending text-status-pending',
  RENDERING: 'bg-brand-soft text-brand',
  DISCARDED: 'bg-surface-sunken text-ink-muted',
};

export const AdminResumeJobsPage: React.FC = () => {
  const pollCountRef = useRef(0);
  const query = useQuery<AdminResumeJob[]>({
    queryKey: ['admin', 'resume-jobs'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/api/resume/jobs');
      return res.data?.jobs || [];
    },
    refetchInterval: (q) => {
      const list = q.state.data || [];
      if (!list.some((j) => j.status === 'QUEUED' || j.status === 'RENDERING')) {
        pollCountRef.current = 0;
        return false;
      }
      pollCountRef.current += 1;
      if (pollCountRef.current > 24) return false;
      if (pollCountRef.current <= 6) return 3000;
      if (pollCountRef.current <= 14) return 5000;
      return 10000;
    },
  });

  const jobs = query.data || [];
  const doneCount = jobs.filter((j) => j.status === 'DONE').length;
  const activeCount = jobs.filter((j) => j.status === 'QUEUED' || j.status === 'RENDERING').length;
  const adoptedCount = jobs.filter((j) => Boolean(j.adoptedAt)).length;

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-3 border-b border-edge">
        <div className="flex items-start gap-2.5">
          <FileText className="w-6 h-6 text-brand shrink-0 mt-1" aria-hidden="true" />
          <KineticHeading
            kicker="RESUME PIPELINE"
            subtitle="Track generated resumes, adoption/discard decisions, and open student resume pages."
          >
            Resume Builder Jobs
          </KineticHeading>
        </div>
        <MorphActionButton
          status={query.isFetching ? 'loading' : 'idle'}
          idleLabel="Refresh"
          loadingLabel="Refreshing"
          variant="secondary"
          icon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
          onClick={() => void query.refetch()}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <BentoCard className="p-3.5">
          <span className="text-xs text-ink-muted block font-semibold mb-1">Total Jobs</span>
          <CountUpNumber value={jobs.length} className="text-2xl font-bold text-ink" />
        </BentoCard>
        <BentoCard className="p-3.5">
          <span className="text-xs text-ink-muted block font-semibold mb-1">Completed</span>
          <CountUpNumber value={doneCount} className="text-2xl font-bold text-status-approved" />
        </BentoCard>
        <BentoCard className="p-3.5">
          <span className="text-xs text-ink-muted block font-semibold mb-1">Adopted</span>
          <CountUpNumber value={adoptedCount} className="text-2xl font-bold text-brand" />
        </BentoCard>
        <BentoCard className="p-3.5">
          <span className="text-xs text-ink-muted block font-semibold mb-1">In Queue</span>
          <CountUpNumber value={activeCount} className="text-2xl font-bold text-ink font-mono" />
        </BentoCard>
      </div>

      <div className="surface border border-edge rounded-xl shadow-xs table-responsive">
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
                      <Link to={`/admin/students/${encodeURIComponent(job.studentId)}`} className="inline-flex items-center gap-1 text-brand hover:underline">
                        Admin student detail <ExternalLink className="w-3 h-3" />
                      </Link>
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
