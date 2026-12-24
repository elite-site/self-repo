import React from 'react';
import { Search, Download, ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
import type { AdminCodeChefStudentItem, AdminCodeChefFilters } from '../types';
import { CountUpNumber } from '@/shared/motion';

interface AdminCodeChefTableProps {
  students: AdminCodeChefStudentItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  loading: boolean;
  filters: AdminCodeChefFilters;
  onFilterChange: (filters: AdminCodeChefFilters) => void;
  onSelectStudent: (studentId: string) => void;
  onExportCsv: () => void;
}

export const AdminCodeChefTable: React.FC<AdminCodeChefTableProps> = ({
  students,
  total,
  page,
  limit,
  totalPages,
  loading,
  filters,
  onFilterChange,
  onSelectStudent,
  onExportCsv,
}) => {
  return (
    <div className="surface rounded-xl border border-edge overflow-hidden shadow-xs space-y-4 p-5">
      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-edge">
        <div>
          <h3 className="font-bold text-base text-ink font-sans">All Students CodeChef Directory</h3>
          <p className="text-xs text-ink-muted font-mono tabular-nums">
            <CountUpNumber value={total} /> total students matched
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExportCsv}
            className="btn btn-secondary text-xs min-h-[44px] px-3.5 py-1.5 flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5 text-brand" />
            <span>Export CSV (Stream)</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
        <div className="relative col-span-2 sm:col-span-1">
          <input
            type="search"
            placeholder="Search student or handle…"
            value={filters.search || ''}
            onChange={(e) => onFilterChange({ ...filters, search: e.target.value, page: 1 })}
            className="input pl-8 pr-2.5 text-xs min-h-[44px] w-full"
          />
          <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        <select
          aria-label="Filter by academic year"
          value={filters.year ?? ''}
          onChange={(e) =>
            onFilterChange({
              ...filters,
              year: e.target.value ? parseInt(e.target.value, 10) : undefined,
              page: 1,
            })
          }
          className="select text-xs min-h-[44px] cursor-pointer"
        >
          <option value="">All Years</option>
          <option value="1">1st Year</option>
          <option value="2">2nd Year</option>
          <option value="3">3rd Year</option>
          <option value="4">4th Year</option>
        </select>

        <select
          aria-label="Filter by section"
          value={filters.section ?? ''}
          onChange={(e) =>
            onFilterChange({
              ...filters,
              section: e.target.value || undefined,
              page: 1,
            })
          }
          className="select text-xs min-h-[44px] cursor-pointer"
        >
          <option value="">All Sections</option>
          <option value="A">Section A</option>
          <option value="B">Section B</option>
          <option value="C">Section C</option>
        </select>

        <select
          aria-label="Filter by star tier"
          value={filters.stars ?? ''}
          onChange={(e) =>
            onFilterChange({
              ...filters,
              stars: e.target.value ? parseInt(e.target.value, 10) : undefined,
              page: 1,
            })
          }
          className="select text-xs min-h-[44px] cursor-pointer"
        >
          <option value="">All Star Tiers</option>
          <option value="1">1 Star</option>
          <option value="2">2 Star</option>
          <option value="3">3 Star</option>
          <option value="4">4 Star+</option>
        </select>

        <select
          aria-label="Filter by sync status"
          value={filters.status ?? ''}
          onChange={(e) =>
            onFilterChange({
              ...filters,
              status: e.target.value || undefined,
              page: 1,
            })
          }
          className="select text-xs min-h-[44px] cursor-pointer"
        >
          <option value="">All Statuses</option>
          <option value="CONNECTED">Connected</option>
          <option value="UNVERIFIED">Unverified</option>
          <option value="STALE">Stale</option>
          <option value="ERROR">Error</option>
          <option value="NOT_CONNECTED">Not Connected</option>
        </select>

        <select
          aria-label="Filter by minimum rating"
          value={filters.minRating ?? ''}
          onChange={(e) =>
            onFilterChange({
              ...filters,
              minRating: e.target.value ? parseInt(e.target.value, 10) : undefined,
              page: 1,
            })
          }
          className="select text-xs min-h-[44px] cursor-pointer"
        >
          <option value="">Any Rating</option>
          <option value="1200">1200+</option>
          <option value="1400">1400+</option>
          <option value="1600">1600+</option>
          <option value="1800">1800+</option>
          <option value="2000">2000+</option>
        </select>

        <select
          aria-label="Filter by contests"
          value={filters.hasContests ? 'yes' : ''}
          onChange={(e) =>
            onFilterChange({
              ...filters,
              hasContests: e.target.value === 'yes' ? true : undefined,
              page: 1,
            })
          }
          className="select text-xs min-h-[44px] cursor-pointer"
        >
          <option value="">All (Contests)</option>
          <option value="yes">Only With Contests</option>
        </select>

        <select
          aria-label="Filter by recent activity"
          value={filters.activeWindow ?? ''}
          onChange={(e) =>
            onFilterChange({
              ...filters,
              activeWindow: (e.target.value as '7d' | '30d') || undefined,
              page: 1,
            })
          }
          className="select text-xs min-h-[44px] cursor-pointer"
        >
          <option value="">All Time</option>
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
        </select>

        <select
          aria-label="Sort CodeChef students"
          value={filters.sortBy ?? 'rollNo'}
          onChange={(e) =>
            onFilterChange({
              ...filters,
              sortBy: (e.target.value as AdminCodeChefFilters['sortBy']) || 'rollNo',
              page: 1,
            })
          }
          className="select text-xs min-h-[44px] cursor-pointer"
        >
          <option value="rollNo">Sort: Roll No</option>
          <option value="rating">Sort: Top Rating</option>
          <option value="solved">Sort: Most Solved</option>
          <option value="contests">Sort: Most Contests</option>
          <option value="streak">Sort: Best Streak</option>
        </select>
      </div>

      {/* Table Container - Strict horizontal container scrolling */}
      <div className="table-responsive max-h-[65vh]">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="sticky top-0 z-raised border-b border-edge bg-surface-sunken text-xs font-semibold text-ink-secondary">
              <th className="py-3 px-4" scope="col">Student</th>
              <th className="py-3 px-4" scope="col">Class</th>
              <th className="py-3 px-4" scope="col">CodeChef Handle</th>
              <th className="py-3 px-4 text-center" scope="col">Stars</th>
              <th className="py-3 px-4 text-right" scope="col">Rating</th>
              <th className="py-3 px-4 text-right" scope="col">Solved</th>
              <th className="py-3 px-4 text-right" scope="col">Contests</th>
              <th className="py-3 px-4 text-center" scope="col">Status</th>
              <th className="py-3 px-4 text-right" scope="col">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge">
            {loading ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-ink-muted">
                  <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  Loading CodeChef directory...
                </td>
              </tr>
            ) : students.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-ink-muted">
                  No students matched your search criteria.
                </td>
              </tr>
            ) : (
              students.map((st) => (
                <tr
                  key={st.id}
                  onClick={() => onSelectStudent(st.studentId || st.id)}
                  className="hover:bg-brand-soft/40 cursor-pointer transition-colors group"
                >
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-ink group-hover:text-brand transition-colors text-sm">
                      {st.name}
                    </div>
                    <div className="text-ink-muted font-mono tabular-nums text-xs">{st.rollNo}</div>
                  </td>
                  <td className="py-3.5 px-4 text-ink-secondary whitespace-nowrap text-xs font-mono tabular-nums">
                    Year {st.year} · Sec {st.section}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs">
                    {st.handle ? (
                      <span className="text-brand font-semibold">@{st.handle}</span>
                    ) : (
                      <span className="text-ink-muted italic">Not linked</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono tabular-nums">
                    {st.stars ? (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-status-pending/10 text-status-pending border border-status-pending/20">
                        {st.stars}★
                      </span>
                    ) : (
                      <span className="text-ink-muted">—</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-ink tabular-nums">
                    {st.currentRating ?? '—'}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-ink-secondary tabular-nums">
                    {st.totalSolved ?? 0}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-ink-muted tabular-nums">
                    {st.totalContests ?? 0}
                  </td>
                  <td className="py-3.5 px-4 text-center whitespace-nowrap">
                    {st.verified ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-status-approved/10 text-status-approved border border-status-approved/20">
                        <ShieldCheck className="w-3 h-3" /> Verified
                      </span>
                    ) : st.status === 'CONNECTED' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-soft text-brand-soft-text border border-brand/20">
                        Connected
                      </span>
                    ) : st.status === 'UNVERIFIED' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-status-pending/10 text-status-pending border border-status-pending/20">
                        Unverified
                      </span>
                    ) : st.status === 'ERROR' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-status-rejected/10 text-status-rejected border border-status-rejected/20">
                        Error
                      </span>
                    ) : (
                      <span className="text-ink-muted text-xs">—</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectStudent(st.studentId || st.id);
                      }}
                      className="btn btn-secondary text-xs px-3 py-1.5 min-h-[44px] cursor-pointer shadow-2xs hover:border-brand/40"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-edge text-xs text-ink-secondary">
        <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
          <span>
            Showing <strong className="text-ink">{total === 0 ? 0 : (page - 1) * limit + 1}</strong> to{' '}
            <strong className="text-ink">{Math.min(page * limit, total)}</strong> of{' '}
            <strong className="text-ink">{total}</strong>
          </span>
          <select
            aria-label="Rows per page"
            value={limit}
            onChange={(e) => onFilterChange({ ...filters, limit: Number(e.target.value), page: 1 })}
            className="rounded-lg border border-edge bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-brand focus:outline-none"
          >
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onFilterChange({ ...filters, page: page - 1 })}
            className="btn btn-secondary min-h-[44px] px-3 inline-flex items-center gap-1 text-xs disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <span className="font-mono tabular-nums px-2 font-semibold">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onFilterChange({ ...filters, page: page + 1 })}
            className="btn btn-secondary min-h-[44px] px-3 inline-flex items-center gap-1 text-xs disabled:opacity-40 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminCodeChefTable;
