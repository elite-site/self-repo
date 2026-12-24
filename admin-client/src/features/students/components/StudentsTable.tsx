import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Eye,
  Clapperboard,
  Clock,
  FileSpreadsheet,
  Video,
  CheckCircle,
  X,
  Table2,
  LayoutGrid,
} from 'lucide-react';
import { Student } from '@/types';
import { useOptionalAuth } from '@/context/AuthContext';
import { canExportRoster } from '@/shared/lib/roles';
import { useStudents } from '../hooks/useStudents';
import { formatDateTime } from '@/shared/utils/formatDate';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymGrid';
import {
  BentoCard,
  CountUpNumber,
  KineticHeading,
  MorphFilterBar,
  ViewModeMorph,
  ViewModeStage,
  type MorphFilterOption,
  type ViewModeOption,
} from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';

interface StudentsTableProps {
  activeEventId: string;
  onSelectStudent: (studentId: string) => void;
}

type RosterViewMode = 'table' | 'grid';
type YearFilterValue = '' | '1' | '2' | '3' | '4';
type UploadFilterValue = '' | 'yes' | 'no';

const YEAR_OPTIONS: MorphFilterOption<YearFilterValue>[] = [
  { id: '', label: 'All Years' },
  { id: '1', label: '1st Yr' },
  { id: '2', label: '2nd Yr' },
  { id: '3', label: '3rd Yr' },
  { id: '4', label: '4th Yr' },
];

const UPLOAD_OPTIONS: MorphFilterOption<UploadFilterValue>[] = [
  { id: '', label: 'All Status' },
  { id: 'yes', label: 'Has Video' },
  { id: 'no', label: 'Pending' },
];

const VIEW_MODE_OPTIONS: ViewModeOption<RosterViewMode>[] = [
  { id: 'table', label: 'Table', icon: <Table2 className="w-3.5 h-3.5" /> },
  { id: 'grid', label: 'Cards', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
];

function formatTime(iso: string | null | undefined): string {
  return formatDateTime(iso);
}

function studentYearLabel(year: number): string {
  return ['', '1st', '2nd', '3rd', '4th'][year] || `${year}th`;
}

function normalizeYearFilter(val: string | null): YearFilterValue {
  if (val === '1' || val === '2' || val === '3' || val === '4') return val;
  return '';
}

function normalizeUploadFilter(val: string | null): UploadFilterValue {
  if (val === 'yes' || val === 'no') return val;
  return '';
}

function submissionBadgeClass(status: string): string {
  if (status === 'APPROVED') return 'badge-approved';
  if (status === 'CHANGES_REQUESTED') return 'badge-pending';
  if (status === 'REJECTED') return 'badge-rejected';
  return 'badge-review';
}

export const StudentsTable: React.FC<StudentsTableProps> = ({
  activeEventId,
  onSelectStudent,
}) => {
  const [searchParams] = useSearchParams();
  const shouldReduce = useReducedMotion();
  const auth = useOptionalAuth();
  const allowExport = canExportRoster(auth?.user?.role);

  const initialUploaded = normalizeUploadFilter(
    searchParams.get('uploaded') || (searchParams.get('filter') === 'active' ? 'yes' : ''),
  );
  const initialYear = normalizeYearFilter(searchParams.get('year'));
  const initialSection = searchParams.get('section') || '';
  const initialSearch = searchParams.get('search') || '';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const [yearFilter, setYearFilter] = useState<YearFilterValue>(initialYear);
  const [sectionFilter, setSectionFilter] = useState<string>(initialSection);
  const [uploadedFilter, setUploadedFilter] = useState<UploadFilterValue>(initialUploaded);
  const [viewMode, setViewMode] = useState<RosterViewMode>('table');

  const { data, loading, refreshing, error, refetch, exportUrl } = useStudents({
    eventId: activeEventId,
    page,
    search: appliedSearch,
    year: yearFilter,
    section: sectionFilter,
    uploaded: uploadedFilter,
  });

  useEffect(() => {
    const uploaded = normalizeUploadFilter(
      searchParams.get('uploaded') || (searchParams.get('filter') === 'active' ? 'yes' : ''),
    );
    const year = normalizeYearFilter(searchParams.get('year'));
    const section = searchParams.get('section') || '';
    const q = searchParams.get('search') || '';

    setUploadedFilter(uploaded);
    setYearFilter(year);
    setSectionFilter(section);
    setSearch(q);
    setAppliedSearch(q);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== appliedSearch) {
        setPage(1);
        setAppliedSearch(search);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [search, appliedSearch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(search);
  };

  const handleView = (student: Student) => {
    onSelectStudent(student.id || student.rollNo);
  };

  const uploadedCount = data?.data.filter((s) => s.hasUploaded).length ?? 0;
  const totalCount = data?.pagination?.total ?? 0;
  const currentTotal = data?.data.length ?? 0;
  const uploadPercentage = totalCount > 0 ? Math.round((uploadedCount / Math.max(1, currentTotal)) * 100) : 0;

  return (
    <div className="space-y-8 text-left">
      {/* 1. TOP ASYMMETRICAL ROSTER HERO */}
      <AsymGrid>
        <AsymFeatured cols={8}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-edge">
            <KineticHeading
              as="h1"
              kicker="ROSTER · DIRECTORY"
              subtitle="Roster imported from the department sheet, with introduction-video status and moderation response."
            >
              All students
            </KineticHeading>

            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
              <button
                type="button"
                onClick={() => void refetch()}
                className="btn btn-secondary min-h-[44px] px-4 inline-flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw size={15} strokeWidth={1.75} className={loading || refreshing ? 'animate-spin text-brand' : ''} aria-hidden="true" />
                <span>Refresh</span>
              </button>

              {allowExport && (
                <button
                  type="button"
                  onClick={() => window.open(exportUrl, '_blank')}
                  className="btn btn-primary min-h-[44px] px-4 inline-flex items-center gap-2 cursor-pointer"
                  title="Download the full student roster as an Excel (.xlsx) file"
                >
                  <FileSpreadsheet size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Export roster</span>
                </button>
              )}
            </div>
          </div>

          {/* Quick Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-1">
            <BentoCard className="p-4 rounded-xl">
              <span className="text-xs text-ink-muted block font-medium">Total In Directory</span>
              <span className="mt-1 block text-2xl font-mono font-bold text-ink tabular-nums">
                <CountUpNumber value={totalCount} />
              </span>
            </BentoCard>
            <BentoCard className="p-4 rounded-xl">
              <span className="text-xs text-ink-muted block font-medium">Videos Uploaded</span>
              <span className="mt-1 block text-2xl font-mono font-bold text-status-approved tabular-nums">
                <CountUpNumber value={uploadedCount} />
              </span>
            </BentoCard>
            <BentoCard className="p-4 rounded-xl col-span-2 sm:col-span-1">
              <span className="text-xs text-ink-muted block font-medium">Current Page</span>
              <span className="mt-1 block text-2xl font-mono font-bold text-ink tabular-nums">
                <CountUpNumber value={page} /> / {data?.pagination.totalPages || 1}
              </span>
            </BentoCard>
          </div>
        </AsymFeatured>

        <AsymSide cols={4}>
          <AsymAccent className="flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-brand text-on-primary">
                  <Video size={13} />
                  Submission Turnout
                </span>
                <span className="text-xs font-mono tabular-nums font-bold text-brand-soft-text">
                  <CountUpNumber value={uploadedCount} /> on page
                </span>
              </div>
              <h2 className="font-display text-base font-bold text-ink">Introduction Video Tracking</h2>
              <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                Track compliance across academic sections. Students with missing videos can be nudged via batch announcement.
              </p>
              <div className="mt-4 pt-3 border-t border-brand/20">
                <div className="flex items-center justify-between text-xs font-medium mb-1.5">
                  <span className="text-ink-secondary">Page Yield Ratio</span>
                  <span className="font-mono tabular-nums font-bold text-ink">
                    <CountUpNumber value={uploadPercentage} suffix="%" />
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface/60 overflow-hidden">
                  <motion.div
                    initial={shouldReduce ? false : { scaleX: 0 }}
                    animate={{ scaleX: Math.min(1, Math.max(0, uploadPercentage / 100)) }}
                    transition={
                      shouldReduce
                        ? { duration: 0 }
                        : { duration: MOTION_DURATIONS.moderate, ease: MOTION_EASINGS.snappy }
                    }
                    style={{ transformOrigin: 'left center' }}
                    className="h-full w-full bg-brand rounded-full"
                  />
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-ink-muted">
              <CheckCircle size={14} className="text-brand shrink-0" />
              <span>Real-time academic sheet sync</span>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. SEARCH, COHORT/STATUS MORPH PILLS & VIEW MODE TOGGLE */}
      <div className="surface p-4 rounded-xl border border-edge space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name or roll number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-9 pr-10 text-sm min-h-[44px] w-full"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setAppliedSearch('');
                  setPage(1);
                }}
                className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </form>

          <div className="flex flex-wrap items-center gap-2.5 justify-between lg:justify-end">
            <select
              aria-label="Filter by section"
              value={sectionFilter}
              onChange={(e) => { setSectionFilter(e.target.value); setPage(1); }}
              className="select text-sm min-h-[44px] cursor-pointer"
            >
              <option value="">All Sections</option>
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </select>

            <ViewModeMorph<RosterViewMode>
              mode={viewMode}
              onModeChange={setViewMode}
              options={VIEW_MODE_OPTIONS}
              layoutId="students-view-mode"
              ariaLabel="Roster view mode"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-edge">
          <MorphFilterBar<YearFilterValue>
            options={YEAR_OPTIONS}
            value={yearFilter}
            onChange={(val) => {
              setYearFilter(val);
              setPage(1);
            }}
            layoutId="students-year-pills"
            ariaLabel="Filter by cohort year"
          />

          <MorphFilterBar<UploadFilterValue>
            options={UPLOAD_OPTIONS}
            value={uploadedFilter}
            onChange={(val) => {
              setUploadedFilter(val);
              setPage(1);
            }}
            layoutId="students-upload-pills"
            ariaLabel="Filter by upload status"
          />
        </div>
      </div>

      {/* 3. ROSTER STAGE (Table <-> Cards Layout Projection) */}
      <div className="surface rounded-xl border border-edge shadow-xs overflow-hidden">
        {loading ? (
          <>
            <span className="sr-only" role="status">
              Loading the student roster
            </span>
            <div className="space-y-3 p-5" aria-busy="true">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="skeleton h-4 w-40" />
                  <div className="skeleton h-4 w-24" />
                  <div className="skeleton h-4 w-20" />
                  <div className="skeleton h-4 flex-1" />
                </div>
              ))}
            </div>
          </>
        ) : error ? (
          <div className="space-y-2 p-16 text-center" role="alert">
            <p className="font-display text-lg font-bold text-ink">Couldn’t load the student roster</p>
            <p className="text-xs sm:text-sm text-ink-secondary">{error}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="btn btn-secondary min-h-[44px] text-xs mt-3 inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw size={13} aria-hidden="true" /> Retry
            </button>
          </div>
        ) : !data || data.data.length === 0 ? (
          <div className="space-y-2 p-16 text-center">
            <p className="font-display text-lg font-bold text-ink">No students match these filters</p>
            <p className="text-xs sm:text-sm text-ink-secondary">
              Try a different name, section, year or upload status.
            </p>
          </div>
        ) : (
          <ViewModeStage modeKey={viewMode}>
            {viewMode === 'table' ? (
              <div className="table-responsive max-h-[70vh] overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm" aria-label="Students">
                  <thead>
                    <tr className="sticky top-0 z-raised border-b border-edge bg-surface-sunken text-xs font-semibold text-ink-secondary">
                      <th className="py-3.5 px-5" scope="col">Student</th>
                      <th className="py-3.5 px-4" scope="col">Roll Number</th>
                      <th className="py-3.5 px-4" scope="col">Year &amp; Section</th>
                      <th className="py-3.5 px-4" scope="col">Upload Time</th>
                      <th className="py-3.5 px-4" scope="col">Video</th>
                      <th className="py-3.5 px-4" scope="col">Feedback</th>
                      <th className="py-3.5 px-5 text-right" scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-edge">
                    {data.data.map((student) => {
                      const hasVideo = student.hasUploaded;
                      const submittedAt = student.submission?.submittedAt;
                      const submissionStatus = student.submission?.status;
                      const rowId = student.id || student.rollNo;

                      return (
                        <tr
                          key={rowId}
                          onClick={() => handleView(student)}
                          className="hover:bg-surface-sunken/70 cursor-pointer transition-colors duration-fast group"
                        >
                          {/* Name */}
                          <td className="py-3.5 px-5">
                            <div
                              className="flex items-center gap-3"
                              style={{ viewTransitionName: `student-identity-${rowId}` } as React.CSSProperties}
                            >
                              <div className="w-8 h-8 rounded-full bg-brand-soft text-brand-soft-text flex items-center justify-center font-bold text-xs shrink-0 border border-brand/20">
                                {student.name?.charAt(0) || '?'}
                              </div>
                              <span className="font-semibold text-ink group-hover:text-brand transition-colors">
                                {student.name}
                              </span>
                            </div>
                          </td>

                          {/* Roll Number */}
                          <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-ink-secondary">
                            {student.rollNo}
                          </td>

                          {/* Year & Section */}
                          <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-ink-secondary whitespace-nowrap">
                            {studentYearLabel(student.year)} Year · Sec {student.section}
                          </td>

                          {/* Upload Time */}
                          <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-ink-muted whitespace-nowrap">
                            {submittedAt ? (
                              <span className="inline-flex items-center gap-1">
                                <Clock size={12} className="shrink-0" />
                                {formatTime(submittedAt)}
                              </span>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </td>

                          {/* Video Status */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {hasVideo ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-status-approved/10 text-status-approved border border-status-approved/20">
                                <Clapperboard size={12} />
                                Uploaded
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-surface-sunken text-ink-muted border border-edge">
                                Pending
                              </span>
                            )}
                          </td>

                          {/* Status / Feedback */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {submissionStatus ? (
                              <span className={`badge ${submissionBadgeClass(submissionStatus)}`}>
                                {submissionStatus}
                              </span>
                            ) : (
                              <span className="text-xs text-ink-muted">—</span>
                            )}
                          </td>

                          {/* Action */}
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleView(student);
                              }}
                              className="btn btn-secondary text-xs py-2 px-3 min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer group-hover:border-brand/40"
                            >
                              <Eye size={13} className="text-ink-muted group-hover:text-brand" />
                              <span>View Profile</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.data.map((student) => {
                  const hasVideo = student.hasUploaded;
                  const submittedAt = student.submission?.submittedAt;
                  const submissionStatus = student.submission?.status;
                  const rowId = student.id || student.rollNo;

                  return (
                    <BentoCard
                      key={rowId}
                      onClick={() => handleView(student)}
                      className="p-4 rounded-xl flex flex-col justify-between gap-3 hover:border-brand/40"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className="flex items-center gap-3 min-w-0"
                          style={{ viewTransitionName: `student-identity-${rowId}` } as React.CSSProperties}
                        >
                          <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand-soft-text flex items-center justify-center font-display font-bold text-sm shrink-0 border border-brand/20">
                            {student.name?.charAt(0) || '?'}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-semibold text-sm text-ink truncate">{student.name}</h3>
                            <p className="font-mono tabular-nums text-xs text-ink-muted">
                              {student.rollNo} · {studentYearLabel(student.year)} Yr Sec {student.section}
                            </p>
                          </div>
                        </div>

                        {submissionStatus && (
                          <span className={`badge shrink-0 ${submissionBadgeClass(submissionStatus)}`}>
                            {submissionStatus}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-edge text-xs">
                        {hasVideo ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-status-approved/10 text-status-approved border border-status-approved/20">
                            <Clapperboard size={12} />
                            Uploaded
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-surface-sunken text-ink-muted border border-edge">
                            Pending
                          </span>
                        )}

                        <span className="font-mono tabular-nums text-ink-muted truncate">
                          {submittedAt ? formatTime(submittedAt) : 'Not uploaded'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleView(student);
                        }}
                        className="btn btn-secondary w-full min-h-[44px] text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye size={13} className="text-brand" />
                        <span>View Profile</span>
                      </button>
                    </BentoCard>
                  );
                })}
              </div>
            )}
          </ViewModeStage>
        )}

        {/* 4. CLEAN PAGINATION CONTROLS */}
        {data && data.pagination.totalPages > 1 && (
          <div className="p-4 border-t border-edge bg-surface-sunken flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-secondary">
            <div className="font-mono tabular-nums">
              Showing <strong className="text-ink">{(page - 1) * 25 + 1}</strong> to{' '}
              <strong className="text-ink">{Math.min(page * 25, data.pagination.total)}</strong> of{' '}
              <strong className="text-ink">{data.pagination.total}</strong> students
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="btn btn-secondary px-3 py-2 text-xs min-h-[44px] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <span className="font-mono tabular-nums px-2 font-semibold">
                Page {page} of {data.pagination.totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(data.pagination.totalPages, p + 1))}
                disabled={page >= data.pagination.totalPages}
                className="btn btn-secondary px-3 py-2 text-xs min-h-[44px] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentsTable;
