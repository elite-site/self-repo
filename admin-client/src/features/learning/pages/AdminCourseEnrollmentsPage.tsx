import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAdminEnrollmentsQuery } from '../hooks/useAdminReports';
import { EnrollmentsTable } from '../components/EnrollmentsTable';
import { BentoCard, CountUpNumber, KineticHeading } from '@/shared/motion';

export const AdminCourseEnrollmentsPage: React.FC = () => {
  const { id: paramId, courseId: paramCourseId } = useParams<{ id?: string; courseId?: string }>();
  const courseId = paramId || paramCourseId || '';
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, refetch } = useAdminEnrollmentsQuery(courseId, {
    search: search.trim() || undefined,
    page,
    limit: 20,
  });

  const enrollments = data?.enrollments ?? [];
  const completedCount = enrollments.filter((e) => e.status === 'COMPLETED').length;
  const avgProgress = enrollments.length
    ? Math.round(enrollments.reduce((sum, e) => sum + e.progressPercent, 0) / enrollments.length)
    : 0;

  return (
    <div className="space-y-6">
      {isError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-status-rejected/30 bg-status-bg-rejected px-4 py-3 text-xs text-status-rejected">
          <span>Failed to load enrollments.</span>
          <button type="button" onClick={() => void refetch()} className="btn btn-secondary min-h-[44px] px-3 text-xs">
            Retry
          </button>
        </div>
      )}

      <div className="flex items-start gap-3 border-b border-edge pb-4">
        <button
          type="button"
          onClick={() => navigate('/admin/learning')}
          className="btn btn-ghost min-h-[44px] min-w-[44px] p-2 shrink-0"
          aria-label="Back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <KineticHeading
          kicker="ENROLLMENT ROSTER"
          subtitle="View student enrollment status, assignment source, and lesson progress."
        >
          Course Enrollments
        </KineticHeading>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <BentoCard className="p-4">
          <span className="text-xs text-ink-muted block">Shown Students</span>
          <CountUpNumber value={data?.pagination?.total ?? enrollments.length} className="mt-1 block text-xl font-bold text-ink" />
        </BentoCard>
        <BentoCard className="p-4">
          <span className="text-xs text-ink-muted block">Completed (Page)</span>
          <CountUpNumber value={completedCount} className="mt-1 block text-xl font-bold text-status-approved" />
        </BentoCard>
        <BentoCard className="p-4">
          <span className="text-xs text-ink-muted block">Avg Progress</span>
          <CountUpNumber value={avgProgress} suffix="%" className="mt-1 block text-xl font-bold text-brand" />
        </BentoCard>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-3 h-4 w-4 text-ink-muted" aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search by student name or roll number..."
          className="input pl-9 text-sm min-h-[44px]"
          aria-label="Search enrollments"
        />
      </div>

      <EnrollmentsTable enrollments={enrollments} loading={isLoading} />

      {data?.pagination && data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-edge pt-3">
          <span className="text-xs font-mono tabular-nums text-ink-muted">Page {page} of {data.pagination.totalPages}</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="btn btn-secondary min-h-[44px] min-w-[44px] px-3 py-1.5 text-xs disabled:opacity-50"
              aria-label="Previous Page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="btn btn-secondary min-h-[44px] min-w-[44px] px-3 py-1.5 text-xs disabled:opacity-50"
              aria-label="Next Page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminCourseEnrollmentsPage;
