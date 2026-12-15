import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateApiCache } from '@/shared/api';
import { ONBOARDING_QUERY_KEY } from '@/shared/lib/queryClient';
import { useToast } from '@/shared/ui/Toast';
import { resumeBuilderApi } from '../api';
import type { ResumeJobDTO } from '../api';

export interface ResumeFormData {
  personal: {
    fullName: string;
    rollNumber: string;
    collegeEmail: string;
    phone: string;
    city: string;
    linkedin: string;
    github: string;
    portfolioUrl: string;
  };
  summary: { careerObjective: string };
  education: {
    degree: string;
    specialization: string;
    college: string;
    startYear: string;
    endYear: string;
    cgpas: Array<{ value: string; max: string }>;
    currentSemester: string;
  };
  skills: {
    languages: string[];
    web: string[];
    databases: string[];
    tools: string[];
    ai: string[];
    other: string[];
  };
  projects: Array<{
    title: string;
    techStack: string[];
    bullets: string[];
    link: string;
    startDate: string;
    endDate: string;
  }>;
  experience: Array<{
    role: string;
    company: string;
    dates: string;
    bullets: string[];
  }>;
  achievements: Array<{
    title: string;
    type: 'certification' | 'competition' | 'leadership' | 'event' | 'coursework';
    organization: string;
    date: string;
    detail: string;
  }>;
  template: string;
}

export const EMPTY_FORM_DATA: ResumeFormData = {
  personal: {
    fullName: '', rollNumber: '', collegeEmail: '', phone: '', city: '',
    linkedin: '', github: '', portfolioUrl: '',
  },
  summary: { careerObjective: '' },
  education: {
    degree: '', specialization: '', college: '', startYear: '', endYear: '',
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
  1: 'Personal', 2: 'Summary', 3: 'Education', 4: 'Skills',
  5: 'Projects', 6: 'Experience', 7: 'Achievements', 8: 'Review & template',
};

export interface UseResumeBuilderReturn {
  step: number;
  data: ResumeFormData;
  setData: (next: ResumeFormData) => void;
  drafts: Map<number, { data: unknown; updatedAt: string }>;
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
  generatePDF: () => Promise<void>;
  adoptGenerated: () => Promise<void>;
  discardGenerated: () => Promise<void>;
  loadDrafts: () => Promise<void>;
}

const AUTOSAVE_DEBOUNCE_MS = 1200;
const POLL_INTERVAL_MS = 2500;

export function useResumeBuilder(): UseResumeBuilderReturn {
  const [step, setStep] = useState(1);
  const [data, setDataState] = useState<ResumeFormData>(EMPTY_FORM_DATA);
  const [drafts, setDrafts] = useState<Map<number, { data: unknown; updatedAt: string }>>(new Map());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [job, setJob] = useState<ResumeJobDTO | null>(null);
  const [jobLoading, setJobLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dirtyRef = useRef(false);
  const dataRef = useRef(data);
  const stepRef = useRef(step);
  dataRef.current = data;
  stepRef.current = step;

  const saveCurrent = useCallback(async (): Promise<void> => {
    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current);
      autosaveTimer.current = null;
    }
    setSaving(true);
    try {
      await resumeBuilderApi.saveDraft(stepRef.current, dataRef.current);
      dirtyRef.current = false;
    } catch {
      // Autosave is non-fatal (ERR-9): keep local changes and inform the user.
      showToast('Draft could not be saved automatically. Changes are kept in this tab.', 'error');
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
      const res = await resumeBuilderApi.listDrafts();
      const map = new Map<number, { data: unknown; updatedAt: string }>();
      for (const d of res.drafts) {
        map.set(d.step, { data: d.data, updatedAt: d.updatedAt });
      }
      setDrafts(map);
      // Hydrate from the "latest" draft (highest step with data) so the user resumes.
      const entries = [...map.entries()].sort((a, b) => b[0] - a[0]);
      const latest = entries.find(([, v]) => v.data && typeof v.data === 'object');
      if (latest) {
        const [latestStep, value] = latest;
        setStep(latestStep);
        setDataState({ ...EMPTY_FORM_DATA, ...(value.data as object) } as ResumeFormData);
      }
    } catch {
      setError('Could not load your drafts. You can still fill in the form.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDrafts();
  }, [loadDrafts]);

  const goTo = useCallback((next: number) => {
    setStep(Math.min(8, Math.max(1, next)));
  }, []);

  const next = useCallback(() => setStep((s) => Math.min(8, s + 1)), []);
  const prev = useCallback(() => setStep((s) => Math.max(1, s - 1)), []);

  // ---- validation helpers -------------------------------------------------
  const requiredPersonal = [
    'fullName', 'collegeEmail', 'phone', 'city',
  ] as const;

  const computeMissing = (d: ResumeFormData): string[] => {
    const missing: string[] = [];
    for (const f of requiredPersonal) {
      if (!d.personal[f as keyof ResumeFormData['personal']]?.toString().trim()) {
        missing.push(f);
      }
    }
    if (d.skills.languages.length + d.skills.web.length + d.skills.databases.length +
      d.skills.tools.length + d.skills.ai.length + d.skills.other.length < 3) {
      missing.push('skills');
    }
    if (d.projects.length === 0 && d.experience.length === 0 && d.achievements.length === 0) {
      missing.push('projects');
    }
    return missing;
  };

  const isComplete = computeMissing(data).length === 0;
  const missing = computeMissing(data);

  const pollJob = useCallback((id: string) => {
    if (pollTimer.current) clearTimeout(pollTimer.current);
    const fetchStatus = async () => {
      try {
        const res = await resumeBuilderApi.getJobStatus(id);
        const j = res.job;
        setJob(j);
        if (j.status === 'QUEUED' || j.status === 'RENDERING') {
          pollTimer.current = setTimeout(() => void fetchStatus(), POLL_INTERVAL_MS);
        } else if (j.status === 'DONE') {
          showToast('Your resume PDF is ready!');
        } else if (j.status === 'FAILED') {
          showToast('PDF build failed. We have emailed you what to do next.', 'error');
        }
      } catch {
        // Retry on next interval; network blips shouldn't kill the poll.
        pollTimer.current = setTimeout(() => void fetchStatus(), POLL_INTERVAL_MS);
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

  // Cleanup timers on unmount.
  useEffect(() => {
    return () => {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
      if (pollTimer.current) clearTimeout(pollTimer.current);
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
      setJob((prev) => prev ? { ...prev, status: 'DONE', adoptedAt: new Date().toISOString() } : prev);
      invalidateShowcaseResumeCaches();
    } catch {
      showToast('Could not save this resume as your showcase resume.', 'error');
    } finally {
      setJobLoading(false);
    }
  }, [job?.id, showToast, invalidateShowcaseResumeCaches]);

  const discardGenerated = useCallback(async (): Promise<void> => {
    if (!job?.id) return;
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
    step, data, setData, drafts, loading, saving, job, jobLoading,
    error, isComplete, missing, goTo, next, prev, saveCurrent, generatePDF,
    adoptGenerated, discardGenerated, loadDrafts,
  };
}
