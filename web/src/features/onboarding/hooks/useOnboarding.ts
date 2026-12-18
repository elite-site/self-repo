import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { invalidateApiCache } from '@/shared/api/client';
import { ONBOARDING_QUERY_KEY, SESSION_QUERY_KEY } from '@/shared/lib/queryClient';
import { useToast } from '@/shared/ui/Toast';
import { compressImageToWebP } from '@/shared/utils/cropImage';
import { safeUrl } from '@/shared/utils/safeUrl';
import { profileApi } from '@/features/profile/api';
import { videoApi } from '@/features/video/api';
import { onboardingApi } from '../api';
import type {
  ApplyOnboardingDraftPayload,
  FocusIntent,
  LiveCardDraftState,
  OnboardingData,
  OnboardingLinks,
  OnboardingStepIndex,
  ResumeExtractionResult,
} from '../types';
import {
  deriveDraftMerge,
  MAX_MANUAL_SKILLS,
  type LocalOnboardingEdits,
} from '../utils/deriveDraftMerge';
import { clampStep, resolveEntryStep } from '../utils/entryStep';
import { onboardingSfx } from '../utils/soundEffects';

const GITHUB_POLL_INTERVAL_MS = 1_500;
const GITHUB_POLL_MAX_ATTEMPTS = 13; // ~20 seconds max

function validateGithubOAuthUrl(rawUrl: string | null | undefined): string | null {
  const safe = safeUrl(rawUrl, { allowRelative: false, allowMailto: false });
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (parsed.origin === 'https://github.com' && parsed.pathname.startsWith('/login/oauth/')) {
      return safe;
    }
  } catch {
    return null;
  }
  return null;
}
const MAX_FEATURED_REPOS = 5;
const RELATED_QUERY_KEYS = [
  ONBOARDING_QUERY_KEY,
  SESSION_QUERY_KEY,
  ['dashboard'],
  ['profile'],
  ['github'],
  ['codechef'],
  ['resume'],
  ['video'],
] as const;

export interface GithubSyncOutcome {
  skillsCount: number;
  reposCount: number;
  seq: number;
}

export interface UseOnboardingReturn {
  data: OnboardingData | undefined;
  draft: LiveCardDraftState;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  step: OnboardingStepIndex;
  focusIntent: FocusIntent | null;
  localEdits: LocalOnboardingEdits;
  resumeExtraction: ResumeExtractionResult | null;
  isSyncingGithub: boolean;
  isReadingResume: boolean;
  skippedStep: boolean;
  isLaunching: boolean;
  pulseKey: number;
  lastGithubSync: GithubSyncOutcome | null;
  isSavingProgress: boolean;
  isApplyingDraft: boolean;
  isCompleting: boolean;
  isDismissing: boolean;
  isConnectingGithub: boolean;
  isUploadingPhoto: boolean;
  isUploadingVideo: boolean;
  goToStep: (nextStep: OnboardingStepIndex, options?: { skipped?: boolean }) => void;
  selectFocusIntent: (intent: FocusIntent) => Promise<void>;
  updateLocalLinks: (patch: Partial<OnboardingLinks>) => void;
  toggleFeaturedRepo: (repoId: string) => void;
  toggleLocalSkill: (skillId: string) => { added: boolean; capped: boolean };
  setBioEdit: (bio: string) => void;
  setReplaceBioWithResume: (replace: boolean) => void;
  setIgnoredResumeSkills: (ignoredIds: string[]) => void;
  setVisibilityPublic: (isPublic: boolean) => void;
  applyResumeSelections: (payload: {
    selectedSkillIds: string[];
    linksPatch: Partial<OnboardingLinks>;
    applyDraftBio: boolean;
    ignoredSkillIds: string[];
  }) => Promise<void>;
  applyDraft: (payload?: ApplyOnboardingDraftPayload) => Promise<OnboardingData>;
  connectGithub: () => Promise<void>;
  uploadResume: (
    file: File,
    onProgress?: (pct: number) => void,
    signal?: AbortSignal,
  ) => Promise<ResumeExtractionResult>;
  uploadPhoto: (blob: Blob) => Promise<string | null>;
  uploadVideo: (
    file: File,
    onProgress?: (pct: number) => void,
    signal?: AbortSignal,
  ) => Promise<void>;
  completeOnboarding: () => Promise<OnboardingData>;
  dismissOnboarding: () => Promise<void>;
  triggerCardPulse: () => void;
}

function extractFriendlyError(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg;
    }
  }
  return fallback;
}

export function useOnboarding(
  onPhotoChange?: (photoUrl: string | null) => void,
): UseOnboardingReturn {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const stepInitializedRef = useRef(false);
  const githubPollingActiveRef = useRef(false);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [step, setStep] = useState<OnboardingStepIndex>(() => {
    const paramStep = searchParams.get('step');
    if (paramStep !== null && paramStep !== '') {
      const parsed = Number(paramStep);
      if (Number.isFinite(parsed)) return clampStep(parsed);
    }
    return 0;
  });

  const [focusIntent, setFocusIntent] = useState<FocusIntent | null>(null);
  const [localEdits, setLocalEdits] = useState<LocalOnboardingEdits>({});
  const [resumeExtraction, setResumeExtraction] = useState<ResumeExtractionResult | null>(null);
  const [isSyncingGithub, setIsSyncingGithub] = useState(false);
  const [isReadingResume, setIsReadingResume] = useState(false);
  const [skippedStep, setSkippedStep] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const [lastGithubSync, setLastGithubSync] = useState<GithubSyncOutcome | null>(null);

  const query = useQuery<OnboardingData>({
    queryKey: ONBOARDING_QUERY_KEY,
    queryFn: onboardingApi.getOnboarding,
    staleTime: 30_000,
  });

  const invalidateAllOnboardingCaches = useCallback(async () => {
    invalidateApiCache();
    await Promise.all(
      RELATED_QUERY_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
  }, [queryClient]);

  // Hydrate initial step & focusIntent once server data arrives
  useEffect(() => {
    const serverData = query.data;
    if (!serverData) return;

    if (!stepInitializedRef.current) {
      stepInitializedRef.current = true;
      const paramStep = searchParams.get('step');
      if (paramStep !== null && paramStep !== '') {
        const parsed = Number(paramStep);
        setStep(Number.isFinite(parsed) ? clampStep(parsed) : resolveEntryStep(serverData));
      } else {
        // Enter on the first act that still needs data, never behind the step
        // the student saved — no re-asking for what is already on the profile.
        setStep(resolveEntryStep(serverData));
      }
    }

    setFocusIntent((prev) => prev ?? serverData.onboarding.focusIntent);
  }, [query.data, searchParams]);

  const triggerCardPulse = useCallback(() => {
    setPulseKey((prev) => prev + 1);
  }, []);

  // Poll GitHub summary after OAuth callback (?step=1&connected=1)
  useEffect(() => {
    const isConnectedCallback = searchParams.get('connected') === '1';
    if (!isConnectedCallback || githubPollingActiveRef.current) return;

    githubPollingActiveRef.current = true;
    setStep(1);
    setIsSyncingGithub(true);

    // Strip ?connected=1 immediately so browser refresh doesn't restart polling
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('connected');
    nextParams.set('step', '1');
    setSearchParams(nextParams, { replace: true });

    let cancelled = false;
    let attempt = 0;

    const finishSync = async () => {
      await queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEY });
      const fresh = await queryClient.fetchQuery({
        queryKey: ONBOARDING_QUERY_KEY,
        queryFn: onboardingApi.getOnboarding,
      });
      await invalidateAllOnboardingCaches();

      if (cancelled) return;
      setIsSyncingGithub(false);
      setPulseKey((k) => k + 1);
      onboardingSfx.syncComplete();

      const skillsCount = fresh.profile.derivedGithubSkills.length;
      const reposCount = fresh.integrations.githubRepoCount;
      setLastGithubSync((prev) => ({
        skillsCount,
        reposCount,
        seq: (prev?.seq ?? 0) + 1,
      }));
    };

    const pollOnce = async () => {
      if (cancelled) return;
      attempt += 1;

      try {
        const summary = await onboardingApi.getGithubSummary();
        void queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEY });

        const syncRunning =
          summary.syncStatus === 'RUNNING' || summary.syncStatus === 'QUEUED';
        const syncFailed = summary.syncStatus === 'FAILED';
        const landedData =
          summary.connected &&
          !syncRunning &&
          (syncFailed || summary.repoCount > 0 || Boolean(summary.lastSyncedAt));

        if (landedData || attempt >= GITHUB_POLL_MAX_ATTEMPTS) {
          await finishSync();
          return;
        }
      } catch {
        if (attempt >= GITHUB_POLL_MAX_ATTEMPTS) {
          if (!cancelled) setIsSyncingGithub(false);
          return;
        }
      }

      if (!cancelled) {
        pollTimerRef.current = setTimeout(() => {
          void pollOnce();
        }, GITHUB_POLL_INTERVAL_MS);
      }
    };

    void pollOnce();

    return () => {
      cancelled = true;
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [searchParams, setSearchParams, queryClient, invalidateAllOnboardingCaches]);

  const saveProgressMutation = useMutation({
    mutationFn: ({ nextStep, intent }: { nextStep: number; intent?: FocusIntent | null }) =>
      onboardingApi.saveProgress(nextStep, intent),
    onSuccess: (res) => {
      queryClient.setQueryData<OnboardingData>(ONBOARDING_QUERY_KEY, (prev) =>
        prev ? { ...prev, onboarding: res.onboarding } : prev,
      );
      void invalidateAllOnboardingCaches();
    },
    onError: () => {
      // Non-blocking: local step transition still stays responsive; warn gently via toast
      toast('Could not sync step progress right now. Your edits remain safe locally.', {
        variant: 'warning',
      });
    },
  });

  const applyDraftMutation = useMutation({
    mutationFn: (payload: ApplyOnboardingDraftPayload) => onboardingApi.applyDraft(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<OnboardingData>(ONBOARDING_QUERY_KEY, updated);
      setLocalEdits({});
      setPulseKey((k) => k + 1);
      void invalidateAllOnboardingCaches();
    },
    onError: (err) => {
      onboardingSfx.gentleError();
      toast(extractFriendlyError(err, 'Could not save your profile updates. Please try again.'), {
        variant: 'danger',
      });
    },
  });

  const completeMutation = useMutation({
    mutationFn: async () => {
      setIsLaunching(true);
      return onboardingApi.complete();
    },
    onSuccess: async (updated) => {
      queryClient.setQueryData<OnboardingData>(ONBOARDING_QUERY_KEY, updated);
      onboardingSfx.launchFanfare();
      await invalidateAllOnboardingCaches();
      toast('Your ELITE showcase is live!', { variant: 'success' });
    },
    onError: (err) => {
      setIsLaunching(false);
      onboardingSfx.gentleError();
      toast(extractFriendlyError(err, 'Could not complete onboarding. Please try again.'), {
        variant: 'danger',
      });
    },
  });

  const dismissMutation = useMutation({
    mutationFn: () => onboardingApi.dismiss(),
    onSuccess: async () => {
      await invalidateAllOnboardingCaches();
    },
    onError: (err) => {
      toast(extractFriendlyError(err, 'Could not skip right now. Please try again.'), {
        variant: 'danger',
      });
    },
  });

  const connectGithubMutation = useMutation({
    mutationFn: () => onboardingApi.connectGithub(),
    onSuccess: ({ url }) => {
      const validUrl = validateGithubOAuthUrl(url);
      if (!validUrl) {
        toast('Received an invalid GitHub authorization URL.', { variant: 'danger' });
        return;
      }
      window.location.assign(validUrl);
    },
    onError: (err) => {
      onboardingSfx.gentleError();
      toast(extractFriendlyError(err, 'Failed to start GitHub connection. Please try again.'), {
        variant: 'danger',
      });
    },
  });

  const uploadResumeMutation = useMutation({
    mutationFn: async ({
      file,
      onProgress,
      signal,
    }: {
      file: File;
      onProgress?: (pct: number) => void;
      signal?: AbortSignal;
    }) => {
      setIsReadingResume(true);
      return onboardingApi.uploadAndExtractResume(file, onProgress, signal);
    },
    onSuccess: async (result) => {
      setIsReadingResume(false);
      setResumeExtraction(result);
      setLocalEdits((prev) => ({
        ...prev,
        hasResume: true,
        ignoredResumeSkillIds: [],
      }));
      setPulseKey((k) => k + 1);
      onboardingSfx.syncComplete();
      await invalidateAllOnboardingCaches();
      toast('Resume uploaded and scanned!', { variant: 'success' });
    },
    onError: (err) => {
      setIsReadingResume(false);
      onboardingSfx.gentleError();
      toast(extractFriendlyError(err, 'Could not process that PDF resume. Please try another.'), {
        variant: 'danger',
      });
    },
  });

  const uploadPhotoMutation = useMutation({
    mutationFn: async (blob: Blob) => {
      const webpBlob = await compressImageToWebP(blob);
      const formData = new FormData();
      formData.append('photo', webpBlob, 'profile.webp');
      return profileApi.uploadProfilePhoto(formData);
    },
    onSuccess: async (res) => {
      const photoUrl = res.photoUrl ?? null;
      setLocalEdits((prev) => ({ ...prev, hasPhoto: true }));
      if (photoUrl) {
        queryClient.setQueryData<OnboardingData>(ONBOARDING_QUERY_KEY, (prev) =>
          prev
            ? { ...prev, student: { ...prev.student, photoUrl } }
            : prev,
        );
        onPhotoChange?.(photoUrl);
      }
      setPulseKey((k) => k + 1);
      onboardingSfx.chipTap();
      await invalidateAllOnboardingCaches();
      toast('Profile photo updated!', { variant: 'success' });
    },
    onError: (err) => {
      onboardingSfx.gentleError();
      toast(extractFriendlyError(err, 'Could not upload profile photo. Please try again.'), {
        variant: 'danger',
      });
    },
  });

  const uploadVideoMutation = useMutation({
    mutationFn: ({
      file,
      onProgress,
      signal,
    }: {
      file: File;
      onProgress?: (pct: number) => void;
      signal?: AbortSignal;
    }) =>
      videoApi.submitVideoStream(
        file,
        onProgress ? (p) => onProgress(p.pct) : undefined,
        signal,
      ),
    onSuccess: async () => {
      setLocalEdits((prev) => ({ ...prev, hasVideo: true }));
      setPulseKey((k) => k + 1);
      onboardingSfx.syncComplete();
      await invalidateAllOnboardingCaches();
      toast('Intro video uploaded!', { variant: 'success' });
    },
    onError: (err) => {
      onboardingSfx.gentleError();
      toast(extractFriendlyError(err, 'Could not upload video. You can always save it for later.'), {
        variant: 'danger',
      });
    },
  });

  const draft = useMemo(
    () => deriveDraftMerge(query.data, localEdits, resumeExtraction),
    [query.data, localEdits, resumeExtraction],
  );

  const goToStep = useCallback(
    (nextStep: OnboardingStepIndex, options?: { skipped?: boolean }) => {
      const clamped = clampStep(nextStep);
      setSkippedStep(Boolean(options?.skipped));
      setStep(clamped);
      onboardingSfx.stepAdvance();
      saveProgressMutation.mutate({ nextStep: clamped, intent: focusIntent });
    },
    [focusIntent, saveProgressMutation],
  );

  const selectFocusIntent = useCallback(
    async (intent: FocusIntent) => {
      setFocusIntent(intent);
      setSkippedStep(false);
      await saveProgressMutation.mutateAsync({ nextStep: step, intent });
    },
    [saveProgressMutation, step],
  );

  const updateLocalLinks = useCallback((patch: Partial<OnboardingLinks>) => {
    setLocalEdits((prev) => ({
      ...prev,
      links: { ...(prev.links ?? {}), ...patch },
    }));
  }, []);

  const toggleFeaturedRepo = useCallback(
    (repoId: string) => {
      setLocalEdits((prev) => {
        const current =
          prev.featuredRepoIds !== undefined
            ? prev.featuredRepoIds
            : (query.data?.integrations.repos ?? [])
                .filter((r) => r.isShowcased)
                .map((r) => r.id);

        if (current.includes(repoId)) {
          return { ...prev, featuredRepoIds: current.filter((id) => id !== repoId) };
        }
        if (current.length >= MAX_FEATURED_REPOS) {
          return prev;
        }
        return { ...prev, featuredRepoIds: [...current, repoId] };
      });
    },
    [query.data],
  );

  const toggleLocalSkill = useCallback(
    (skillId: string): { added: boolean; capped: boolean } => {
      const currentSelected = draft.selectedSkillIds;
      const alreadySelected = currentSelected.includes(skillId);

      if (alreadySelected) {
        const nextIds = currentSelected.filter((id) => id !== skillId);
        const isResumeSkill = (resumeExtraction?.extraction.matchedSkills ?? []).some(
          (s) => s.id === skillId,
        );
        setLocalEdits((prev) => ({
          ...prev,
          selectedSkillIds: nextIds,
          ignoredResumeSkillIds: isResumeSkill
            ? Array.from(new Set([...(prev.ignoredResumeSkillIds ?? []), skillId]))
            : prev.ignoredResumeSkillIds,
        }));
        return { added: false, capped: false };
      }

      if (currentSelected.length >= MAX_MANUAL_SKILLS) {
        return { added: false, capped: true };
      }

      setLocalEdits((prev) => ({
        ...prev,
        selectedSkillIds: [...currentSelected, skillId],
        ignoredResumeSkillIds: (prev.ignoredResumeSkillIds ?? []).filter(
          (id) => id !== skillId,
        ),
      }));
      return { added: true, capped: false };
    },
    [draft.selectedSkillIds, resumeExtraction],
  );

  const setBioEdit = useCallback((bio: string) => {
    setLocalEdits((prev) => ({
      ...prev,
      biography: bio,
      bioTouched: true,
    }));
  }, []);

  const setReplaceBioWithResume = useCallback((replace: boolean) => {
    setLocalEdits((prev) => ({
      ...prev,
      replaceBioWithResume: replace,
      bioTouched: false,
    }));
  }, []);

  const setIgnoredResumeSkills = useCallback((ignoredIds: string[]) => {
    setLocalEdits((prev) => ({
      ...prev,
      ignoredResumeSkillIds: ignoredIds,
    }));
  }, []);

  const setVisibilityPublic = useCallback((isPublic: boolean) => {
    setLocalEdits((prev) => ({ ...prev, isPublic }));
  }, []);

  const applyDraft = useCallback(
    async (payload?: ApplyOnboardingDraftPayload) => {
      const mergedPayload: ApplyOnboardingDraftPayload = payload ?? {
        biography: draft.biography,
        isPublic: draft.isPublic,
        links: draft.links,
        selectedSkillIds: draft.selectedSkillIds,
        featuredRepoIds: draft.featuredRepoIds,
        focusIntent,
      };
      return applyDraftMutation.mutateAsync(mergedPayload);
    },
    [applyDraftMutation, draft, focusIntent],
  );

  const applyResumeSelections = useCallback(
    async ({
      selectedSkillIds,
      linksPatch,
      applyDraftBio,
      ignoredSkillIds,
    }: {
      selectedSkillIds: string[];
      linksPatch: Partial<OnboardingLinks>;
      applyDraftBio: boolean;
      ignoredSkillIds: string[];
    }) => {
      setIgnoredResumeSkills(ignoredSkillIds);
      setReplaceBioWithResume(applyDraftBio);
      if (Object.keys(linksPatch).length > 0) {
        updateLocalLinks(linksPatch);
      }
      const mergedSkillIds = Array.from(
        new Set([...draft.selectedSkillIds, ...selectedSkillIds]),
      ).filter((id) => !ignoredSkillIds.includes(id));

      await applyDraft({
        links: { ...draft.links, ...linksPatch },
        selectedSkillIds: mergedSkillIds,
        ...(applyDraftBio && draft.resumeDraftBio
          ? { biography: draft.resumeDraftBio }
          : {}),
      });
      setPulseKey((k) => k + 1);
    },
    [
      applyDraft,
      draft.links,
      draft.resumeDraftBio,
      draft.selectedSkillIds,
      setIgnoredResumeSkills,
      setReplaceBioWithResume,
      updateLocalLinks,
    ],
  );

  const connectGithub = useCallback(async () => {
    await connectGithubMutation.mutateAsync();
  }, [connectGithubMutation]);

  const uploadResume = useCallback(
    async (file: File, onProgress?: (pct: number) => void, signal?: AbortSignal) =>
      uploadResumeMutation.mutateAsync({ file, onProgress, signal }),
    [uploadResumeMutation],
  );

  const uploadPhoto = useCallback(
    async (blob: Blob) => {
      const res = await uploadPhotoMutation.mutateAsync(blob);
      return res.photoUrl ?? null;
    },
    [uploadPhotoMutation],
  );

  const uploadVideo = useCallback(
    async (file: File, onProgress?: (pct: number) => void, signal?: AbortSignal) => {
      await uploadVideoMutation.mutateAsync({ file, onProgress, signal });
    },
    [uploadVideoMutation],
  );

  const completeOnboarding = useCallback(
    () => completeMutation.mutateAsync(),
    [completeMutation],
  );

  const dismissOnboarding = useCallback(async () => {
    await dismissMutation.mutateAsync();
  }, [dismissMutation]);

  const refetch = useCallback(() => {
    void query.refetch();
  }, [query]);

  return {
    data: query.data,
    draft,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch,
    step,
    focusIntent,
    localEdits,
    resumeExtraction,
    isSyncingGithub,
    isReadingResume,
    skippedStep,
    isLaunching,
    pulseKey,
    lastGithubSync,
    isSavingProgress: saveProgressMutation.isPending,
    isApplyingDraft: applyDraftMutation.isPending,
    isCompleting: completeMutation.isPending,
    isDismissing: dismissMutation.isPending,
    isConnectingGithub: connectGithubMutation.isPending,
    isUploadingPhoto: uploadPhotoMutation.isPending,
    isUploadingVideo: uploadVideoMutation.isPending,
    goToStep,
    selectFocusIntent,
    updateLocalLinks,
    toggleFeaturedRepo,
    toggleLocalSkill,
    setBioEdit,
    setReplaceBioWithResume,
    setIgnoredResumeSkills,
    setVisibilityPublic,
    applyResumeSelections,
    applyDraft,
    connectGithub,
    uploadResume,
    uploadPhoto,
    uploadVideo,
    completeOnboarding,
    dismissOnboarding,
    triggerCardPulse,
  };
}
