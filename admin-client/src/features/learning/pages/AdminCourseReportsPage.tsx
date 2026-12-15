import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAdminReportsQuery } from '../hooks/useAdminReports';
import { ReportsView } from '../components/ReportsView';
import { KineticHeading } from '@/shared/motion';

export const AdminCourseReportsPage: React.FC = () => {
  const { id: paramId, courseId: paramCourseId } = useParams<{ id?: string; courseId?: string }>();
  const courseId = paramId || paramCourseId || '';
  const navigate = useNavigate();
  const { data: report, isLoading, error } = useAdminReportsQuery(courseId);

  return (
    <div className="space-y-6">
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
          kicker="COURSE TELEMETRY"
          subtitle="View completion rates, quiz scores, and export progress report."
        >
          Course Analytics &amp; Reports
        </KineticHeading>
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-xs text-ink-muted">Loading analytics report...</div>
      ) : error || !report ? (
        <div className="p-8 surface rounded-xl border border-edge text-center text-status-rejected text-xs">
          Failed to load course report.
        </div>
      ) : (
        <ReportsView report={report} />
      )}
    </div>
  );
};

export default AdminCourseReportsPage;
