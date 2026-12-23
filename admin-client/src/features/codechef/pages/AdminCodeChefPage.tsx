import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Download, Trophy, X, RefreshCw } from 'lucide-react';
import { useAdminCodeChef } from '../hooks/useAdminCodeChef';
import {
  CodeChefMetricsCards,
  CodeChefLeaderboardCard,
  AdminCodeChefTable,
  AdminStudentCodeChefTab,
} from '../components';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymGrid';
import { CountUpNumber, KineticHeading, MorphActionButton } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import {
  modalBackdropVariants,
  modalPanelVariants,
  reducedModalBackdropVariants,
  reducedModalPanelVariants,
} from '@/shared/lib/motion';

export const AdminCodeChefPage: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const {
    students,
    total,
    page,
    limit,
    totalPages,
    loading,
    stats,
    statsLoading,
    leaderboard,
    leaderboardLoading,
    leaderboardYear,
    setLeaderboardYear,
    filters,
    setFilters,
    selectedStudentId,
    setSelectedStudentId,
    selectedStudentDetails,
    detailsLoading,
    batchStatus,
    message,
    handleExportCsv,
    handleBatchSync,
    resyncStudent,
    resyncing,
    verifyStudent,
    verifying,
    unlinkStudent,
    unlinking,
  } = useAdminCodeChef();

  const connectedCount = stats?.connectedCount ?? 0;
  const verifiedCount = stats?.verifiedCount ?? 0;
  const totalStudents = stats?.totalStudents ?? 0;
  const adoptionRate =
    stats?.connectedPercentage ??
    (totalStudents > 0 ? Math.round((connectedCount / totalStudents) * 100) : 0);
  const staleCount = (stats?.staleCount ?? 0) + (stats?.errorCount ?? 0);

  return (
    <div className="space-y-8">
      {/* 1. ASYMMETRICAL TOP SECTION */}
      <AsymGrid>
        <AsymFeatured cols={8}>
          <div className="pb-3 border-b border-edge">
            <KineticHeading
              as="h1"
              kicker="INTEGRATIONS · CODECHEF"
              subtitle="Monitor student CodeChef ratings, competitive programming activity, leaderboard standings, and verify account ownership."
            >
              CodeChef Integration Management
            </KineticHeading>
          </div>

          {/* Metrics Row */}
          <CodeChefMetricsCards stats={stats} loading={statsLoading} />
        </AsymFeatured>

        <AsymSide cols={4}>
          <AsymAccent className="flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-brand text-on-primary shadow-xs">
                  <Trophy size={13} />
                  Cohort Mastery
                </span>
                <span className="text-xs font-mono font-semibold text-brand-soft-text">
                  <CountUpNumber value={adoptionRate} suffix="%" /> Linked
                </span>
              </div>
              <h2 className="font-display text-base font-bold text-ink">Competitive Problem Solving</h2>
              <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                Automated rating scrapers track division tiers, stars, contest attendance, and verified handle badges.
              </p>
              <div className="mt-4 pt-3 border-t border-brand/20 grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-xs">Connected Handles</span>
                  <span className="font-mono font-bold text-ink text-sm tabular-nums">
                    <CountUpNumber value={connectedCount} />
                  </span>
                </div>
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-xs">Verified Badges</span>
                  <span className="font-mono font-bold text-status-approved text-sm tabular-nums">
                    <CountUpNumber value={verifiedCount} />
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-2 flex flex-col gap-2">
              <MorphActionButton
                status={batchStatus}
                onClick={handleBatchSync}
                disabled={loading || students.length === 0}
                variant="primary"
                idleLabel={staleCount > 0 ? `Batch Sync (${staleCount} Stale)` : 'Batch Sync Handles'}
                loadingLabel="Syncing handles…"
                successLabel="Sync Queued"
                errorLabel="Retry Sync"
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                className="w-full"
              />
              <button
                type="button"
                onClick={handleExportCsv}
                className="btn btn-secondary text-xs py-2 px-3 min-h-[44px] inline-flex items-center gap-1.5 w-full justify-center shadow-xs cursor-pointer"
              >
                <Download size={13} className="text-brand" />
                <span>Export Telemetry (CSV)</span>
              </button>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {message && (
        <div
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`p-4 rounded-xl text-xs sm:text-sm flex items-center gap-2.5 ${
            message.type === 'success'
              ? 'bg-status-approved/10 text-status-approved border border-status-approved/20'
              : 'bg-status-rejected/10 text-status-rejected border border-status-rejected/20'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Leaderboard Section */}
      <CodeChefLeaderboardCard
        leaderboard={leaderboard}
        loading={leaderboardLoading}
        selectedYear={leaderboardYear}
        onSelectYear={setLeaderboardYear}
        onSelectStudent={setSelectedStudentId}
      />

      {/* Directory Table */}
      <AdminCodeChefTable
        students={students}
        total={total}
        page={page}
        limit={limit}
        totalPages={totalPages}
        loading={loading}
        filters={filters}
        onFilterChange={setFilters}
        onSelectStudent={setSelectedStudentId}
        onExportCsv={handleExportCsv}
      />

      {/* Selected Student Details Drawer / Modal */}
      <AnimatePresence>
        {selectedStudentId && (
          <motion.div
            variants={shouldReduce ? reducedModalBackdropVariants : modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-modal bg-scrim flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Student CodeChef Profile"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedStudentId(null);
            }}
          >
            <motion.div
              variants={shouldReduce ? reducedModalPanelVariants : modalPanelVariants}
              className="surface border border-edge rounded-none sm:rounded-2xl w-full h-[100dvh] sm:w-[96vw] sm:max-w-[1440px] sm:h-[94dvh] flex flex-col overflow-hidden shadow-modal"
            >
              <div className="shrink-0 flex items-center justify-between px-5 sm:px-6 py-4 border-b border-edge bg-surface">
                <h2 className="font-display font-bold text-lg text-ink">Student CodeChef Profile — Full Analysis</h2>
                <button
                  type="button"
                  onClick={() => setSelectedStudentId(null)}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-surface-sunken cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">
              {detailsLoading ? (
                <div className="py-12 text-center text-sm text-ink-muted">Loading profile details...</div>
              ) : selectedStudentDetails ? (
                <AdminStudentCodeChefTab
                  studentId={selectedStudentId}
                  details={selectedStudentDetails}
                  loading={detailsLoading}
                  onResync={resyncStudent}
                  resyncing={resyncing}
                  onVerify={verifyStudent}
                  verifying={verifying}
                  onUnlink={unlinkStudent}
                  unlinking={unlinking}
                />
              ) : (
                <div className="py-8 text-center text-sm text-ink-muted">Student details unavailable.</div>
              )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminCodeChefPage;
