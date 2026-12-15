import { client, normalizeError } from '@/shared/api/client';
import type { GithubSummaryResponse } from '@/shared/types';
import type {
  ApplyOnboardingDraftPayload,
  FocusIntent,
  OnboardingData,
  OnboardingDerivedSuggestions,
  OnboardingFieldHelp,
  OnboardingLinks,
  OnboardingProjectSuggestion,
  OnboardingRepoItem,
  OnboardingStepIndex,
  ResumeExtractionResult,
} from '../types';

interface RawBackendRepo {
  id: string;
  name: string;
  fullName?: string;
  description?: string | null;
  primaryLanguage?: string | null;
  language?: string | null;
  stars?: number;
  forks?: number;
  htmlUrl?: string;
  url?: string;
  isShowcased: boolean;
}

interface RawBackendCodechef {
  connected?: boolean;
  handle?: string | null;
  verified?: boolean;
  currentRating?: number | null;
  stars?: number | null;
  totalSolved?: number | null;
}

interface RawOnboardingResponse extends Omit<OnboardingData, 'integrations' | 'derived' | 'fieldHelp'> {
  integrations: OnboardingData['integrations'] & {
    githubLogin?: string | null;
  };
  githubRepos?: RawBackendRepo[];
  codechef?: RawBackendCodechef | null;
  derived?: {
    links?: Partial<OnboardingLinks> | null;
    projectSuggestions?: Array<Partial<OnboardingProjectSuggestion> & { id?: string; name?: string }>;
  } | null;
  fieldHelp?: Partial<OnboardingFieldHelp> | null;
}

function normalizeLinks(raw?: Partial<OnboardingLinks> | null): OnboardingLinks {
  return {
    githubUrl: raw?.githubUrl ?? '',
    linkedinUrl: raw?.linkedinUrl ?? '',
    codechefUrl: raw?.codechefUrl ?? '',
    leetcodeUrl: raw?.leetcodeUrl ?? '',
    hackerrankUrl: raw?.hackerrankUrl ?? '',
    codeforcesUrl: raw?.codeforcesUrl ?? '',
    portfolioUrl: raw?.portfolioUrl ?? '',
  };
}

function normalizeRepos(
  integrationRepos?: OnboardingRepoItem[],
  topLevelRepos?: RawBackendRepo[],
): OnboardingRepoItem[] {
  if (Array.isArray(integrationRepos) && integrationRepos.length > 0) {
    return integrationRepos;
  }
  if (!Array.isArray(topLevelRepos)) {
    return integrationRepos ?? [];
  }
  return topLevelRepos.map((repo) => ({
    id: repo.id,
    name: repo.name,
    description: repo.description ?? null,
    language: repo.language ?? repo.primaryLanguage ?? null,
    stars: repo.stars ?? 0,
    forks: repo.forks,
    url: repo.url ?? repo.htmlUrl,
    isShowcased: Boolean(repo.isShowcased),
  }));
}

function normalizeProjectSuggestions(
  raw?: Array<Partial<OnboardingProjectSuggestion> & { id?: string; name?: string }> | null,
): OnboardingProjectSuggestion[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Partial<OnboardingProjectSuggestion> & { id: string; name: string } =>
      Boolean(item && typeof item.id === 'string' && typeof item.name === 'string')
    )
    .map((item) => ({
      id: item.id,
      name: item.name,
      fullName: item.fullName,
      description: typeof item.description === 'string' ? item.description : '',
      readmeExcerpt: typeof item.readmeExcerpt === 'string' ? item.readmeExcerpt : null,
      language: typeof item.language === 'string' ? item.language : null,
      stars: typeof item.stars === 'number' ? item.stars : 0,
      url: typeof item.url === 'string' ? item.url : null,
      isShowcased: Boolean(item.isShowcased),
    }));
}

function normalizeDerived(raw?: RawOnboardingResponse['derived']): OnboardingDerivedSuggestions | undefined {
  if (!raw) return undefined;
  return {
    links: normalizeLinks(raw.links ?? {}),
    projectSuggestions: normalizeProjectSuggestions(raw.projectSuggestions),
  };
}

function normalizeFieldHelp(raw?: RawOnboardingResponse['fieldHelp']): OnboardingFieldHelp | undefined {
  if (!raw) return undefined;
  const fallback: OnboardingFieldHelp = {
    achievements: { title: 'Achievements', description: 'Awards, hackathons, leadership roles, and notable recognitions.' },
    certificates: { title: 'Certificates', description: 'Professional or course certificates with issuer and proof of skill.' },
    projects: { title: 'Projects', description: 'Projects you built. Describe the problem, your contribution, and tech stack.' },
    links: { title: 'Profiles & Links', description: 'Coding and professional profile links used to auto-fill your showcase.' },
  };
  return {
    achievements: raw.achievements?.title && raw.achievements?.description ? raw.achievements as OnboardingFieldHelp['achievements'] : fallback.achievements,
    certificates: raw.certificates?.title && raw.certificates?.description ? raw.certificates as OnboardingFieldHelp['certificates'] : fallback.certificates,
    projects: raw.projects?.title && raw.projects?.description ? raw.projects as OnboardingFieldHelp['projects'] : fallback.projects,
    links: raw.links?.title && raw.links?.description ? raw.links as OnboardingFieldHelp['links'] : fallback.links,
  };
}

function normalizeOnboardingData(raw: RawOnboardingResponse): OnboardingData {
  const stepNum = Number(raw.onboarding?.currentStep ?? 0);
  const clampedStep = Math.max(0, Math.min(5, Math.round(stepNum))) as OnboardingStepIndex;

  const derived = normalizeDerived(raw.derived);
  const fieldHelp = normalizeFieldHelp(raw.fieldHelp);

  return {
    onboarding: {
      status: raw.onboarding?.status ?? 'PENDING',
      currentStep: clampedStep,
      focusIntent: raw.onboarding?.focusIntent ?? null,
      completedAt: raw.onboarding?.completedAt ?? null,
      dismissedAt: raw.onboarding?.dismissedAt ?? null,
    },
    student: {
      firstName: raw.student?.firstName ?? '',
      name: raw.student?.name ?? '',
      rollNo: raw.student?.rollNo ?? '',
      year: raw.student?.year ?? 1,
      branch: raw.student?.branch ?? '',
      photoUrl: raw.student?.photoUrl ?? null,
    },
    profile: {
      biography: raw.profile?.biography ?? '',
      isPublic: Boolean(raw.profile?.isPublic),
      links: normalizeLinks(raw.profile?.links),
      manualSkillIds: raw.profile?.manualSkillIds ?? [],
      derivedGithubSkills: raw.profile?.derivedGithubSkills ?? [],
    },
    integrations: {
      githubConnected: Boolean(raw.integrations?.githubConnected),
      githubSyncStatus: raw.integrations?.githubSyncStatus ?? 'IDLE',
      githubRepoCount: raw.integrations?.githubRepoCount ?? 0,
      codechefConnected: Boolean(raw.integrations?.codechefConnected),
      codechefHandle: raw.integrations?.codechefHandle ?? raw.codechef?.handle ?? null,
      codechefRating: raw.integrations?.codechefRating ?? raw.codechef?.currentRating ?? null,
      codechefStars: raw.integrations?.codechefStars ?? raw.codechef?.stars ?? null,
      repos: normalizeRepos(raw.integrations?.repos, raw.githubRepos),
    },
    assets: {
      hasResume: Boolean(raw.assets?.hasResume),
      resumeViewUrl: raw.assets?.resumeViewUrl ?? null,
      videoStatus: raw.assets?.videoStatus ?? null,
    },
    skillCatalog: raw.skillCatalog ?? [],
    recommendedCourses: raw.recommendedCourses ?? [],
    ...(derived ? { derived } : {}),
    ...(fieldHelp ? { fieldHelp } : {}),
  };
}

function buildApplyDraftBody(payload: ApplyOnboardingDraftPayload): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  if (payload.biography !== undefined) body.biography = payload.biography;
  if (payload.isPublic !== undefined) body.isPublic = payload.isPublic;
  if (payload.focusIntent !== undefined) body.focusIntent = payload.focusIntent;
  if (payload.selectedSkillIds !== undefined) body.skillIds = payload.selectedSkillIds;
  if (payload.featuredRepoIds !== undefined) body.featuredRepoIds = payload.featuredRepoIds;

  if (payload.links) {
    const linkKeys: Array<keyof OnboardingLinks> = [
      'githubUrl',
      'linkedinUrl',
      'codechefUrl',
      'leetcodeUrl',
      'hackerrankUrl',
      'codeforcesUrl',
      'portfolioUrl',
    ];
    for (const key of linkKeys) {
      const value = payload.links[key];
      if (value !== undefined) {
        body[key] = value;
      }
    }
  }

  return body;
}

export const onboardingApi = {
  async getOnboarding(): Promise<OnboardingData> {
    try {
      const res = await client.get<RawOnboardingResponse>('/student/onboarding');
      return normalizeOnboardingData(res.data);
    } catch (error) {
      throw normalizeError(error);
    }
  },

  async saveProgress(
    step: number,
    focusIntent?: FocusIntent | null,
  ): Promise<{ onboarding: OnboardingData['onboarding'] }> {
    try {
      const res = await client.patch<{ onboarding: OnboardingData['onboarding'] }>(
        '/student/onboarding/progress',
        focusIntent !== undefined ? { step, focusIntent } : { step },
      );
      return res.data;
    } catch (error) {
      throw normalizeError(error);
    }
  },

  async applyDraft(payload: ApplyOnboardingDraftPayload): Promise<OnboardingData> {
    try {
      const res = await client.post<RawOnboardingResponse>(
        '/student/onboarding/apply-draft',
        buildApplyDraftBody(payload),
      );
      return normalizeOnboardingData(res.data);
    } catch (error) {
      throw normalizeError(error);
    }
  },

  async complete(): Promise<OnboardingData> {
    try {
      const res = await client.post<RawOnboardingResponse>('/student/onboarding/complete');
      return normalizeOnboardingData(res.data);
    } catch (error) {
      throw normalizeError(error);
    }
  },

  async dismiss(): Promise<{ success: boolean }> {
    try {
      await client.post('/student/onboarding/dismiss');
      return { success: true };
    } catch (error) {
      throw normalizeError(error);
    }
  },

  async uploadAndExtractResume(
    file: File,
    onProgress?: (pct: number) => void,
    signal?: AbortSignal,
  ): Promise<ResumeExtractionResult> {
    try {
      const formData = new FormData();
      formData.append('resume', file);

      const res = await client.post<ResumeExtractionResult>(
        '/student/onboarding/resume-extract',
        formData,
        {
          signal,
          onUploadProgress: (ev) => {
            if (!onProgress || !ev.total) return;
            const pct = Math.min(100, Math.round((ev.loaded * 100) / ev.total));
            onProgress(pct);
          },
        },
      );
      return res.data;
    } catch (error) {
      throw normalizeError(error);
    }
  },

  async connectGithub(): Promise<{ url: string }> {
    try {
      const res = await client.post<{ url: string }>('/student/github/connect', {
        returnTo: '/onboarding',
      });
      return res.data;
    } catch (error) {
      throw normalizeError(error);
    }
  },

  async getGithubSummary(): Promise<GithubSummaryResponse> {
    try {
      const res = await client.get<GithubSummaryResponse>('/student/github/summary');
      return res.data;
    } catch (error) {
      throw normalizeError(error);
    }
  },

  async updateGithubShowcase(repoIds: string[]): Promise<{ success: boolean }> {
    try {
      const res = await client.put<{ success: boolean }>('/student/github/showcase', {
        repoIds,
      });
      return res.data;
    } catch (error) {
      throw normalizeError(error);
    }
  },
};
