import React, { useEffect } from 'react';
import { Search, SlidersHorizontal, Users } from 'lucide-react';
import { StudentSession } from '@/shared/types';
import { Navbar } from '@/shared/layout/Navbar';
import { FooterReveal } from '@/shared/layout/FooterReveal';
import { Card } from '@/shared/ui/Card';
import { Modal } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { Skeleton, SkeletonAvatar } from '@/shared/ui/Skeleton';
import { EmptyState } from '@/shared/ui/EmptyState';
import { ErrorState } from '@/shared/ui/ErrorState';
import { AsymGrid, AsymFeatured, AsymSide } from '@/shared/layout/AsymLayout';
import { useDirectory } from '../hooks/useDirectory';
import { FilterControls, DirectoryStudentCard, DirectoryPagination } from '../components';

interface StudentDirectoryProps {
  session?: StudentSession | null;
  onLogout?: () => void;
}

export const StudentDirectoryPage: React.FC<StudentDirectoryProps> = ({ session, onLogout }) => {
  const {
    students,
    loading,
    failed,
    search,
    setSearch,
    yearFilter,
    updateYearFilter,
    sectionFilter,
    updateSectionFilter,
    skillFilter,
    updateSkillFilter,
    availableSkills,
    statusFilter,
    updateStatusFilter,
    page,
    setPage,
    total,
    totalPages,
    filtersOpen,
    setFiltersOpen,
    resetFilters,
    retry,
  } = useDirectory();

  useEffect(() => {
    document.title = 'Student Directory — ELITE Portal';
  }, []);

  const hasActiveFilters =
    Boolean(search) ||
    yearFilter !== 'ALL' ||
    sectionFilter !== 'ALL' ||
    Boolean(skillFilter) ||
    statusFilter !== 'ALL';

  return (
    <div className="flex min-h-[100dvh] flex-col bg-surface-canvas text-ink">
      <Navbar session={session} onLogout={onLogout} />

      <main className="flex-1 py-10 sm:py-14">
        <div className="mx-auto max-w-canvas space-y-10 px-6 sm:px-10">
          {/* Asymmetrical Directory Header */}
          <AsymGrid>
            <AsymFeatured cols="8">
              <header className="space-y-4">
                <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-ink sm:text-5xl">
                  Student Directory
                </h1>
                <p className="max-w-2xl text-body-md text-ink-secondary sm:text-body-lg">
                  Explore verified portfolios across all academic years. Filter by batch, section, or core technical stack.
                </p>

                <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                  <div className="relative min-w-0 flex-1">
                    <label htmlFor="search-input" className="sr-only">
                      Search directory
                    </label>
                    <Search
                      size={18}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
                      aria-hidden="true"
                    />
                    <input
                      id="search-input"
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search by name, roll number, or skill…"
                      className="input min-h-[44px] rounded-xl pl-10 text-sm sm:text-base"
                    />
                  </div>
                  <Button
                    variant="secondary"
                    className="min-h-[44px] min-w-[44px] rounded-xl px-4 lg:hidden"
                    onClick={() => setFiltersOpen(true)}
                    icon={SlidersHorizontal}
                    aria-label="Open filter options"
                  >
                    Filters
                  </Button>
                </div>
              </header>
            </AsymFeatured>

            <AsymSide cols="4">
              <div className="flex h-full flex-col justify-between rounded-2xl border border-edge bg-surface p-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-ink-muted">
                      DIRECTORY INDEX
                    </span>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="min-h-[32px] text-label-xs font-semibold text-ink-brand hover:underline cursor-pointer"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>
                  <p className="font-display text-2xl font-bold tabular-nums text-ink">
                    {loading ? 'Searching…' : `${total.toLocaleString()} students`}
                  </p>
                  <p className="text-body-xs leading-relaxed text-ink-secondary">
                    Connect with peers, find hackathon teammates, and inspect verified proof of work.
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-edge pt-3 font-mono text-xs tabular-nums text-ink-muted">
                  <span>Showing {students.length} of {total}</span>
                  <span className="font-semibold text-ink-brand">
                    Page {page} / {totalPages || 1}
                  </span>
                </div>
              </div>
            </AsymSide>
          </AsymGrid>

          {/* Main Directory Body */}
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <aside className="hidden lg:col-span-4 lg:block">
              <Card className="sticky top-24 space-y-5 rounded-2xl border border-edge bg-surface p-6">
                <div className="flex items-center justify-between border-b border-edge pb-3">
                  <h2 className="font-display text-lg font-bold text-ink">Filters</h2>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="text-label-sm font-semibold text-ink-brand hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <FilterControls
                  idPrefix="desktop"
                  yearFilter={yearFilter}
                  setYearFilter={updateYearFilter}
                  sectionFilter={sectionFilter}
                  setSectionFilter={updateSectionFilter}
                  skillFilter={skillFilter}
                  setSkillFilter={updateSkillFilter}
                  statusFilter={statusFilter}
                  setStatusFilter={updateStatusFilter}
                  availableSkills={availableSkills}
                />
              </Card>
            </aside>

            <section className="lg:col-span-8" aria-label="Student results">
              <div className="mb-4 flex items-center justify-between text-label-md text-ink-secondary">
                <span className="font-mono text-xs tabular-nums">
                  {loading ? 'Searching…' : `${total} students found`}
                </span>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Card key={i} className="flex items-start gap-4 rounded-2xl p-5">
                      <SkeletonAvatar className="size-14 shrink-0" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                    </Card>
                  ))}
                </div>
              ) : failed ? (
                <ErrorState
                  title="Unable to load directory"
                  message="We couldn't reach the student directory."
                  onRetry={retry}
                />
              ) : students.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No students found"
                  description="Try loosening your filters or searching with a different term."
                />
              ) : (
                <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {students.map((st) => (
                    <DirectoryStudentCard key={st.rollNo} student={st} />
                  ))}
                </ul>
              )}

              <DirectoryPagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </section>
          </div>
        </div>
      </main>

      <Modal open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filter directory">
        <div className="space-y-4">
          <FilterControls
            idPrefix="mobile"
            yearFilter={yearFilter}
            setYearFilter={updateYearFilter}
            sectionFilter={sectionFilter}
            setSectionFilter={updateSectionFilter}
            skillFilter={skillFilter}
            setSkillFilter={updateSkillFilter}
            statusFilter={statusFilter}
            setStatusFilter={updateStatusFilter}
            availableSkills={availableSkills}
          />
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="ghost" onClick={resetFilters} className="min-h-[44px]">
              Reset
            </Button>
            <Button onClick={() => setFiltersOpen(false)} className="min-h-[44px]">
              Done
            </Button>
          </div>
        </div>
      </Modal>

      <FooterReveal />
    </div>
  );
};

export default StudentDirectoryPage;
