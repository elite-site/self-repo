import React, { useCallback } from 'react';
import { ArrowRight, Download, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { useResumeBuilder, type ResumeFormData } from '../hooks/useResumeBuilder';
import { ResumeMascot } from '../components/mascot/ResumeMascot';
import PersonalStep from './steps/PersonalStep';
import SummaryStep from './steps/SummaryStep';
import EducationStep from './steps/EducationStep';
import SkillsStep from './steps/SkillsStep';
import ProjectsStep from './steps/ProjectsStep';
import ExperienceStep from './steps/ExperienceStep';
import AchievementsStep from './steps/AchievementsStep';
import ReviewStep from './steps/ReviewStep';
import { STEP_LABELS } from '../hooks/useResumeBuilder';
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
      <div className="min-h-[100dvh] bg-surface-canvas flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-brand" />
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

  return (
    <div className="min-h-[100dvh] bg-surface-canvas">
      {error && (
        <div className="mx-auto mt-4 max-w-2xl p-4 rounded-xl border border-edge-strong bg-status-bg-rejected text-status-rejected text-sm flex items-center gap-3">
          <span className="w-5 h-5 shrink-0">⚠</span>
          <span>{error}</span>
        </div>
      )}
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-6">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Form column */}
          <div className="flex-1 min-w-0">
            <header className="mb-6">
              <h1 className="font-heading text-headline-lg font-bold text-ink">
                Resume
              </h1>
              <p className="font-body text-sm text-ink-secondary mt-1">
                Build an ATS-friendly PDF here, or upload an existing resume below.
              </p>
            </header>

            <details className="mb-6 rounded-xl border border-border bg-surface/40 p-4">
              <summary className="cursor-pointer font-ui text-sm font-semibold text-ink">
                Upload an existing PDF instead
              </summary>
              <div className="mt-4">
                <ResumeUploadSection />
              </div>
            </details>

            {/* Progress */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <span className="font-ui text-label-xs font-semibold text-ink-secondary">
                  Progress
                </span>
                <span className="font-ui text-label-xs font-semibold text-brand">
                  {step} / 8
                </span>
              </div>
              <ProgressBar
                label="Progress"
                value={Math.round((step / 8) * 100)}
                className="h-2"
              />
            </div>

            {/* Step content */}
            <div className="space-y-6">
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
            </div>

            {/* Step navigation */}
            <div className="mt-8 flex items-center justify-between gap-3 border-t border-border pt-6">
              {step > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={prev}
                  disabled={saving}
                >
                  <ArrowRight className="w-4 h-4 mr-2" rotate={180} /> Back
                </Button>
              )}
              <span className="font-ui text-xs text-ink-secondary">
                Optional steps can be skipped — gaps show on the Review step.
              </span>
              {step < 8 && (
                <Button type="button" onClick={next} disabled={saving}>
                  Next <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              )}
              {step === 8 && !showDownload && (
                <Button
                  type="button"
                  onClick={handleGenerate}
                  disabled={saving || jobLoading}
                >
                  {jobLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Building…
                    </>
                  ) : (
                    'Generate PDF'
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* Mascot sidebar */}
          <aside className="lg:w-64 shrink-0">
            <div className="sticky top-6">
              <ResumeMascot
                mood={mascotMood}
                step={step}
                stepLabel={STEP_LABELS[step] ?? ''}
                message={mascotMessage}
              />
              <div className="mt-4 p-3 rounded-lg border border-border bg-surface/50 text-xs text-ink-secondary">
                {job?.status === 'DONE' && (
                  <>
                    <div className="flex items-center gap-2 mb-2">
                      <Download className="w-4 h-4 text-status-approved" />
                      <span className="font-semibold text-ink">PDF ready</span>
                    </div>
                    {job.adoptedAt ? (
                      <p className="mb-3 text-ink-secondary">This generated resume is saved as your official showcase resume.</p>
                    ) : (
                      <p className="mb-3 text-ink-secondary">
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
                          <Button type="button" className="w-full" onClick={() => void adoptGenerated()} disabled={jobLoading}>
                            {jobLoading ? 'Saving…' : 'Yes, use as my showcase resume'}
                          </Button>
                          <Button type="button" variant="ghost" className="w-full" onClick={() => void discardGenerated()} disabled={jobLoading}>
                            No, email copy and remove
                          </Button>
                        </>
                      )}
                    </div>
                  </>
                )}
                {job?.status === 'DISCARDED' && (
                  <div className="text-xs text-ink-secondary">Generated file removed. You can generate a new one anytime.</div>
                )}
                {job?.status === 'FAILED' && (
                  <div className="text-xs text-status-rejected">
                    Build failed. We emailed you what to check — fix the fields and generate again.
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default ResumePage;
