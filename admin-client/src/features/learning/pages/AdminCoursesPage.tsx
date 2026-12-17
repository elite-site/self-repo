import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  BookOpen,
  CheckCircle,
  Edit3,
  BarChart2,
  Users,
  Trash2,
  Search,
  ChevronLeft,
  ChevronRight,
  Table2,
  LayoutGrid,
} from 'lucide-react';
import { CourseTable } from '../components/CourseTable';
import { CourseFormModal } from '../components/CourseFormModal';
import { useAdminCoursesQuery, useCreateCourseMutation, useDeleteCourseMutation } from '../hooks/useAdminCourses';
import { AdminCourseItem, CourseStatus } from '../types';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymGrid';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryGrid';
import {
  BentoCard,
  CountUpNumber,
  KineticHeading,
  ViewModeMorph,
  ViewModeStage,
} from '@/shared/motion';

type CoursesViewMode = 'table' | 'grid';

const statusBadge = (s: CourseStatus) => {
  if (s === 'PUBLISHED') return <span className="badge badge-approved">Published</span>;
  if (s === 'ARCHIVED') return <span className="badge badge-rejected">Archived</span>;
  return <span className="badge badge-draft">Draft</span>;
};

export const AdminCoursesPage: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<CoursesViewMode>('table');

  const { data, isLoading, error, refetch } = useAdminCoursesQuery({ search: search.trim() || undefined, page, limit: 10 });
  const createMutation = useCreateCourseMutation();
  const deleteMutation = useDeleteCourseMutation();

  const handleCreate = async (payload: Partial<AdminCourseItem>) => {
    try {
      await createMutation.mutateAsync(payload);
      setModalOpen(false);
    } catch (err) {
      console.error('Failed to create course', err);
    }
  };

  const handleDelete = async (course: AdminCourseItem) => {
    if (window.confirm(`Are you sure you want to delete "${course.title}"?`)) {
      try {
        await deleteMutation.mutateAsync(course.id);
      } catch (err) {
        console.error('Failed to delete course', err);
      }
    }
  };

  const courses = data?.courses ?? [];
  const totalPages = data?.pagination?.totalPages ?? 1;
  const publishedCount = courses.filter((c) => c.status === 'PUBLISHED').length;
  const draftCount = courses.filter((c) => c.status === 'DRAFT').length;
  const totalEnrollments = courses.reduce((sum, c) => sum + (c.enrollmentCount ?? 0), 0);
  const errorMessage = error instanceof Error ? error.message : 'Failed to load courses. Please try again.';

  return (
    <div className="space-y-8">
      {/* 1. ASYMMETRICAL TOP SECTION */}
      <AsymGrid>
        <AsymFeatured cols={8}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-3 border-b border-edge">
            <KineticHeading
              kicker="LEARNING HUB"
              subtitle="Manage courses, curricula, video lessons, quizzes, and assignment enrollments."
            >
              LearningHub Courses
            </KineticHeading>
            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
              <ViewModeMorph
                mode={viewMode}
                onModeChange={setViewMode}
                ariaLabel="Courses view mode"
                options={[
                  { id: 'table', label: 'Table', icon: <Table2 className="w-3.5 h-3.5" /> },
                  { id: 'grid', label: 'Cards', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
                ]}
              />
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="btn btn-primary text-xs sm:text-sm min-h-[44px] px-4 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Create Course</span>
              </button>
            </div>
          </div>

          {/* Quick Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-1">
            <BentoCard className="p-4">
              <span className="text-xs text-ink-muted block font-medium">Published Courses</span>
              <CountUpNumber
                value={publishedCount}
                className="mt-1 block text-2xl font-bold text-status-approved"
              />
            </BentoCard>
            <BentoCard className="p-4">
              <span className="text-xs text-ink-muted block font-medium">Draft Curricula</span>
              <CountUpNumber
                value={draftCount}
                className="mt-1 block text-2xl font-bold text-ink"
              />
            </BentoCard>
            <BentoCard className="p-4 col-span-2 sm:col-span-1">
              <span className="text-xs text-ink-muted block font-medium">Active Enrollments</span>
              <CountUpNumber
                value={totalEnrollments}
                className="mt-1 block text-2xl font-bold text-brand"
              />
            </BentoCard>
          </div>
        </AsymFeatured>

        <AsymSide cols={4}>
          <AsymAccent className="flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-brand text-on-primary shadow-xs">
                  <BookOpen size={13} />
                  Syllabus Operations
                </span>
                <span className="text-xs font-mono font-semibold text-brand-soft-text tabular-nums">
                  <CountUpNumber value={courses.length} /> Active
                </span>
              </div>
              <h2 className="text-base font-bold text-ink">Self-Paced Engineering Modules</h2>
              <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                Courses support direct Google Drive video streaming, YouTube playlists, lesson completion tracking, and automated quizzes.
              </p>
              <div className="mt-4 pt-3 border-t border-brand/20 grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-[11px]">Enrolled Students</span>
                  <CountUpNumber
                    value={totalEnrollments}
                    className="font-bold text-ink text-sm"
                  />
                </div>
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-[11px]">Catalog Status</span>
                  <span className="font-bold text-status-approved text-sm">Live</span>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-ink-muted">
              <CheckCircle size={14} className="text-brand shrink-0" />
              <span>Full curriculum analytics synchronized</span>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. TABLE / CARDS CONTENT */}
      {isLoading ? (
        <div className="p-12 text-center text-xs text-ink-muted">
          <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          Loading courses...
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center p-12 surface rounded-xl border border-edge text-center gap-3" role="alert">
          <p className="text-xs text-status-rejected font-medium">{errorMessage}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="btn btn-secondary min-h-[44px] px-4 text-xs cursor-pointer shadow-xs"
          >
            Retry
          </button>
        </div>
      ) : (
        <ViewModeStage modeKey={viewMode}>
          {viewMode === 'table' ? (
            <CourseTable
              courses={courses}
              search={search}
              onSearchChange={(s) => { setSearch(s); setPage(1); }}
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              onEdit={(c) => navigate(`/admin/learning/courses/${c.id}/edit`)}
              onReports={(c) => navigate(`/admin/learning/courses/${c.id}/reports`)}
              onEnrollments={(c) => navigate(`/admin/learning/courses/${c.id}/enrollments`)}
              onDelete={handleDelete}
            />
          ) : (
            <div className="space-y-4">
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-3 h-4 w-4 text-ink-muted" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Search courses..."
                  className="input pl-9 text-sm min-h-[44px]"
                  aria-label="Search courses"
                />
              </div>

              {courses.length === 0 ? (
                <div className="surface rounded-xl border border-edge p-10 text-center text-sm text-ink-muted">
                  No courses found.
                </div>
              ) : (
                <MasonryGrid cols={3}>
                  {courses.map((course) => (
                    <MasonryItem key={course.id}>
                      <BentoCard className="flex flex-col justify-between gap-4">
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                              {course.category || 'General'} • {course.level || '—'}
                            </span>
                            {statusBadge(course.status)}
                          </div>
                          <div>
                            <h3 className="font-ui text-base font-bold text-ink leading-snug">
                              {course.title || 'Untitled Course'}
                            </h3>
                            <p className="mt-1 font-mono text-[11px] text-ink-muted truncate">
                              {course.slug}
                            </p>
                          </div>
                          {course.description ? (
                            <p className="text-xs text-ink-secondary line-clamp-2 leading-relaxed">
                              {course.description}
                            </p>
                          ) : null}
                          <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-sunken p-2.5 text-center">
                            <div>
                              <span className="block text-[10px] uppercase text-ink-muted">Lessons</span>
                              <span className="font-mono text-sm font-bold text-ink tabular-nums">
                                {course.lessonCount ?? 0}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[10px] uppercase text-ink-muted">Enrolled</span>
                              <span className="font-mono text-sm font-bold text-ink tabular-nums">
                                {course.enrollmentCount ?? 0}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[10px] uppercase text-ink-muted">Mode</span>
                              <span className="text-xs font-semibold text-ink">
                                {course.enrolment === 'ASSIGNED_ONLY' ? 'Assigned' : 'Open'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div
                          className="flex flex-wrap items-center gap-1.5 border-t border-edge pt-3"
                          role="group"
                          aria-label={`Actions for ${course.title}`}
                        >
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/learning/courses/${course.id}/edit`)}
                            className="btn btn-secondary min-h-[44px] flex-1 px-2.5 text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                            aria-label={`Edit ${course.title}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/learning/courses/${course.id}/reports`)}
                            className="btn btn-ghost min-h-[44px] px-2.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                            aria-label={`Reports for ${course.title}`}
                          >
                            <BarChart2 className="w-3.5 h-3.5" />
                            <span>Reports</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/learning/courses/${course.id}/enrollments`)}
                            className="btn btn-ghost min-h-[44px] px-2.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                            aria-label={`Enrollments for ${course.title}`}
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>Enrollments</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(course)}
                            className="btn btn-ghost min-h-[44px] min-w-[44px] px-2 text-xs text-status-rejected hover:bg-status-bg-rejected inline-flex items-center justify-center cursor-pointer"
                            aria-label={`Delete ${course.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </BentoCard>
                    </MasonryItem>
                  ))}
                </MasonryGrid>
              )}

              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-edge pt-3">
                  <span className="text-xs font-mono tabular-nums text-ink-muted">
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPage(page - 1)}
                      disabled={page <= 1}
                      className="btn btn-secondary min-h-[44px] min-w-[44px] px-3 text-xs disabled:opacity-50"
                      aria-label="Previous Page"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPage(page + 1)}
                      disabled={page >= totalPages}
                      className="btn btn-secondary min-h-[44px] min-w-[44px] px-3 text-xs disabled:opacity-50"
                      aria-label="Next Page"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </ViewModeStage>
      )}

      <CourseFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreate}
        isSubmitting={createMutation.isPending}
      />
    </div>
  );
};

export default AdminCoursesPage;
