import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useStudentDetail } from '../hooks/useStudentDetail';
import { StudentDetailHeader } from '../components/StudentDetailHeader';
import { StudentDetailOverview } from '../components/StudentDetailOverview';
import { MediaTab } from '../components/MediaTab';
import { PortfolioTab } from '../components/PortfolioTab';
import { CodingProfilesTab } from '../components/CodingProfilesTab';
import { StudentActionModals } from '../components/StudentActionModals';
import { StudentDetailSkeleton, StudentNotFound } from '../components/StudentDetailSkeleton';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_DURATIONS, MOTION_EASINGS, MOTION_SPRINGS } from '@/shared/lib/motion';

export interface StudentDetailPageProps {
  studentId: string;
  onBack?: () => void;
}

const DETAIL_TABS = ['overview', 'coding', 'portfolio', 'media'] as const;

export const StudentDetailPage: React.FC<StudentDetailPageProps> = ({ studentId, onBack }) => {
  const shouldReduce = useReducedMotion();
  const {
    student,
    introVideo,
    resume,
    achievements,
    certificates,
    projects,
    pendingChanges,
    loading,
    error,
    toast,
    setToast,
    requestModal,
    setRequestModal,
    requestNote,
    setRequestNote,
    deleteModal,
    setDeleteModal,
    deleteReason,
    setDeleteReason,
    openRequestModal,
    openDeleteModal,
    actionLoading,
    activeTab,
    setActiveTab,
    loadStudent,
    handleRequestChangeSubmit,
    handleDeleteSubmit,
  } = useStudentDetail(studentId);

  if (loading) return <StudentDetailSkeleton />;
  if (error || !student) return <StudentNotFound error={error} onBack={onBack} />;

  return (
    <div className="space-y-6 text-left pb-24 md:pb-16">
      {toast && (
        <div
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] right-4 md:bottom-24 md:right-6 z-toast bg-surface-inverse text-ink-inverse text-xs font-semibold px-4 py-3 rounded-xl shadow-modal animate-fade-in flex items-center gap-2"
          role="status"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center hover:opacity-75 rounded ml-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <StudentDetailHeader student={student} onBack={onBack} onRefresh={loadStudent} />

      <div
        className="inline-flex items-center gap-1 rounded-xl border border-edge bg-surface-sunken p-1 overflow-x-auto max-w-full"
        role="tablist"
        aria-label="Student profile sections"
      >
        {DETAIL_TABS.map((tab) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab)}
              className={`relative min-h-[44px] px-4 py-2 whitespace-nowrap rounded-lg text-xs font-semibold transition-colors cursor-pointer capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                isActive ? 'text-brand-soft-text font-bold' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={shouldReduce ? undefined : 'student-detail-tab-pill'}
                  aria-hidden="true"
                  transition={MOTION_SPRINGS.tab}
                  className="absolute inset-0 rounded-lg bg-surface border border-edge shadow-xs"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                <span>{tab === 'coding' ? 'Coding Profiles' : tab}</span>
                {tab === 'overview' && pendingChanges.length > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-status-bg-changes text-status-changes text-xs font-mono tabular-nums font-bold">
                    {pendingChanges.length}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTab}
          initial={shouldReduce ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduce ? undefined : { opacity: 0, y: -4 }}
          transition={
            shouldReduce
              ? { duration: 0 }
              : { duration: MOTION_DURATIONS.normal, ease: MOTION_EASINGS.snappy }
          }
        >
          {activeTab === 'overview' && (
            <StudentDetailOverview
              pendingChanges={pendingChanges}
              projectsCount={projects.length}
              achievementsCount={achievements.length}
              certificatesCount={certificates.length}
              introVideo={introVideo}
              resume={resume}
            />
          )}

          {activeTab === 'media' && (
            <MediaTab
              introVideo={introVideo}
              resume={resume}
              onRequestChanges={openRequestModal}
              onDelete={openDeleteModal}
            />
          )}

          {activeTab === 'coding' && (
            <CodingProfilesTab
              student={student}
              onRefresh={loadStudent}
              onNotify={setToast}
            />
          )}

          {activeTab === 'portfolio' && (
            <PortfolioTab
              student={student}
              onRequestChanges={openRequestModal}
              onDelete={openDeleteModal}
            />
          )}
        </motion.div>
      </AnimatePresence>

      <StudentActionModals
        requestModal={requestModal}
        requestNote={requestNote}
        onRequestNoteChange={setRequestNote}
        onRequestClose={() => setRequestModal(null)}
        onRequestSubmit={handleRequestChangeSubmit}
        deleteModal={deleteModal}
        deleteReason={deleteReason}
        onDeleteReasonChange={setDeleteReason}
        onDeleteClose={() => setDeleteModal(null)}
        onDeleteSubmit={handleDeleteSubmit}
        actionLoading={actionLoading}
      />
    </div>
  );
};

export default StudentDetailPage;
