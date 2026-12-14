import type { OnboardingData, OnboardingStepIndex } from '../types';

/** Act 0..4 each collect one thing; Act 5 is the launch screen. */
const ACT_IS_DONE: ReadonlyArray<(data: OnboardingData) => boolean> = [
  // Act 0 — the focus intent is the only thing it asks for.
  (data) => Boolean(data.onboarding.focusIntent),
  // Act 1 — a connected profile or any saved coding link.
  (data) =>
    Boolean(data.integrations.githubConnected) ||
    Boolean(data.integrations.codechefConnected) ||
    Object.values(data.profile.links).some((value) => Boolean(value?.trim())),
  // Act 2 — a resume on file.
  (data) => Boolean(data.assets.hasResume),
  // Act 3 — bio, at least one skill, and a photo.
  (data) =>
    data.profile.biography.trim().length > 0 &&
    data.profile.manualSkillIds.length + data.profile.derivedGithubSkills.length > 0 &&
    Boolean(data.student.photoUrl),
  // Act 4 — an intro video submission.
  (data) => Boolean(data.assets.videoStatus),
];

export function clampStep(raw: number): OnboardingStepIndex {
  const n = Math.round(raw);
  if (n <= 0) return 0;
  if (n >= 5) return 5;
  return n as OnboardingStepIndex;
}

/**
 * Where entering the studio should land.
 *
 * The first act whose data is still missing decides the floor, and the step the
 * student had saved decides the ceiling we never pull them below. That is what
 * stops a student who already connected GitHub, uploaded a resume and picked a
 * focus from being asked all three questions again: the studio opens on the
 * first act that actually needs them. When nothing is missing it opens on the
 * launch screen instead of the welcome tiles.
 */
export function resolveEntryStep(data: OnboardingData): OnboardingStepIndex {
  const saved = clampStep(data.onboarding.currentStep);

  let firstIncomplete: OnboardingStepIndex = 5;
  for (let act = 0; act < ACT_IS_DONE.length; act += 1) {
    if (!ACT_IS_DONE[act](data)) {
      firstIncomplete = act as OnboardingStepIndex;
      break;
    }
  }

  return clampStep(Math.max(saved, firstIncomplete));
}
