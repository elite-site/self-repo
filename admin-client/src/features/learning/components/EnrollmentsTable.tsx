import React from 'react';
import { motion } from 'framer-motion';
import { formatDate } from '@/shared/utils/formatDate';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';
import { AdminEnrollmentItem, EnrollmentSource, EnrollmentStatus } from '../types';

export interface EnrollmentsTableProps {
  enrollments: AdminEnrollmentItem[];
  loading?: boolean;
}

const sourceBadge = (source: EnrollmentSource) => {
  if (source === 'ASSIGNED') return <span className="badge badge-pending">Assigned</span>;
  return <span className="badge badge-draft">Self</span>;
};

const statusBadge = (status: EnrollmentStatus) => {
  if (status === 'COMPLETED') return <span className="badge badge-approved">Completed</span>;
  return <span className="badge badge-draft">Active</span>;
};

export const EnrollmentsTable: React.FC<EnrollmentsTableProps> = ({ enrollments, loading = false }) => {
  const shouldReduce = useReducedMotion();

  return (
    <div className="surface overflow-hidden rounded-xl border border-edge">
      <div className="table-responsive">
        <table className="w-full text-sm" role="table">
          <thead className="bg-surface-inset border-b border-edge">
            <tr>
              {['Student', 'Roll No', 'Email', 'Source', 'Progress', 'Status', 'Enrolled Date', 'Completed Date'].map((h) => (
                <th key={h} scope="col" className="text-left px-4 py-3 text-xs font-bold text-ink-muted uppercase">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-edge">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-ink-muted">
                  Loading enrollments...
                </td>
              </tr>
            ) : enrollments.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-ink-muted">
                  No enrollments found.
                </td>
              </tr>
            ) : (
              enrollments.map((item) => {
                const clamped = Math.min(100, Math.max(0, item.progressPercent));
                return (
                  <tr key={item.id} className="hover:bg-surface-sunken transition-colors">
                    <td className="px-4 py-3 font-semibold text-ink">{item.studentName}</td>
                    <td className="px-4 py-3 text-ink-secondary font-mono text-xs tabular-nums">{item.studentRollNo}</td>
                    <td className="px-4 py-3 text-ink-secondary text-xs">{item.studentEmail || '—'}</td>
                    <td className="px-4 py-3">{sourceBadge(item.source)}</td>
                    <td className="px-4 py-3 min-w-[140px]">
                      <div className="flex items-center gap-2">
                        <div className="w-24 bg-surface-inset rounded-full h-2 overflow-hidden border border-edge">
                          <motion.div
                            className="bg-brand h-2 rounded-full origin-left"
                            initial={shouldReduce ? false : { scaleX: 0 }}
                            animate={{ scaleX: clamped / 100 }}
                            transition={
                              shouldReduce
                                ? { duration: 0 }
                                : { duration: MOTION_DURATIONS.moderate, ease: MOTION_EASINGS.snappy }
                            }
                          />
                        </div>
                        <span className="text-xs font-mono font-medium text-ink tabular-nums">{Math.round(item.progressPercent)}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">{statusBadge(item.status)}</td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-ink-secondary">{formatDate(item.enrolledAt)}</td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-ink-secondary">{formatDate(item.completedAt)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
