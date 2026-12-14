import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { extractFirstName } from '@/features/dashboard/hooks/useDashboard';
import type { FocusIntent, MascotMood, OnboardingStepIndex } from '../types';

export const INACTIVITY_SLEEP_MS = 20_000;
const TRANSIENT_REACTION_MS = 3_200;
const TRANSIENT_ERROR_MS = 4_000;
const TOTAL_SHOWCASE_PILLARS = 6;

export interface IntentReactionCopy {
  reaction: string;
  act34Emphasis: string;
}

const INTENT_REACTIONS: Record<FocusIntent, IntentReactionCopy> = {
  PLACEMENT: {
    reaction:
      'Placement mode activated! Recruiters check skills, resume, and your 60s intro first.',
    act34Emphasis: 'Highlights resume bio polish + top 6 searchable skills.',
  },
  HACKATHONS: {
    reaction:
      "Love the builder energy! Let's highlight your tech stack so teammates can find you fast.",
    act34Emphasis: 'Highlights GitHub repos + collaborative stack tags.',
  },
  OPEN_SOURCE: {
    reaction: "Awesome—let's pull your top GitHub repos and auto-map your languages.",
    act34Emphasis: 'Prioritizes GitHub connect & repo showcase selection.',
  },
  EXPLORE: {
    reaction: "No pressure at all—let's get the basics glowing in under a minute.",
    act34Emphasis: 'Keeps optional fields light and emphasizes quick skip paths.',
  },
};

export function getIntentReaction(intent: FocusIntent): IntentReactionCopy {
  return INTENT_REACTIONS[intent];
}

export function getMascotGreeting(
  firstName: string,
  branch?: string | null,
  year?: number | null,
  completionPct = 0,
  nextMissingLabel?: string | null,
): string {
  const safeName = extractFirstName(firstName);
  const safeBranch = branch?.trim() || 'Engineering';
  const pct = Math.max(0, Math.min(100, Math.round(completionPct)));

  if (pct >= 100) {
    return `Looking sharp, ${safeName}! All ${TOTAL_SHOWCASE_PILLARS} showcase pillars are live—want to polish anything?`;
  }

  if (pct > 0) {
    const missing = nextMissingLabel?.trim() || 'a few details';
    return `Welcome back, ${safeName}! You're already ${pct}% ready—just ${missing} left to unlock full visibility.`;
  }

  if (year === 1) {
    return `Welcome to ELITE, ${safeName}! Let's set up your foundation early—it takes 90 seconds and grows with you every semester.`;
  }

  if (year === 2) {
    return `Hey ${safeName}! Ready to turn your projects and coding profiles into a sharp ${safeBranch} showcase?`;
  }

  if (year === 3) {
    return `Hey ${safeName}! Placement prep starts with a strong first impression—let's auto-build your showcase from GitHub and your resume.`;
  }

  if (year !== null && year !== undefined && year >= 4) {
    return `Hey ${safeName}! Recruiters filter the ELITE directory by skills and video—let's get your final-year profile 100% showcase-ready.`;
  }

  return `Hey ${safeName}! Let's get your showcase built in under 2 minutes.`;
}

export interface MascotTransientReaction {
  type: 'impressed' | 'nodding' | 'supportive' | 'curious';
  skillName?: string;
  skillsCount?: number;
  reposCount?: number;
  intent?: FocusIntent;
  message?: string;
}

export interface DeriveMascotStateInput {
  step: OnboardingStepIndex;
  firstName: string;
  branch?: string | null;
  year?: number | null;
  completionPct?: number;
  nextMissingLabel?: string | null;
  focusIntent?: FocusIntent | null;
  isLaunching?: boolean;
  hasValidationError?: boolean;
  errorMessage?: string | null;
  isSyncingGithub?: boolean;
  isReadingResume?: boolean;
  isIdleSleepy?: boolean;
  transientReaction?: MascotTransientReaction | null;
  activeField?: string | null;
  isTyping?: boolean;
  isHoveringIntent?: boolean;
  skippedStep?: boolean;
  hasZeroGithubRepos?: boolean;
}

export interface MascotStateResult {
  mood: MascotMood;
  message: string;
}

export function deriveMascotState(input: DeriveMascotStateInput): MascotStateResult {
  if (input.isLaunching) {
    return {
      mood: 'launching',
      message: 'Off you go—welcome to ELITE!',
    };
  }

  if (input.hasValidationError) {
    return {
      mood: 'error_gentle',
      message:
        input.errorMessage?.trim() ||
        "Hmm, that didn't look like a valid PDF/link—want to try another?",
    };
  }

  if (input.isSyncingGithub) {
    return {
      mood: 'syncing',
      message: 'Scanning your public repos & mapping skills…',
    };
  }

  if (input.isReadingResume) {
    return {
      mood: 'reading',
      message: 'Reading your resume to pre-fill your links and skills…',
    };
  }

  if (input.transientReaction) {
    const reaction = input.transientReaction;
    switch (reaction.type) {
      case 'impressed': {
        const skillsCount = reaction.skillsCount ?? 0;
        const reposCount = reaction.reposCount ?? 0;
        return {
          mood: 'impressed',
          message:
            reaction.message ??
            `Nice! Pulled ${skillsCount} skills and ${reposCount} repos automatically!`,
        };
      }
      case 'nodding':
        return {
          mood: 'nodding',
          message:
            reaction.message ??
            (reaction.skillName
              ? `Added ${reaction.skillName}! Recruiters search for that a lot.`
              : 'Added! Recruiters search for that a lot.'),
        };
      case 'supportive':
        return {
          mood: 'supportive',
          message:
            reaction.message ??
            'No worries at all—you can always add this later from your Dashboard.',
        };
      case 'curious':
        return {
          mood: 'curious',
          message:
            reaction.message ??
            (reaction.intent
              ? getIntentReaction(reaction.intent).reaction
              : 'Ooh, good choice—tell me more!'),
        };
    }
  }

  if (input.isIdleSleepy) {
    return {
      mood: 'sleepy',
      message: "Still here whenever you're ready—even 1 step boosts your visibility!",
    };
  }

  if (input.skippedStep || input.hasZeroGithubRepos) {
    return {
      mood: 'supportive',
      message: 'No worries at all—you can always add this later from your Dashboard.',
    };
  }

  if (input.isTyping) {
    return {
      mood: 'listening',
      message: 'Looking good—keep it crisp and authentic.',
    };
  }

  if (input.isHoveringIntent || Boolean(input.activeField)) {
    return {
      mood: 'curious',
      message: 'Ooh, good choice—tell me more!',
    };
  }

  switch (input.step) {
    case 5:
      return {
        mood: 'celebrating',
        message: 'Boom! Your ELITE showcase is live and ready!',
      };
    case 0:
      return {
        mood: 'greeting',
        message: getMascotGreeting(
          input.firstName,
          input.branch,
          input.year,
          input.completionPct,
          input.nextMissingLabel,
        ),
      };
    case 1:
      return {
        mood: 'curious',
        message: 'Connect GitHub or drop your coding handles—zero blank canvas!',
      };
    case 2:
      return {
        mood: 'curious',
        message: "Drop your resume PDF and I'll extract your skills and links in seconds.",
      };
    case 3:
      return {
        mood: 'curious',
        message: input.focusIntent
          ? getIntentReaction(input.focusIntent).act34Emphasis
          : 'Pick the stack you love—recruiters search by these skill chips!',
      };
    case 4:
      return {
        mood: 'supportive',
        message: 'Ready for a quick 60-second intro, or save video for later—zero pressure!',
      };
  }
}

export interface UseMascotStateOptions {
  step: OnboardingStepIndex;
  firstName: string;
  branch?: string | null;
  year?: number | null;
  completionPct?: number;
  nextMissingLabel?: string | null;
  focusIntent?: FocusIntent | null;
  isLaunching?: boolean;
  isSyncingGithub?: boolean;
  isReadingResume?: boolean;
  activeField?: string | null;
  isTyping?: boolean;
  isHoveringIntent?: boolean;
  skippedStep?: boolean;
  hasZeroGithubRepos?: boolean;
  inactivityMs?: number;
}

export interface UseMascotStateReturn extends MascotStateResult {
  isIdleSleepy: boolean;
  triggerNod: (skillName?: string) => void;
  triggerImpressed: (skillsCount: number, reposCount: number, message?: string) => void;
  triggerSupportive: (message?: string) => void;
  triggerCurious: (intent?: FocusIntent, message?: string) => void;
  triggerError: (message?: string) => void;
  clearError: () => void;
  recordInteraction: () => void;
}

export function useMascotState(options: UseMascotStateOptions): UseMascotStateReturn {
  const {
    step,
    firstName,
    branch,
    year,
    completionPct,
    nextMissingLabel,
    focusIntent,
    isLaunching,
    isSyncingGithub,
    isReadingResume,
    activeField,
    isTyping,
    isHoveringIntent,
    skippedStep,
    hasZeroGithubRepos,
    inactivityMs = INACTIVITY_SLEEP_MS,
  } = options;

  const [isIdleSleepy, setIsIdleSleepy] = useState(false);
  const [transientReaction, setTransientReaction] = useState<MascotTransientReaction | null>(null);
  const [errorState, setErrorState] = useState<{ active: boolean; message?: string }>({
    active: false,
  });

  const sleepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetSleepTimer = useCallback(() => {
    setIsIdleSleepy(false);
    if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    sleepTimerRef.current = setTimeout(() => {
      setIsIdleSleepy(true);
    }, inactivityMs);
  }, [inactivityMs]);

  const recordInteraction = useCallback(() => {
    resetSleepTimer();
  }, [resetSleepTimer]);

  useEffect(() => {
    resetSleepTimer();
  }, [step, focusIntent, isSyncingGithub, isReadingResume, isLaunching, resetSleepTimer]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return () => {
        if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
        if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current);
        if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
      };
    }

    const handleActivity = () => resetSleepTimer();
    window.addEventListener('pointerdown', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity, { passive: true });
    window.addEventListener('input', handleActivity, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('input', handleActivity);
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
      if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current);
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, [resetSleepTimer]);

  const scheduleTransient = useCallback(
    (reaction: MascotTransientReaction) => {
      resetSleepTimer();
      setErrorState({ active: false });
      setTransientReaction(reaction);
      if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current);
      reactionTimerRef.current = setTimeout(() => {
        setTransientReaction(null);
      }, TRANSIENT_REACTION_MS);
    },
    [resetSleepTimer],
  );

  const triggerNod = useCallback(
    (skillName?: string) => {
      scheduleTransient({ type: 'nodding', skillName });
    },
    [scheduleTransient],
  );

  const triggerImpressed = useCallback(
    (skillsCount: number, reposCount: number, message?: string) => {
      scheduleTransient({ type: 'impressed', skillsCount, reposCount, message });
    },
    [scheduleTransient],
  );

  const triggerSupportive = useCallback(
    (message?: string) => {
      scheduleTransient({ type: 'supportive', message });
    },
    [scheduleTransient],
  );

  const triggerCurious = useCallback(
    (intent?: FocusIntent, message?: string) => {
      scheduleTransient({ type: 'curious', intent, message });
    },
    [scheduleTransient],
  );

  const triggerError = useCallback(
    (message?: string) => {
      resetSleepTimer();
      setErrorState({ active: true, message });
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
      errorTimerRef.current = setTimeout(() => {
        setErrorState({ active: false });
      }, TRANSIENT_ERROR_MS);
    },
    [resetSleepTimer],
  );

  const clearError = useCallback(() => {
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    setErrorState({ active: false });
  }, []);

  const derived = useMemo(
    () =>
      deriveMascotState({
        step,
        firstName,
        branch,
        year,
        completionPct,
        nextMissingLabel,
        focusIntent,
        isLaunching,
        hasValidationError: errorState.active,
        errorMessage: errorState.message,
        isSyncingGithub,
        isReadingResume,
        isIdleSleepy,
        transientReaction,
        activeField,
        isTyping,
        isHoveringIntent,
        skippedStep,
        hasZeroGithubRepos,
      }),
    [
      step,
      firstName,
      branch,
      year,
      completionPct,
      nextMissingLabel,
      focusIntent,
      isLaunching,
      errorState,
      isSyncingGithub,
      isReadingResume,
      isIdleSleepy,
      transientReaction,
      activeField,
      isTyping,
      isHoveringIntent,
      skippedStep,
      hasZeroGithubRepos,
    ],
  );

  return {
    ...derived,
    isIdleSleepy,
    triggerNod,
    triggerImpressed,
    triggerSupportive,
    triggerCurious,
    triggerError,
    clearError,
    recordInteraction,
  };
}
