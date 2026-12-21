import React from 'react';
import { RefreshCw, Search, X, AlertCircle, CheckCircle } from 'lucide-react';
import { StatusFilter } from '../types';
import { KineticHeading, MorphFilterBar, type MorphFilterOption } from '@/shared/motion';

export interface ModerationHeaderProps {
  toast: { message: string; type?: 'success' | 'error' } | null;
  loading: boolean;
  searchQuery: string;
  statusFilter: StatusFilter;
  onDismissToast: () => void;
  onRefresh: () => void;
  onSearchChange: (q: string) => void;
  onStatusFilterChange: (status: StatusFilter) => void;
}

const STATUS_FILTER_OPTIONS: MorphFilterOption<StatusFilter>[] = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING_REVIEW', label: 'Pending' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'CHANGES_REQUESTED', label: 'Changes' },
  { id: 'REJECTED', label: 'Rejected' },
];

export const ModerationHeader: React.FC<ModerationHeaderProps> = ({
  toast,
  loading,
  searchQuery,
  statusFilter,
  onDismissToast,
  onRefresh,
  onSearchChange,
  onStatusFilterChange,
}) => {
  return (
    <div className="space-y-4">
      {toast && (
        <div
          className={`fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] right-4 md:bottom-24 md:right-6 z-toast text-xs font-semibold px-4 py-3 rounded-xl shadow-modal animate-fade-in flex items-center gap-2 max-w-[calc(100vw-2rem)] ${
            toast.type === 'error'
              ? 'bg-status-rejected/10 text-status-rejected border border-status-rejected/30'
              : 'bg-surface-inverse text-ink-inverse'
          }`}
          role={toast.type === 'error' ? 'alert' : 'status'}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle className="w-4 h-4 shrink-0 text-success" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={onDismissToast}
            aria-label="Dismiss notification"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center hover:opacity-75 rounded ml-1 text-current cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-edge">
        <KineticHeading
          as="h1"
          kicker="MODERATION · QUEUE CONTROL"
          subtitle="Unified review for intro videos, resumes, certificates, projects, and achievements."
        >
          Moderation queue
        </KineticHeading>
        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="btn btn-secondary min-h-[44px] px-4 inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-brand' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="relative flex-1 max-w-lg">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by student name, roll number, or title..."
            className="input pl-9 pr-10 text-sm w-full min-h-[44px]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="overflow-x-auto overflow-y-hidden pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <MorphFilterBar<StatusFilter>
            options={STATUS_FILTER_OPTIONS}
            value={statusFilter}
            onChange={onStatusFilterChange}
            layoutId="moderation-status-pills"
            ariaLabel="Filter queue by review status"
            className="flex-nowrap"
          />
        </div>
      </div>
    </div>
  );
};
