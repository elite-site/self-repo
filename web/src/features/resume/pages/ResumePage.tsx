import React, { useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Download, FileText, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { ProgressBar } from '@/shared/ui/ProgressBar';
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
import { useResumeBuilder, type ResumeFormData, STEP_LABELS } from '../hooks/useResumeBuilder';
import { ResumeMascot } from '../components/mascot/ResumeMascot';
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
  const {
    step,
    data,
    setData,
    loading,
    saving,
    job,
    jobLoading,
    error,
    isComplete,
    missing,
    goTo,
    next,
    prev,
    generatePDF,
    adoptGenerated,
    discardGenerated,
  } = useResumeBuilder();

  const StepComponent = STEP_COMPONENTS[step];

  const isLast = step === 8;
  const showDownload = job?.status === 'DONE';

  const handleGenerate = useCallback(async () => {
    await generatePDF();
  }, [generatePDF]);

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

  const mascotMood = saving
    ? 'saving'
    : job?.status === 'DONE'
      ? 'celebrating'
      : job?.status === 'FAILED'
        ? 'worried'
        : isLast && !isComplete
          ? 'worried'
          : 'idle';

  const mascotMessage = saving
    ? 'Saving your draft…'
    : job?.status === 'DONE'
      ? 'Celebrating — your PDF is ready!'
      : job?.status === 'FAILED'
        ? 'Build failed — I emailed you what to check.'
        : `Step ${step} of 8. Take your time — I autosave as you go.`;

  const jobStatusLabel =
    job?.status === 'DONE'
      ? 'PDF Ready'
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
    <div className="max-w-6xl mx-auto space-y-8 text-left pb-12" role="main">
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
          indexLabel="02"
          kicker="Resume Studio"
          className="text-2xl sm:text-4xl font-bold text-ink"
        >
          Resume
        </KineticHeading>
        <p className="font-body text-sm text-ink-secondary max-w-2xl">
          Build an ATS-friendly PDF here, or upload an existing resume below.
        </p>
      </header>

      <MorphAccordionItem
        title="Upload an existing PDF instead"
        subtitle="Skip the builder or keep a custom placement PDF on file"
        badge={
          <span className="badge badge-brand text-[11px]">
            <FileText className="w-3 h-3" aria-hidden="true" /> PDF Upload
          </span>
        }
      >
        <ResumeUploadSection />
      </MorphAccordionItem>

      <AsymGrid>
        {/* Form stage (7 cols) */}
        <AsymFeatured cols="7">
          <BentoCard className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-ui text-label-xs font-semibold text-ink-secondary">
                  Builder Progress · {STEP_LABELS[step] ?? ''}
                </span>
                <span className="font-mono text-label-xs font-semibold text-brand tabular-nums">
                  <CountUpNumber value={step} duration={0.25} /> / 8
                </span>
              </div>
              <ProgressBar
                label="Progress"
                value={Math.round((step / 8) * 100)}
                className="h-2"
              />
            </div>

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
                ) : (
                  <StepComponent
                    value={data}
                    onChange={(patch) => setData({ ...data, ...patch })}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            <div className="pt-6 flex flex-wrap items-center justify-between gap-3 border-t border-edge">
              {step > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={prev}
                  disabled={saving}
                  className="min-h-[44px]"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" aria-hidden="true" /> Back
                </Button>
              ) : (
                <div />
              )}
              <span className="font-ui text-xs text-ink-secondary">
                Optional steps can be skipped — gaps show on the Review step.
              </span>
              {step < 8 && (
                <Button type="button" onClick={next} disabled={saving} className="min-h-[44px]">
                  Next <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
                </Button>
              )}
              {step === 8 && !showDownload && (
                <MorphActionButton
                  status={jobLoading ? 'loading' : 'idle'}
                  disabled={saving || jobLoading}
                  onClick={handleGenerate}
                  label="Generate PDF"
                  loadingLabel="Building…"
                  icon={<Sparkles className="w-4 h-4" aria-hidden="true" />}
                />
              )}
            </div>
          </BentoCard>
        </AsymFeatured>

        {/* Checklist & Mascot rail (5 cols) */}
        <AsymSide cols="5">
          <div className="sticky top-6 space-y-5">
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
                    className={`badge ${jobStatusBadge} text-[11px]`}
                  >
                    {jobStatusLabel}
                  </motion.span>
                </AnimatePresence>
              </div>

              <ResumeMascot
                mood={mascotMood}
                step={step}
                stepLabel={STEP_LABELS[step] ?? ''}
                message={mascotMessage}
              />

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
                        <a href={job.downloadUrl} className="btn btn-secondary w-full min-h-[44px] text-xs">
                          Download PDF
                        </a>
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
                            onClick={() => void discardGenerated()}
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
