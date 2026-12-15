import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, type Variants } from 'framer-motion';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import type { StudentOutletContext } from '@/shared/layout/AppLayout';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { ErrorState } from '@/shared/ui/ErrorState';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { LiveCardDrawer } from '../components/live-card/LiveCardDrawer';
import { LiveProfileCard } from '../components/live-card/LiveProfileCard';
import { IntroMascot } from '../components/mascot/IntroMascot';
import { SpeechBubble } from '../components/mascot/SpeechBubble';
import { ActConnectProfiles } from '../components/steps/ActConnectProfiles';
import { ActInterestsAndBio } from '../components/steps/ActInterestsAndBio';
import { ActLaunchFinale } from '../components/steps/ActLaunchFinale';
import { ActResumeDrop } from '../components/steps/ActResumeDrop';
import { ActVideoIntro } from '../components/steps/ActVideoIntro';
import { ActWelcome } from '../components/steps/ActWelcome';
import { StudioTopBar } from '../components/StudioTopBar';
import { useMascotState } from '../hooks/useMascotState';
import { useOnboarding } from '../hooks/useOnboarding';
import type { FocusIntent, OnboardingStepIndex } from '../types';

const directionalStepVariants: Variants = {
  initial: (dir: number) => ({ opacity: 0, x: dir >= 0 ? 28 : -28, scale: 0.985 }),
  animate: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: { duration: MOTION_DURATIONS.normal, ease: MOTION_EASINGS.snappy },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? -28 : 28,
    scale: 0.985,
    transition: { duration: MOTION_DURATIONS.quick, ease: MOTION_EASINGS.in },
  }),
};

const reducedStepVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: MOTION_DURATIONS.quick } },
  exit: { opacity: 0, transition: { duration: MOTION_DURATIONS.fast } },
};

export const OnboardingStudioPage: React.FC = () => {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const shouldReduce = useReducedMotion();
  // Exactly one stage is mounted per viewport. Rendering both the compact and
  // the full mascot would double-mount the SVG, run two animation loops, and
  // announce every mascot line twice through the live region.
  const isDesktopStage = useMediaQuery('(min-width: 1024px)', true);
  const outletContext = useOutletContext<StudentOutletContext | undefined>();
  const ob = useOnboarding(outletContext?.onPhotoChange);

  const [activeField, setActiveField] = useState<string | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [isHoveringIntent, setIsHoveringIntent] = useState(false);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevStepRef = useRef<OnboardingStepIndex>(ob.step);
  const direction = ob.step >= prevStepRef.current ? 1 : -1;

  useEffect(() => {
    prevStepRef.current = ob.step;
  }, [ob.step]);

  const mascot = useMascotState({
    step: ob.step,
    firstName: ob.data?.student.firstName || ob.data?.student.name || '',
    branch: ob.data?.student.branch,
    year: ob.data?.student.year,
    completionPct: ob.draft.readinessPct,
    focusIntent: ob.focusIntent,
    isLaunching: ob.isLaunching,
    isSyncingGithub: ob.isSyncingGithub,
    isReadingResume: ob.isReadingResume,
    activeField,
    isTyping,
    isHoveringIntent,
    skippedStep: ob.skippedStep,
    hasZeroGithubRepos:
      ob.step === 1 && Boolean(ob.data?.integrations.githubConnected) && (ob.data?.integrations.githubRepoCount ?? 0) === 0,
  });

  useEffect(() => {
    if (ob.lastGithubSync) mascot.triggerImpressed(ob.lastGithubSync.skillsCount, ob.lastGithubSync.reposCount);
  }, [ob.lastGithubSync, mascot]);

  useEffect(() => () => {
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
  }, [photoPreviewUrl]);

  const handleTyping = useCallback(() => {
    setIsTyping(true);
    mascot.recordInteraction();
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => setIsTyping(false), 1200);
  }, [mascot]);

  const handleSkipToDashboard = useCallback(async () => {
    if (ob.isDismissing) return;
    const confirmed = await confirm({
      title: 'Skip Intro Studio for now?',
      description: 'Your saved progress stays intact, and you can return anytime from your Dashboard banner.',
      confirmLabel: 'Go to Dashboard',
      cancelLabel: 'Stay here',
    });
    if (!confirmed) return;
    await ob.dismissOnboarding();
    navigate('/dashboard', { replace: true });
  }, [confirm, ob, navigate]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { void handleSkipToDashboard(); return; }
      if (event.key !== 'Enter') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase() ?? '';
      if (['textarea', 'input', 'button', 'a', 'select'].includes(tag) || target?.getAttribute('role') === 'button') return;
      if (ob.step === 0) { event.preventDefault(); ob.goToStep(1); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSkipToDashboard, ob]);

  const skipStepTo = useCallback((next: OnboardingStepIndex, msg?: string) => {
    mascot.triggerSupportive(msg);
    ob.goToStep(next, { skipped: true });
  }, [mascot, ob]);

  const launchTo = useCallback(async (path: string) => {
    await ob.completeOnboarding();
    navigate(path, { viewTransition: true });
  }, [ob, navigate]);

  if (ob.isLoading) {
    return (
      <div className="mx-auto max-w-6xl py-4">
        <SkeletonPage label="Loading Live Intro Studio" cards={2} rows={4} />
      </div>
    );
  }
  if (ob.isError || !ob.data) {
    return (
      <div className="mx-auto max-w-3xl py-8">
        <ErrorState
          title="Could not load Live Intro Studio"
          message="We had trouble loading your onboarding workspace. Please retry or head to your Dashboard."
          onRetry={ob.refetch}
        />
      </div>
    );
  }

  const { data, draft, step } = ob;
  const stepVariants = shouldReduce ? reducedStepVariants : directionalStepVariants;
  const liveCardProps = {
    student: data.student,
    integrations: data.integrations,
    assets: data.assets,
    draft,
    pulseKey: ob.pulseKey,
    photoPreviewUrl,
    isSyncingGithub: ob.isSyncingGithub,
  };

  return (
    <LayoutGroup>
      <div className="relative mx-auto max-w-6xl space-y-5 pb-[calc(7.5rem+var(--safe-area-bottom))] md:pb-24 lg:pb-8">
        {!shouldReduce && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 left-1/2 -z-10 h-80 w-full max-w-3xl -translate-x-1/2 rounded-full blur-3xl"
            style={{ background: 'radial-gradient(circle at center, rgba(225, 29, 72, 0.14) 0%, rgba(225, 29, 72, 0.04) 45%, transparent 75%)' }}
          />
        )}

        <StudioTopBar
          step={step}
          readinessPct={draft.readinessPct}
          isDismissing={ob.isDismissing}
          onSelectStep={(s) => ob.goToStep(s)}
          onSkipToDashboard={() => void handleSkipToDashboard()}
        />

        {!isDesktopStage && (
          <div className="sticky top-16 z-20 flex items-center gap-2.5 rounded-2xl border border-edge bg-surface/95 px-3 py-2 shadow-card backdrop-blur-sm">
            <IntroMascot mood={mascot.mood} step={step} compact className="shrink-0" />
            <SpeechBubble
              message={mascot.message}
              tailPosition="none"
              className="flex-1 border-0 bg-transparent px-1 py-0.5 shadow-none"
            />
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {isDesktopStage && (
              <div className="flex items-center gap-4 px-1 py-1">
                <IntroMascot mood={mascot.mood} step={step} className="shrink-0" />
                <SpeechBubble message={mascot.message} tailPosition="left" className="flex-1" />
              </div>
            )}

            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={step}
                custom={direction}
                variants={stepVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                {step === 0 && (
                  <ActWelcome
                    firstName={data.student.firstName || data.student.name} year={data.student.year} branch={data.student.branch}
                    selectedIntent={ob.focusIntent} isSaving={ob.isSavingProgress} onHoverIntent={setIsHoveringIntent}
                    onSelectIntent={(intent: FocusIntent) => { mascot.triggerCurious(intent); void ob.selectFocusIntent(intent); }}
                    onNext={() => ob.goToStep(1)}
                  />
                )}
                {step === 1 && (
                  <ActConnectProfiles
                    integrations={data.integrations}
                    links={draft.links}
                    derivedLinks={data.derived?.links}
                    fieldHelpDescription={data.fieldHelp?.links.description}
                    projectSuggestions={data.derived?.projectSuggestions}
                    projectHelpDescription={data.fieldHelp?.projects.description}
                    featuredRepoIds={draft.featuredRepoIds}
                    isSyncingGithub={ob.isSyncingGithub}
                    isConnectingGithub={ob.isConnectingGithub}
                    isSaving={ob.isApplyingDraft}
                    onConnectGithub={() => void ob.connectGithub()}
                    onToggleFeaturedRepo={ob.toggleFeaturedRepo}
                    onUpdateLinks={ob.updateLocalLinks}
                    onFieldFocus={setActiveField}
                    onTyping={handleTyping}
                    onValidationError={mascot.triggerError}
                    onClearValidationError={mascot.clearError}
                    onBack={() => ob.goToStep(0)}
                    onSkip={() => skipStepTo(2)}
                    onSaveAndContinue={async (links) => { await ob.applyDraft({ links, featuredRepoIds: draft.featuredRepoIds }); ob.goToStep(2); }}
                  />
                )}
                {step === 2 && (
                  <ActResumeDrop
                    hasExistingResume={draft.hasResume} existingLinks={data.profile.links} draft={draft}
                    resumeExtraction={ob.resumeExtraction} isReadingResume={ob.isReadingResume} isApplying={ob.isApplyingDraft}
                    onUploadResume={async (file, onProgress, signal) => {
                      const res = await ob.uploadResume(file, onProgress, signal);
                      if (res.extraction.status === 'EXTRACTED') {
                        mascot.triggerImpressed(res.extraction.matchedSkills.length, data.integrations.githubRepoCount, `Nice! Found ${res.extraction.matchedSkills.length} skills in your resume!`);
                      } else {
                        mascot.triggerSupportive('Uploaded! Looks like a scanned PDF—pick your skills below.');
                      }
                      return res;
                    }}
                    onApplySelections={async (payload) => { await ob.applyResumeSelections(payload); mascot.triggerNod(); }}
                    onValidationError={mascot.triggerError} onBack={() => ob.goToStep(1)}
                    onSkip={() => skipStepTo(3)} onNext={() => ob.goToStep(3)}
                  />
                )}
                {step === 3 && (
                  <ActInterestsAndBio
                    student={data.student} skillCatalog={data.skillCatalog} derivedGithubSkills={data.profile.derivedGithubSkills}
                    resumeExtraction={ob.resumeExtraction} draft={draft} photoPreviewUrl={photoPreviewUrl}
                    isUploadingPhoto={ob.isUploadingPhoto} isSaving={ob.isApplyingDraft}
                    onToggleSkill={(id, name) => { const res = ob.toggleLocalSkill(id); if (res.added) mascot.triggerNod(name); return res; }}
                    onChangeBio={ob.setBioEdit} onUploadPhoto={ob.uploadPhoto}
                    onPhotoPreviewChange={(url) => setPhotoPreviewUrl((prev) => { if (prev) URL.revokeObjectURL(prev); return url; })}
                    onFieldFocus={setActiveField} onTyping={handleTyping} onValidationError={mascot.triggerError}
                    onBack={() => ob.goToStep(2)}
                    onSaveAndContinue={async () => { await ob.applyDraft({ biography: draft.biography, selectedSkillIds: draft.selectedSkillIds }); ob.goToStep(4); }}
                  />
                )}
                {step === 4 && (
                  <ActVideoIntro
                    student={data.student} integrations={data.integrations} draft={draft} isUploadingVideo={ob.isUploadingVideo}
                    onUploadVideo={ob.uploadVideo} onValidationError={mascot.triggerError}
                    onSaveForLater={() => skipStepTo(5, 'Totally fine—everything else is live and saved. Your video slot is waiting anytime!')}
                    onBack={() => ob.goToStep(3)} onNext={() => ob.goToStep(5)}
                  />
                )}
                {step === 5 && (
                  <ActLaunchFinale
                    student={data.student} integrations={data.integrations} recommendedCourses={data.recommendedCourses}
                    draft={draft} isCompleting={ob.isCompleting} isUpdatingVisibility={ob.isApplyingDraft}
                    onToggleVisibility={(next) => { ob.setVisibilityPublic(next); void ob.applyDraft({ isPublic: next }); }}
                    onEnterDashboard={() => launchTo('/dashboard')}
                    onViewPublicProfile={() => launchTo(`/students/${data.student.rollNo}`)}
                    onBack={() => ob.goToStep(4)}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <aside className="hidden lg:sticky lg:top-20 lg:col-span-5 lg:block">
            <LiveProfileCard {...liveCardProps} />
          </aside>
        </div>

        <LiveCardDrawer {...liveCardProps} />
      </div>
    </LayoutGroup>
  );
};

export default OnboardingStudioPage;
