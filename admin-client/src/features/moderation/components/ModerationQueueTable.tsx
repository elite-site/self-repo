import React from 'react';
import {
  ChevronRight,
  ChevronLeft,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import {
  UnifiedModerationItem,
  StatusFilter,
  ModerationSortField,
  SortDirection,
} from '../types';
import { StatusBadge, ItemTypeBadge } from './ModerationPreview';

interface ModerationQueueTableProps {
  paginatedItems: UnifiedModerationItem[];
  filteredCount: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
  searchQuery: string;
  statusFilter: StatusFilter;
  sortField: ModerationSortField;
  sortDirection: SortDirection;
  onSearchChange: (q: string) => void;
  onStatusFilterChange: (status: StatusFilter) => void;
  onToggleSort: (field: ModerationSortField) => void;
  onResetFilters: () => void;
  onSelect: (id: string) => void;
  onPageChange: (newPage: number) => void;
}

const renderSortIcon = (
  field: ModerationSortField,
  sortField: ModerationSortField,
  sortDirection: SortDirection,
) => {
  if (sortField !== field) return <ArrowUpDown className="w-3.5 h-3.5 opacity-50" />;
  return sortDirection === 'asc' ? (
    <ArrowUp className="w-3.5 h-3.5 text-brand" />
  ) : (
    <ArrowDown className="w-3.5 h-3.5 text-brand" />
  );
};

export const ModerationQueueTable: React.FC<ModerationQueueTableProps> = ({
  paginatedItems,
  filteredCount,
  currentPage,
  totalPages,
  pageSize,
  searchQuery: _searchQuery,
  statusFilter: _statusFilter,
  sortField,
  sortDirection,
  onSearchChange: _onSearchChange,
  onStatusFilterChange: _onStatusFilterChange,
  onToggleSort,
  onResetFilters: _onResetFilters,
  onSelect,
  onPageChange,
}) => {
  return (
    <div className="surface border border-edge rounded-xl overflow-hidden shadow-xs">
      {/* Mobile / Small Screen Card View */}
      <div className="md:hidden divide-y divide-edge">
        {paginatedItems.map((item) => {
          const academicInfo = [
            item.studentBranch || 'IT',
            item.studentYear ? `Year ${item.studentYear}` : null,
            item.studentSection ? `Sec ${item.studentSection}` : null,
          ]
            .filter(Boolean)
            .join(' · ');

          return (
            <div
              key={item.id}
              onClick={() => onSelect(item.id)}
              className="p-4 space-y-3 hover:bg-surface-sunken/70 transition-colors cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-brand-soft text-brand-soft-text flex items-center justify-center font-bold text-sm shrink-0 border border-brand/20">
                    {item.studentName?.charAt(0) || '?'}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-ink truncate">
                      {item.studentName || 'Unknown Student'}
                    </div>
                    <div className="text-xs text-ink-muted font-mono tabular-nums truncate">
                      {item.studentRoll || '—'}
                      {academicInfo ? ` · ${academicInfo}` : ''}
                    </div>
                  </div>
                </div>
                <StatusBadge status={item.status} />
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <ItemTypeBadge itemType={item.type} />
                  {item.submittedAt && (
                    <span className="font-mono tabular-nums text-xs text-ink-muted">
                      {new Date(item.submittedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                  )}
                </div>
                <div className="font-medium text-sm text-ink break-words">
                  {item.title || 'Untitled submission'}
                </div>
                {item.summary && (
                  <p className="text-xs text-ink-muted line-clamp-2">{item.summary}</p>
                )}
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(item.id);
                }}
                className="btn btn-secondary w-full min-h-[44px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Review submission</span>
                <ChevronRight className="w-3.5 h-3.5 text-ink-muted" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Desktop / Tablet Table View */}
      <div className="hidden md:block table-responsive md:max-h-[65vh]">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="sticky top-0 z-raised border-b border-edge bg-surface-sunken text-xs font-semibold text-ink-secondary">
              <th className="py-3.5 px-4" scope="col">
                <button
                  type="button"
                  onClick={() => onToggleSort('studentName')}
                  className="inline-flex items-center gap-1.5 hover:text-ink cursor-pointer"
                >
                  <span>Student</span>
                  {renderSortIcon('studentName', sortField, sortDirection)}
                </button>
              </th>
              <th className="py-3.5 px-4" scope="col">Artifact type</th>
              <th className="py-3.5 px-4" scope="col">Title / summary</th>
              <th className="py-3.5 px-4" scope="col">
                <button
                  type="button"
                  onClick={() => onToggleSort('submittedAt')}
                  className="inline-flex items-center gap-1.5 hover:text-ink cursor-pointer"
                >
                  <span>Submitted</span>
                  {renderSortIcon('submittedAt', sortField, sortDirection)}
                </button>
              </th>
              <th className="py-3.5 px-4" scope="col">
                <button
                  type="button"
                  onClick={() => onToggleSort('status')}
                  className="inline-flex items-center gap-1.5 hover:text-ink cursor-pointer"
                >
                  <span>Status</span>
                  {renderSortIcon('status', sortField, sortDirection)}
                </button>
              </th>
              <th className="py-3.5 px-4 text-right" scope="col">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge">
            {paginatedItems.map((item) => {
              const academicInfo = [
                item.studentBranch || 'IT',
                item.studentYear ? `Year ${item.studentYear}` : null,
                item.studentSection ? `Sec ${item.studentSection}` : null,
              ]
                .filter(Boolean)
                .join(' · ');

              return (
                <tr
                  key={item.id}
                  onClick={() => onSelect(item.id)}
                  className="hover:bg-surface-sunken/70 cursor-pointer transition-colors duration-fast group"
                >
                  {/* Student Info */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-brand-soft text-brand-soft-text flex items-center justify-center font-bold text-sm shrink-0 border border-brand/20">
                        {item.studentName?.charAt(0) || '?'}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-ink truncate group-hover:text-brand transition-colors">
                          {item.studentName || 'Unknown Student'}
                        </div>
                        <div className="text-xs text-ink-muted flex items-center gap-1.5 font-mono tabular-nums">
                          <span>{item.studentRoll || '—'}</span>
                          {academicInfo && <span>· {academicInfo}</span>}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Artifact Type */}
                  <td className="py-3.5 px-4">
                    <ItemTypeBadge itemType={item.type} />
                  </td>

                  {/* Title / Summary */}
                  <td className="py-3.5 px-4 max-w-xs sm:max-w-md">
                    <div className="font-medium text-ink truncate">
                      {item.title || 'Untitled submission'}
                    </div>
                    {item.summary && (
                      <div className="text-xs text-ink-muted truncate mt-0.5">
                        {item.summary}
                      </div>
                    )}
                  </td>

                  {/* Submitted Date */}
                  <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-ink-muted whitespace-nowrap">
                    {item.submittedAt
                      ? new Date(item.submittedAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : '—'}
                  </td>

                  {/* Status */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <StatusBadge status={item.status} />
                  </td>

                  {/* Action */}
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect(item.id);
                      }}
                      className="btn btn-secondary text-xs py-2 px-3 min-h-[44px] inline-flex items-center gap-1 cursor-pointer group-hover:border-brand/40"
                    >
                      <span>Review</span>
                      <ChevronRight className="w-3.5 h-3.5 text-ink-muted group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div className="p-4 border-t border-edge bg-surface-sunken flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-secondary">
          <div className="font-mono tabular-nums">
            Showing <strong className="text-ink">{(currentPage - 1) * pageSize + 1}</strong> to{' '}
            <strong className="text-ink">{Math.min(currentPage * pageSize, filteredCount)}</strong> of{' '}
            <strong className="text-ink">{filteredCount}</strong> entries
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPageChange(Math.max(1, currentPage - 1))}
              disabled={currentPage <= 1}
              className="btn btn-secondary px-3 py-2 text-xs min-h-[44px] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <span className="font-mono tabular-nums px-2 font-semibold">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage >= totalPages}
              className="btn btn-secondary px-3 py-2 text-xs min-h-[44px] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ModerationQueueTable;
