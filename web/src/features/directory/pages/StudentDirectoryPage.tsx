import React, { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, Users } from 'lucide-react';
import { StudentSession } from '@/shared/types';
import { Navbar } from '@/shared/layout/Navbar';
import { FooterReveal } from '@/shared/layout/FooterReveal';
import { usePublicShell } from '@/shared/layout/PublicShellContext';
import { Card } from '@/shared/ui/Card';
import { Modal } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { Skeleton, SkeletonAvatar } from '@/shared/ui/Skeleton';
import { EmptyState } from '@/shared/ui/EmptyState';
import { ErrorState } from '@/shared/ui/ErrorState';
import { AsymGrid, AsymFeatured, AsymSide } from '@/shared/layout/AsymLayout';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryLayout';
import { cn } from '@/shared/lib/cn';
import {
  BentoCard,
  CountUpNumber,
  KineticHeading,
  MorphFilterBar,
  ViewModeMorph,
  type ViewMode,
} from '@/shared/motion';
import { useDirectory } from '../hooks/useDirectory';
import {
  FilterControls,
  DirectoryStudentCard,
  DirectoryPagination,
  YEAR_FILTERS,
  PROOF_FILTERS,
  type BranchFilter,
  type ProofFilter,
} from '../components';

interface StudentDirectoryProps {
  session?: StudentSession | null;
  onLogout?: () => void;
}

export const StudentDirectoryPage: React.FC<StudentDirectoryProps> = ({ session, onLogout }) => {
  const { hasShell } = usePublicShell();
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [branchFilter, setBranchFilter] = useState<BranchFilter>('ALL');
  const [proofFilter, setProofFilter] = useState<ProofFilter>('ALL');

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
    resetFilters: resetDirectoryFilters,
    retry,
  } = useDirectory();

  useEffect(() => {
    document.title = 'Student Directory — ELITE Portal';
  }, []);

  const visibleStudents = useMemo(() => {
    return students.filter((st) => {
      if (proofFilter === 'RESUME' && (st.resumes?.length ?? 0) === 0) return false;
      if (
        proofFilter === 'SKILLS' &&
        (st.skills?.length ?? st.profile?.skills?.length ?? 0) === 0
      ) {
        return false;
      }
      if (proofFilter === 'PHOTO' && !(st.profile?.photoUrl || st.photoUrl)) return false;
      return true;
    });
  }, [students, proofFilter]);

  const displayedTotal = proofFilter === 'ALL' ? total : visibleStudents.length;

  const hasActiveFilters =
    Boolean(search) ||
    yearFilter !== 'ALL' ||
    branchFilter !== 'ALL' ||
    sectionFilter !== 'ALL' ||
    proofFilter !== 'ALL' ||
    Boolean(skillFilter) ||
    statusFilter !== 'ALL';

  const handleResetAll = () => {
    setBranchFilter('ALL');
    setProofFilter('ALL');
    resetDirectoryFilters();
  };

  return (
    <div
      className={cn(
        'flex min-h-[100dvh] flex-col bg-surface-canvas text-ink',
        !hasShell && 'pb-24 md:pb-0',
      )}
    >
      {!hasShell && <Navbar session={session} onLogout={onLogout} />}

      <main className="flex-1 py-10 sm:py-14">
        <div className="mx-auto max-w-canvas space-y-10 px-6 sm:px-10">
          {/* Asymmetrical Directory Header */}
          <AsymGrid>
            <AsymFeatured cols="8">
              <header className="space-y-4">
                <KineticHeading
                  as="h1"
                  kicker="SASI IT · STUDENT ROSTER"
                  className="text-4xl font-extrabold leading-[1.06] tracking-[-0.04em] sm:text-5xl"
                >
                  Student Directory
                </KineticHeading>
                <p className="max-w-2xl text-body-md text-ink-secondary sm:text-body-lg">
                  Explore student portfolios across all academic years. Filter by batch,
                  branch, section, proofs, or core technical stack.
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

                {/* Quick kinetic MorphFilterBar strip */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <MorphFilterBar
                    items={YEAR_FILTERS}
                    value={yearFilter}
                    onChange={updateYearFilter}
                    layoutId="directory-quick-year"
                    ariaLabel="Quick year filter"
                    showActiveCheck={false}
                  />
                  <MorphFilterBar
                    items={PROOF_FILTERS}
                    value={proofFilter}
                    onChange={setProofFilter}
                    layoutId="directory-quick-proof"
                    ariaLabel="Quick proof filter"
                  />
                </div>
              </header>
            </AsymFeatured>

            <AsymSide cols="4">
              <BentoCard className="flex h-full flex-col justify-between p-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-ink-muted">
                      DIRECTORY INDEX
                    </span>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={handleResetAll}
                        className="min-h-[44px] cursor-pointer px-1 text-label-xs font-semibold text-ink-brand hover:underline"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>
                  <p className="font-display text-2xl font-bold tabular-nums text-ink">
                    {loading ? (
                      'Searching…'
                    ) : (
                      <>
                        <CountUpNumber value={displayedTotal} /> students
                      </>
                    )}
                  </p>
                  <p className="text-body-xs leading-relaxed text-ink-secondary">
                    Connect with peers, find hackathon teammates, and explore their projects and work.
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-edge pt-3 font-mono text-xs tabular-nums text-ink-muted">
                  <span>
                    Showing <CountUpNumber value={visibleStudents.length} /> of{' '}
                    <CountUpNumber value={displayedTotal} />
                  </span>
                  <span className="font-semibold text-ink-brand">
                    Page {page} / {totalPages || 1}
                  </span>
                </div>
              </BentoCard>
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
                      onClick={handleResetAll}
                      className="min-h-[44px] cursor-pointer px-1 text-label-sm font-semibold text-ink-brand hover:underline"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <FilterControls
                  idPrefix="desktop"
                  yearFilter={yearFilter}
                  setYearFilter={updateYearFilter}
                  branchFilter={branchFilter}
                  setBranchFilter={setBranchFilter}
                  sectionFilter={sectionFilter}
                  setSectionFilter={updateSectionFilter}
                  proofFilter={proofFilter}
                  setProofFilter={setProofFilter}
                  skillFilter={skillFilter}
                  setSkillFilter={updateSkillFilter}
                  statusFilter={statusFilter}
                  setStatusFilter={updateStatusFilter}
                  availableSkills={availableSkills}
                />
              </Card>
            </aside>

            <section className="lg:col-span-8" aria-label="Student results">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 text-label-md text-ink-secondary">
                <span className="font-mono text-xs tabular-nums">
                  {loading ? (
                    'Searching…'
                  ) : (
                    <>
                      <CountUpNumber value={displayedTotal} /> students found
                    </>
                  )}
                </span>

                <ViewModeMorph
                  value={viewMode}
                  onChange={(mode) => setViewMode(mode === 'list' ? 'list' : 'grid')}
                  modes={['grid', 'list']}
                  layoutId="directory-view-mode"
                  ariaLabel="Directory view mode"
                />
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
              ) : visibleStudents.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No students found"
                  description="Try loosening your filters or searching with a different term."
                />
              ) : viewMode === 'grid' ? (
                <MasonryGrid cols={2}>
                  {visibleStudents.map((st, idx) => (
                    <MasonryItem key={st.rollNo}>
                      <DirectoryStudentCard student={st} viewMode="grid" index={idx} />
                    </MasonryItem>
                  ))}
                </MasonryGrid>
              ) : (
                <div className="space-y-3" role="list" aria-label="Student directory list">
                  {visibleStudents.map((st, idx) => (
                    <div key={st.rollNo} role="listitem">
                      <DirectoryStudentCard student={st} viewMode="list" index={idx} />
                    </div>
                  ))}
                </div>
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
            branchFilter={branchFilter}
            setBranchFilter={setBranchFilter}
            sectionFilter={sectionFilter}
            setSectionFilter={updateSectionFilter}
            proofFilter={proofFilter}
            setProofFilter={setProofFilter}
            skillFilter={skillFilter}
            setSkillFilter={updateSkillFilter}
            statusFilter={statusFilter}
            setStatusFilter={updateStatusFilter}
            availableSkills={availableSkills}
          />
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="ghost" onClick={handleResetAll} className="min-h-[44px]">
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
