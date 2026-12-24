import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Download, FileText, Keyboard, Loader2, RefreshCw, Save, Sparkles } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { useToast } from '@/shared/ui/Toast';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { AsymGrid, AsymFeatured, AsymSide } from '@/shared/layout/AsymLayout';
import {
  BentoCard,
  CountUpNumber,
  KineticHeading,
  MorphAccordionItem,
  MorphActionButton,
} from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { transitionFast, transitionReduced } from '@/shared/lib/motion';
import { resumeBuilderApi } from '../api';
import { useResumeBuilder, type ResumeFormData, STEP_LABELS } from '../hooks/useResumeBuilder';
import { estimateResumePages, getMascotGuidance, TEMPLATE_SPECS } from '../utils/resumeInsights';
import TemplateStep from './steps/TemplateStep';
import PersonalStep from './steps/PersonalStep';
import SummaryStep from './steps/SummaryStep';
import EducationStep from './steps/EducationStep';
import SkillsStep from './steps/SkillsStep';
import ProjectsStep from './steps/ProjectsStep';
import ExperienceStep from './steps/ExperienceStep';
import AchievementsStep from './steps/AchievementsStep';
import ReviewStep from './steps/ReviewStep';
import { ResumeUploadSection } from './ResumeUploadSection';

type StepProps = {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
  goTo?: (step: number) => void;
  missing?: string[];
};

const STEP_COMPONENTS: Record<number, React.FC<StepProps>> = {
  1: PersonalStep,
  2: SummaryStep,
  3: EducationStep,
  4: SkillsStep,
  5: ProjectsStep,
  6: ExperienceStep,
  7: AchievementsStep,
  8: ReviewStep,
};

export const ResumePage: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [choosingTemplate, setChoosingTemplate] = useState<boolean | null>(null);
  const stepScrollRef = useRef<HTMLDivElement | null>(null);
  const didMountStepRef = useRef(false);
  const {
    step,
    data,
    setData,
    drafts,
    prefill,
    newItemsSummary,
    justSynced,
    syncing,
    loading,
    saving,
    saveStatus,
    saveError,
    job,
    jobLoading,
    error,
    isComplete,
    missing,
    goTo,
    next,
    prev,
    saveCurrent,
    syncFromProfile,
    generatePDF,
    adoptGenerated,
    discardGenerated,
  } = useResumeBuilder();

  const StepComponent = STEP_COMPONENTS[step];

  const showDownload = job?.status === 'DONE';

  const handleDiscardGenerated = useCallback(async () => {
    const confirmed = await confirm({
      title: 'Remove generated resume?',
      description: 'We will email you a copy when possible and remove this generated PDF.',
      confirmLabel: 'Remove PDF',
      tone: 'danger',
    });
    if (!confirmed) return;
    await discardGenerated();
  }, [confirm, discardGenerated]);

  const handleDownloadJobPdf = useCallback(async () => {
    if (!job?.id) return;
    setDownloadingPdf(true);
    try {
      await resumeBuilderApi.downloadJobPdf(job.id, 'resume.pdf');
    } catch {
      showToast('Failed to download PDF. Please try again.', 'error');
    } finally {
      setDownloadingPdf(false);
    }
  }, [job?.id, showToast]);

  // Show template picker first when the student has not yet saved a template draft.
  useEffect(() => {
    if (loading || choosingTemplate !== null) return;
    setChoosingTemplate(!drafts.has(8));
  }, [loading, drafts, choosingTemplate]);

  const activeTemplateSpec =
    TEMPLATE_SPECS[data.template as keyof typeof TEMPLATE_SPECS] ?? TEMPLATE_SPECS['ats-1'];
  const showTemplateGate = Boolean(choosingTemplate);

  const handleConfirmTemplate = useCallback(() => {
    setChoosingTemplate(false);
    goTo(1);
    void saveCurrent({ targetStep: 8 });
  }, [goTo, saveCurrent]);

  // Keyboard shortcuts (modifier keys only per WCAG 2.1.4 so typing is never hijacked).
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && key === 's') {
        e.preventDefault();
        void saveCurrent({ manual: true });
        return;
      }
      if (e.altKey && e.shiftKey && key === 's') {
        e.preventDefault();
        void syncFromProfile();
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          next();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          prev();
        } else if (/^[1-8]$/.test(e.key)) {
          e.preventDefault();
          goTo(Number(e.key));
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goTo, next, prev, saveCurrent, syncFromProfile]);

  // Focus & scroll the step container on step transitions (WCAG 2.4.3).
  useEffect(() => {
    if (!didMountStepRef.current) {
      didMountStepRef.current = true;
      return;
    }
    if (stepScrollRef.current) {
      stepScrollRef.current.scrollTop = 0;
      stepScrollRef.current.focus({ preventScroll: true });
    }
  }, [step]);

  if (loading) {
    return (
      <div className="min-h-[60dvh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-brand" aria-hidden="true" />
          <p className="font-body text-sm text-ink-secondary">
            Loading your drafts…
          </p>
        </div>
      </div>
    );
  }

  const mascotGuidance = getMascotGuidance({
    step,
    data,
    missing,
    newItemsSummary,
    saving,
    saveError,
    justSynced,
    jobStatus: job?.status ?? null,
  });
  const pageEstimate = estimateResumePages(data);

  const mascotMessage = mascotGuidance.message;
  const mascotTip = mascotGuidance.tip;

  const saveIndicatorText =
    saveStatus === 'saving'
      ? 'Saving…'
      : saveStatus === 'saved'
        ? 'All changes saved'
        : saveStatus === 'dirty'
          ? 'Unsaved changes'
          : saveStatus === 'error'
            ? (saveError || 'Could not save')
            : 'Autosave on';

  const saveIndicatorClass =
    saveStatus === 'error'
      ? 'text-status-rejected'
      : saveStatus === 'saved'
        ? 'text-status-approved'
        : 'text-ink-secondary';

  const jobStatusLabel =
    job?.status === 'DONE'
      ? 'PDF Ready'
      : job?.status === 'QUEUED'
        ? 'Queued'
        : job?.status === 'RENDERING'
          ? 'Rendering'
          : job?.status === 'FAILED'
            ? 'Build Failed'
            : job?.status === 'DISCARDED'
              ? 'Removed'
              : saving
                ? 'Autosaving'
                : 'Draft';

  const jobStatusBadge =
    job?.status === 'DONE'
      ? 'badge-approved'
      : job?.status === 'FAILED'
        ? 'badge-rejected'
        : 'badge-pending';

  return (
    <div className="max-w-6xl mx-auto space-y-8 text-left pb-28 lg:pb-12">
      {error && (
        <div
          className="p-4 rounded-2xl border border-edge-strong bg-status-bg-rejected text-status-rejected text-sm flex items-center gap-3"
          role="alert"
        >
          <span className="shrink-0" aria-hidden="true">!</span>
          <span>{error}</span>
        </div>
      )}

      <header className="space-y-3">
        <KineticHeading
          as="h1"
          indexLabel="13"
          kicker="Resume Studio"
          className="text-2xl sm:text-4xl font-bold text-ink"
        >
          Resume
        </KineticHeading>
        <p className="font-body text-sm text-ink-secondary max-w-2xl">
          Build an ATS-friendly PDF here, or upload an existing resume below.
        </p>
        {prefill && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-edge bg-surface-sunken/70 px-4 py-3 text-xs">
            <div className="text-ink-secondary">
              <strong className="text-ink font-ui">Auto-grabbed from Portal:</strong>{' '}
              {prefill.sourcesMeta.linksCount} link(s), {prefill.sourcesMeta.skillsCount} skill(s),{' '}
              {prefill.sourcesMeta.projectsCount} project(s), {prefill.sourcesMeta.achievementsCount} achievement(s) &{' '}
              {prefill.sourcesMeta.certificatesCount} certificate(s).
            </div>
            <button
              type="button"
              onClick={() => syncFromProfile()}
              disabled={syncing}
              className="btn btn-secondary min-h-[44px] px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>
                {newItemsSummary.total > 0
                  ? `Grab ${newItemsSummary.total} new item${newItemsSummary.total > 1 ? 's' : ''}`
                  : 'Sync from Profile & Portfolio'}
              </span>
            </button>
          </div>
        )}
      </header>

      <MorphAccordionItem
        title="Upload an existing PDF instead"
        subtitle="Skip the builder or keep a custom placement PDF on file"
        badge={
          <span className="badge badge-brand text-label-xs">
            <FileText className="w-3 h-3" aria-hidden="true" /> PDF Upload
          </span>
        }
      >
        <ResumeUploadSection />
      </MorphAccordionItem>

      <AsymGrid>
        {/* Form stage (7 cols) — template-first gate, then fixed header + scrollable content + pinned bar */}
        <AsymFeatured cols="7">
          {showTemplateGate ? (
            <BentoCard className="p-5 sm:p-6">
              <TemplateStep
                value={data}
                onChange={(patch) => setData({ ...data, ...patch })}
                onContinue={handleConfirmTemplate}
              />
            </BentoCard>
          ) : (
          <BentoCard
            className="flex flex-col gap-0 p-0 lg:overflow-hidden lg:h-[calc(100dvh-11rem)] lg:min-h-[540px]"
            contentClassName="flex min-h-0 flex-1 flex-col"
          >
            {/* Fixed header */}
            <div className="shrink-0 px-4 sm:px-5 pt-4 sm:pt-5 pb-3.5 border-b border-edge space-y-3 bg-surface">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-ui text-label-xs font-semibold text-ink-secondary">
                    Builder Progress · {STEP_LABELS[step] ?? ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => setChoosingTemplate(true)}
                    className="badge badge-brand text-label-xs hover:border-brand transition-colors cursor-pointer"
                    title="Change resume template"
                  >
                    {activeTemplateSpec.name} · Change
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowShortcuts((v) => !v)}
                    aria-expanded={showShortcuts}
                    className="hidden sm:inline-flex items-center gap-1 rounded-full border border-edge min-h-[44px] px-3 text-label-xs font-ui text-ink-muted hover:text-ink hover:border-brand/50 transition-colors"
                    title="Keyboard shortcuts"
                  >
                    <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Keys</span>
                  </button>
                  <span className="font-mono text-label-xs font-semibold text-brand tabular-nums">
                    <CountUpNumber value={step} duration={0.25} /> / 8
                  </span>
                </div>
              </div>
              {showShortcuts && (
                <div className="rounded-xl border border-edge bg-surface-sunken px-3 py-2 text-label-xs text-ink-secondary flex flex-wrap gap-x-4 gap-y-1">
                  <span><kbd className="font-mono font-semibold text-ink">Ctrl/Cmd+S</kbd> Save draft</span>
                  <span><kbd className="font-mono font-semibold text-ink">Alt+←/→</kbd> Prev/Next step</span>
                  <span><kbd className="font-mono font-semibold text-ink">Alt+1–8</kbd> Jump to step</span>
                  <span><kbd className="font-mono font-semibold text-ink">Alt+↑/↓</kbd> Reorder card</span>
                  <span><kbd className="font-mono font-semibold text-ink">Alt+Shift+S</kbd> Sync data</span>
                </div>
              )}
              <ProgressBar
                label="Progress"
                value={Math.round((step / 8) * 100)}
                className="h-2"
              />
              <nav aria-label="Resume steps" className="flex flex-nowrap overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap gap-1.5 pt-0.5">
                {Object.entries(STEP_LABELS).map(([numStr, label]) => {
                  const num = Number(numStr);
                  const active = num === step;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => goTo(num)}
                      aria-label={`Step ${num}: ${label}`}
                      aria-current={active ? 'step' : undefined}
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full min-h-[44px] sm:min-h-[36px] px-3 py-1 text-label-xs font-ui font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring ${
                        active
                          ? 'border-brand bg-brand text-on-primary'
                          : 'border-edge bg-surface-sunken text-ink-secondary hover:border-brand/50 hover:text-ink'
                      }`}
                    >
                      <span className="tabular-nums">{num}</span>
                      <span className="hidden sm:inline">{label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Scrollable step content */}
            <div
              ref={stepScrollRef}
              tabIndex={-1}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-5 py-5 focus:outline-none"
              data-testid="resume-step-scroll-area"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={step}
                  initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={shouldReduce ? transitionReduced : transitionFast}
                  className="space-y-6"
                >
                  {step === 8 ? (
                    <ReviewStep
                      value={data}
                      onChange={(patch) => setData({ ...data, ...patch })}
                      goTo={goTo}
                      missing={missing}
                    />
                  ) : step === 1 ? (
                    <PersonalStep
                      value={data}
                      onChange={(patch) => setData({ ...data, ...patch })}
                      onSync={() => void syncFromProfile(['personal'])}
                      newLinksCount={newItemsSummary.links}
                      templateSupportsPhoto={activeTemplateSpec.supportsPhoto}
                      templateName={activeTemplateSpec.name}
                    />
                  ) : step === 2 ? (
                    <SummaryStep
                      value={data}
                      onChange={(patch) => setData({ ...data, ...patch })}
                      maxWords={activeTemplateSpec.id === 'lcv-minimal' ? 45 : 60}
                    />
                  ) : step === 4 ? (
                    <SkillsStep
                      value={data}
                      onChange={(patch) => setData({ ...data, ...patch })}
                      onSync={() => void syncFromProfile(['skills'])}
                      newSkillsCount={newItemsSummary.skills}
                    />
                  ) : step === 5 ? (
                    <ProjectsStep
                      value={data}
                      onChange={(patch) => setData({ ...data, ...patch })}
                      onSync={() => void syncFromProfile(['projects'])}
                      newProjectsCount={newItemsSummary.projects}
                    />
                  ) : step === 7 ? (
                    <AchievementsStep
                      value={data}
                      onChange={(patch) => setData({ ...data, ...patch })}
                      onSync={() => void syncFromProfile(['achievements'])}
                      newAchievementsCount={newItemsSummary.achievements}
                      portfolioCounts={
                        prefill
                          ? {
                              achievementsCount: prefill.sourcesMeta.achievementsCount,
                              certificatesCount: prefill.sourcesMeta.certificatesCount,
                            }
                          : undefined
                      }
                    />
                  ) : (
                    <StepComponent
                      value={data}
                      onChange={(patch) => setData({ ...data, ...patch })}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Pinned bottom action bar — fixed to viewport bottom on mobile, pinned inside card on desktop */}
            <div
              className="shrink-0 fixed bottom-[calc(4.75rem+var(--safe-area-bottom))] md:bottom-0 inset-x-0 z-overlay lg:static px-4 sm:px-5 py-3 md:pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-wrap items-center justify-between gap-2.5 border-t border-edge bg-surface/95 backdrop-blur shadow-modal lg:shadow-none"
              data-testid="resume-pinned-action-bar"
            >
              <div className="flex items-center gap-2 min-w-0">
                {step > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={prev}
                    disabled={saving}
                    className="min-h-[44px] px-3"
                  >
                    <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" /> Back
                  </Button>
                ) : (
                  <span className="sr-only">Step 1</span>
                )}
                <span
                  className={`inline-flex items-center gap-1.5 font-ui text-xs min-w-0 ${saveIndicatorClass}`}
                  role="status"
                  aria-live="polite"
                >
                  {saveStatus === 'saving' && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />}
                  {saveStatus === 'saved' && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                  <span className="truncate max-w-[140px] sm:max-w-[240px]">{saveIndicatorText}</span>
                </span>
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void saveCurrent({ manual: true })}
                  disabled={saving}
                  className="min-h-[44px] px-3 text-xs"
                >
                  <Save className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                  Save draft
                </Button>
                {step < 8 && (
                  <Button type="button" onClick={next} disabled={saving} className="min-h-[44px] px-4 text-xs">
                    Next <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
                  </Button>
                )}
                {step === 8 && (
                  <MorphActionButton
                    status={jobLoading ? 'loading' : 'idle'}
                    disabled={saving || jobLoading || !isComplete}
                    onClick={() => void generatePDF()}
                    label={showDownload ? 'Regenerate PDF' : 'Generate PDF'}
                    loadingLabel="Building…"
                    icon={<Sparkles className="w-4 h-4" aria-hidden="true" />}
                  />
                )}
              </div>
            </div>
          </BentoCard>
          )}
        </AsymFeatured>

        {/* Checklist & Mascot rail (5 cols) */}
        <AsymSide cols="5">
          <div className="sticky top-20 space-y-5">
            <BentoCard className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-label-xs uppercase tracking-[0.12em] text-ink-muted">
                  Live Status
                </span>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={jobStatusLabel}
                    initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                    transition={shouldReduce ? transitionReduced : transitionFast}
                    className={`badge ${jobStatusBadge} text-label-xs`}
                  >
                    {jobStatusLabel}
                  </motion.span>
                </AnimatePresence>
              </div>

              <div className="rounded-xl border border-edge bg-surface-sunken/60 p-3.5 text-xs space-y-1.5">
                <div className="font-mono text-label-xs uppercase tracking-wider text-ink-muted">
                  Step {step} · {STEP_LABELS[step] ?? ''}
                </div>
                <p className="font-medium text-ink">{mascotMessage}</p>
                {mascotTip ? <p className="text-ink-muted">{mascotTip}</p> : null}
              </div>

              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-edge bg-surface-sunken/60 text-label-xs font-ui">
                <span className="text-ink-muted">Estimated fit</span>
                <span
                  className={`font-semibold tabular-nums ${
                    pageEstimate.status === 'fit'
                      ? 'text-status-approved'
                      : pageEstimate.status === 'tight'
                        ? 'text-ink'
                        : 'text-status-rejected'
                  }`}
                >
                  {pageEstimate.label}
                </span>
              </div>

              <div className="p-4 rounded-xl border border-edge bg-surface-sunken text-xs text-ink-secondary space-y-3">
                {job?.status === 'DONE' && (
                  <>
                    <div className="flex items-center gap-2">
                      <Download className="w-4 h-4 text-status-approved" aria-hidden="true" />
                      <span className="font-semibold text-ink">PDF ready</span>
                    </div>
                    {job.adoptedAt ? (
                      <p className="text-ink-secondary">
                        This generated resume is saved as your official showcase resume.
                      </p>
                    ) : (
                      <p className="text-ink-secondary">
                        Use this as your official showcase resume? If you choose no, we’ll email a copy and remove the generated file.
                      </p>
                    )}
                    <div className="flex flex-col gap-2">
                      {job.downloadUrl ? (
                        <Button
                          type="button"
                          variant="secondary"
                          loading={downloadingPdf}
                          loadingLabel="Downloading…"
                          icon={Download}
                          onClick={() => void handleDownloadJobPdf()}
                          className="w-full min-h-[44px] text-xs"
                        >
                          Download PDF
                        </Button>
                      ) : null}
                      {!job.adoptedAt && (
                        <>
                          <MorphActionButton
                            status={jobLoading ? 'loading' : 'idle'}
                            onClick={() => void adoptGenerated()}
                            disabled={jobLoading}
                            label="Yes, use as my showcase resume"
                            loadingLabel="Saving…"
                            className="w-full text-xs"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            className="w-full min-h-[44px]"
                            onClick={() => void handleDiscardGenerated()}
                            disabled={jobLoading}
                          >
                            No, email copy and remove
                          </Button>
                        </>
                      )}
                    </div>
                  </>
                )}
                {job?.status === 'DISCARDED' && (
                  <div>Generated file removed. You can generate a new one anytime.</div>
                )}
                {job?.status === 'FAILED' && (
                  <div className="text-status-rejected">
                    Build failed. We emailed you what to check — fix the fields and generate again.
                  </div>
                )}
                {!job?.status && (
                  <div>
                    Complete all sections or jump directly to Review to generate an ATS-safe PDF.
                  </div>
                )}
              </div>
            </BentoCard>
          </div>
        </AsymSide>
      </AsymGrid>
    </div>
  );
};

export default ResumePage;
