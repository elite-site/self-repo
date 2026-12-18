import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateApiCache } from '@/shared/api';
import { ONBOARDING_QUERY_KEY } from '@/shared/lib/queryClient';
import { useToast } from '@/shared/ui/Toast';
import { resumeBuilderApi } from '../api';
import type { ResumeJobDTO } from '../api';
import type {
  ResumeFormData,
  ResumePrefillDTO,
  ResumeSyncScope,
} from '../types';
import {
  countNewPrefillItems,
  hydrateDraftsToFormData,
  mergePrefillOnLoad,
  syncFromPrefill,
  type NewPrefillSummary,
} from '../utils/mergePrefill';

export type { ResumeFormData, ResumePrefillDTO, ResumeSyncScope };

export const EMPTY_FORM_DATA: ResumeFormData = {
  personal: {
    fullName: '',
    rollNumber: '',
    collegeEmail: '',
    phone: '',
    city: '',
    linkedin: '',
    github: '',
    portfolioUrl: '',
    leetcode: '',
    codechef: '',
    hackerrank: '',
    codeforces: '',
  },
  summary: { careerObjective: '' },
  education: {
    degree: '',
    specialization: '',
    college: '',
    startYear: '',
    endYear: '',
    cgpas: [{ value: '', max: '' }],
    currentSemester: '',
  },
  skills: { languages: [], web: [], databases: [], tools: [], ai: [], other: [] },
  projects: [],
  experience: [],
  achievements: [],
  template: 'ats-1',
};

export const STEP_LABELS: Record<number, string> = {
  1: 'Personal',
  2: 'Summary',
  3: 'Education',
  4: 'Skills',
  5: 'Projects',
  6: 'Experience',
  7: 'Achievements',
  8: 'Review & template',
};

export function extractStepPayload(step: number, formData: ResumeFormData): unknown {
  switch (step) {
    case 1:
      return formData.personal;
    case 2:
      return formData.summary;
    case 3:
      return formData.education;
    case 4:
      return formData.skills;
    case 5:
      return { projects: formData.projects };
    case 6:
      return formData.experience;
    case 7:
      return formData.achievements;
    case 8:
      return { template: formData.template };
    default:
      return formData;
  }
}

export interface UseResumeBuilderReturn {
  step: number;
  data: ResumeFormData;
  setData: (next: ResumeFormData) => void;
  drafts: Map<number, { data: unknown; updatedAt: string }>;
  prefill: ResumePrefillDTO | null;
  newItemsSummary: NewPrefillSummary;
  justSynced: boolean;
  syncing: boolean;
  loading: boolean;
  saving: boolean;
  job: ResumeJobDTO | null;
  jobLoading: boolean;
  error: string | null;
  isComplete: boolean;
  missing: string[];
  goTo: (step: number) => void;
  next: () => void;
  prev: () => void;
  saveCurrent: () => Promise<void>;
  syncFromProfile: (scopes?: ResumeSyncScope[]) => void;
  generatePDF: () => Promise<void>;
  adoptGenerated: () => Promise<void>;
  discardGenerated: () => Promise<void>;
  loadDrafts: () => Promise<void>;
}

const AUTOSAVE_DEBOUNCE_MS = 1200;
const POLL_INTERVAL_MS = 2500;
const MAX_POLL_ERRORS = 5;

export function useResumeBuilder(): UseResumeBuilderReturn {
  const [step, setStep] = useState(1);
  const [data, setDataState] = useState<ResumeFormData>(EMPTY_FORM_DATA);
  const [drafts, setDrafts] = useState<Map<number, { data: unknown; updatedAt: string }>>(new Map());
  const [prefill, setPrefill] = useState<ResumePrefillDTO | null>(null);
  const [justSynced, setJustSynced] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [job, setJob] = useState<ResumeJobDTO | null>(null);
  const [jobLoading, setJobLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncedNoticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const activeJobIdRef = useRef<string | null>(null);
  const pollControllerRef = useRef<AbortController | null>(null);

  const dirtyRef = useRef(false);
  const dataRef = useRef(data);
  const stepRef = useRef(step);
  dataRef.current = data;
  stepRef.current = step;

  const markJustSynced = useCallback(() => {
    setJustSynced(true);
    if (syncedNoticeTimer.current) clearTimeout(syncedNoticeTimer.current);
    syncedNoticeTimer.current = setTimeout(() => {
      setJustSynced(false);
    }, 3500);
  }, []);

  const saveCurrent = useCallback(async (): Promise<void> => {
    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current);
      autosaveTimer.current = null;
    }
    setSaving(true);
    try {
      const payload = extractStepPayload(stepRef.current, dataRef.current);
      await resumeBuilderApi.saveDraft(stepRef.current, payload);
      dirtyRef.current = false;
    } catch (err: unknown) {
      const status = (err as { status?: number; response?: { status?: number } })?.status
        ?? (err as { response?: { status?: number } })?.response?.status;
      // 400 validation errors happen naturally while a student is partway through required fields.
      if (status !== 400) {
        showToast('Draft could not be saved automatically. Changes are kept in this tab.', 'error');
      }
    } finally {
      setSaving(false);
    }
  }, [showToast]);

  const scheduleAutosave = useCallback(() => {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      void saveCurrent();
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [saveCurrent]);

  const setData = useCallback((next: ResumeFormData) => {
    dirtyRef.current = true;
    setDataState(next);
    scheduleAutosave();
  }, [scheduleAutosave]);

  // Persist step changes only when user has edited data.
  useEffect(() => {
    if (loading || !dirtyRef.current) return;
    void saveCurrent();
  }, [step, loading, saveCurrent]);

  const loadDrafts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [draftsResult, prefillResult] = await Promise.allSettled([
        resumeBuilderApi.listDrafts(),
        resumeBuilderApi.getPrefill(),
      ]);

      const fetchedDrafts = draftsResult.status === 'fulfilled' ? draftsResult.value.drafts : [];
      const fetchedPrefill = prefillResult.status === 'fulfilled' ? prefillResult.value.prefill : null;
      setPrefill(fetchedPrefill);

      const map = new Map<number, { data: unknown; updatedAt: string }>();
      for (const d of fetchedDrafts) {
        map.set(d.step, { data: d.data, updatedAt: d.updatedAt });
      }
      setDrafts(map);

      const { formData: hydrated, savedSteps } = hydrateDraftsToFormData(fetchedDrafts, EMPTY_FORM_DATA);
      const { formData: merged, autoGrabbedCount } = mergePrefillOnLoad(
        hydrated,
        savedSteps,
        fetchedPrefill,
      );

      if (fetchedDrafts.length > 0) {
        const highestStep = Math.max(...fetchedDrafts.map((d) => d.step));
        setStep(Math.min(8, Math.max(1, highestStep)));
      }
      setDataState(merged);
      if (autoGrabbedCount > 0) {
        markJustSynced();
      }

      if (draftsResult.status === 'rejected') {
        setError('Could not load your drafts. You can still fill in the form.');
      }
    } catch {
      setError('Could not load your drafts. You can still fill in the form.');
    } finally {
      setLoading(false);
    }
  }, [markJustSynced]);

  useEffect(() => {
    void loadDrafts();
  }, [loadDrafts]);

  const syncFromProfile = useCallback((scopes?: ResumeSyncScope[]) => {
    if (!prefill) {
      showToast('No profile or portfolio data available to sync yet.', 'info');
      return;
    }
    setSyncing(true);
    try {
      const { next, added } = syncFromPrefill(dataRef.current, prefill, scopes);
      if (added.total === 0) {
        showToast('Everything from your profile & portfolio is already in your resume.', 'info');
        return;
      }
      setData(next);
      markJustSynced();
      const parts: string[] = [];
      if (added.links > 0) parts.push(`${added.links} link${added.links > 1 ? 's' : ''}`);
      if (added.skills > 0) parts.push(`${added.skills} skill${added.skills > 1 ? 's' : ''}`);
      if (added.projects > 0) parts.push(`${added.projects} project${added.projects > 1 ? 's' : ''}`);
      if (added.achievements > 0) {
        parts.push(`${added.achievements} achievement${added.achievements > 1 ? 's' : ''}/certificate${added.achievements > 1 ? 's' : ''}`);
      }
      showToast(`Grabbed ${parts.join(', ')} from your profile & portfolio.`);
    } finally {
      setSyncing(false);
    }
  }, [prefill, setData, markJustSynced, showToast]);

  const newItemsSummary = useMemo(
    () => countNewPrefillItems(data, prefill),
    [data, prefill],
  );

  const goTo = useCallback((nextStep: number) => {
    setStep(Math.min(8, Math.max(1, nextStep)));
  }, []);

  const next = useCallback(() => setStep((s) => Math.min(8, s + 1)), []);
  const prev = useCallback(() => setStep((s) => Math.max(1, s - 1)), []);

  // ---- validation helpers -------------------------------------------------
  const requiredPersonal = [
    'fullName', 'collegeEmail', 'phone', 'city',
  ] as const;

  const computeMissing = (d: ResumeFormData): string[] => {
    const missingFields: string[] = [];
    for (const f of requiredPersonal) {
      if (!d.personal[f as keyof ResumeFormData['personal']]?.toString().trim()) {
        missingFields.push(f);
      }
    }
    if (d.skills.languages.length + d.skills.web.length + d.skills.databases.length +
      d.skills.tools.length + d.skills.ai.length + d.skills.other.length < 3) {
      missingFields.push('skills');
    }
    if (d.projects.length === 0 && d.experience.length === 0 && d.achievements.length === 0) {
      missingFields.push('projects');
    }
    return missingFields;
  };

  const isComplete = computeMissing(data).length === 0;
  const missing = computeMissing(data);

  const pollJob = useCallback((id: string) => {
    if (pollTimer.current) {
      clearTimeout(pollTimer.current);
      pollTimer.current = null;
    }
    pollControllerRef.current?.abort();
    activeJobIdRef.current = id;
    let consecutiveErrors = 0;

    const fetchStatus = async () => {
      if (!isMountedRef.current || activeJobIdRef.current !== id) return;
      const controller = new AbortController();
      pollControllerRef.current = controller;

      try {
        const res = await resumeBuilderApi.getJobStatus(id, controller.signal);
        if (!isMountedRef.current || activeJobIdRef.current !== id || controller.signal.aborted) {
          return;
        }
        consecutiveErrors = 0;
        const j = res.job;
        setJob(j);
        if (j.status === 'QUEUED' || j.status === 'RENDERING') {
          pollTimer.current = setTimeout(() => void fetchStatus(), POLL_INTERVAL_MS);
        } else if (j.status === 'DONE') {
          showToast('Your resume PDF is ready!');
        } else if (j.status === 'FAILED') {
          showToast('PDF build failed. We have emailed you what to do next.', 'error');
        }
      } catch (err: unknown) {
        if (!isMountedRef.current || activeJobIdRef.current !== id || controller.signal.aborted) {
          return;
        }
        const status =
          (err as { status?: number; response?: { status?: number } })?.status ??
          (err as { response?: { status?: number } })?.response?.status;

        if (status === 401 || status === 403 || status === 404) {
          activeJobIdRef.current = null;
          setError('Unable to check PDF build status. Please generate again or refresh.');
          showToast('PDF build status is unavailable.', 'error');
          return;
        }

        consecutiveErrors += 1;
        if (consecutiveErrors >= MAX_POLL_ERRORS) {
          activeJobIdRef.current = null;
          setError('Lost connection while checking PDF build status. Please try again.');
          showToast('Could not check PDF build status.', 'error');
          return;
        }

        const backoffMs =
          consecutiveErrors === 1 ? POLL_INTERVAL_MS : consecutiveErrors === 2 ? 5000 : 10000;
        pollTimer.current = setTimeout(() => void fetchStatus(), backoffMs);
      }
    };
    void fetchStatus();
  }, [showToast]);

  // ---- job creation -------------------------------------------------------
  const generatePDF = useCallback(async (): Promise<void> => {
    setError(null);
    setJobLoading(true);
    try {
      const res = await resumeBuilderApi.createJob(data);
      setJob({
        id: res.jobId,
        status: res.status,
        template: data.template,
        filePath: null,
        errorSummary: null,
        attempt: 0,
        maxAttempts: 3,
        retryAt: null,
        emailedAt: null,
        adoptedAt: null,
        discardedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        queuePosition: res.queuePosition ?? null,
        downloadUrl: null,
      });
      if ((res.totalQueued ?? 0) > 5) {
        showToast('High demand right now — your PDF is queued and will be ready soon.', 'info');
      }
      void pollJob(res.jobId);
    } catch (err: unknown) {
      const apiErr = err as { status?: number; code?: string; message?: string; details?: unknown };
      if (apiErr.status === 400 && Array.isArray(apiErr.details)) {
        setError('Please fix the fields below and try again.');
        showToast('Resume incomplete — see the highlighted fields.', 'error');
      } else if (apiErr.status === 429) {
        setError('Daily generation limit reached. Try again tomorrow.');
        showToast('Daily limit reached.', 'error');
      } else {
        setError('Could not start the PDF build. Please try again.');
        showToast('Build could not be started.', 'error');
      }
    } finally {
      setJobLoading(false);
    }
  }, [data, pollJob, showToast]);

  // Cleanup timers and active polling on unmount.
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activeJobIdRef.current = null;
      pollControllerRef.current?.abort();
      pollControllerRef.current = null;
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
      if (pollTimer.current) clearTimeout(pollTimer.current);
      if (syncedNoticeTimer.current) clearTimeout(syncedNoticeTimer.current);
    };
  }, []);

  const invalidateShowcaseResumeCaches = useCallback(() => {
    invalidateApiCache();
    void queryClient.invalidateQueries({ queryKey: ['resume'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['profile'] });
    void queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEY });
  }, [queryClient]);

  const adoptGenerated = useCallback(async (): Promise<void> => {
    if (!job?.id) return;
    setJobLoading(true);
    try {
      await resumeBuilderApi.adoptJob(job.id);
      showToast('Saved as your official showcase resume.');
      setJob((prevJob) => prevJob ? { ...prevJob, status: 'DONE', adoptedAt: new Date().toISOString() } : prevJob);
      invalidateShowcaseResumeCaches();
    } catch {
      showToast('Could not save this resume as your showcase resume.', 'error');
    } finally {
      setJobLoading(false);
    }
  }, [job?.id, showToast, invalidateShowcaseResumeCaches]);

  const discardGenerated = useCallback(async (): Promise<void> => {
    if (!job?.id) return;
    activeJobIdRef.current = null;
    if (pollTimer.current) {
      clearTimeout(pollTimer.current);
      pollTimer.current = null;
    }
    pollControllerRef.current?.abort();
    setJobLoading(true);
    try {
      await resumeBuilderApi.discardJob(job.id);
      showToast('Generated resume removed. A copy was emailed when possible.');
      setJob(null);
      invalidateShowcaseResumeCaches();
    } catch {
      showToast('Could not remove the generated resume.', 'error');
    } finally {
      setJobLoading(false);
    }
  }, [job?.id, showToast, invalidateShowcaseResumeCaches]);

  return {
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
    loadDrafts,
  };
}
