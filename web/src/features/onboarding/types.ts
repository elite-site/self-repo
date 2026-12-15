export type OnboardingStatus = 'PENDING' | 'DISMISSED' | 'COMPLETED';

export type FocusIntent = 'PLACEMENT' | 'HACKATHONS' | 'OPEN_SOURCE' | 'EXPLORE';

export type MascotMood =
  | 'greeting'
  | 'curious'
  | 'listening'
  | 'syncing'
  | 'impressed'
  | 'reading'
  | 'nodding'
  | 'supportive'
  | 'error_gentle'
  | 'sleepy'
  | 'celebrating'
  | 'launching';

export type OnboardingStepIndex = 0 | 1 | 2 | 3 | 4 | 5;

export interface OnboardingSkillItem {
  id: string;
  name: string;
  category: string;
  source?: 'MANUAL' | 'GITHUB' | 'RESUME';
}

export interface SkillCatalogDomain {
  domain: string;
  skills: OnboardingSkillItem[];
}

export interface DerivedGithubSkill {
  skillId: string;
  name: string;
  category: string;
  repoCount: number;
}

export interface OnboardingRepoItem {
  id: string;
  name: string;
  description?: string | null;
  language?: string | null;
  stars: number;
  forks?: number;
  url?: string;
  isShowcased: boolean;
}

export interface OnboardingProjectSuggestion {
  id: string;
  name: string;
  fullName?: string;
  description: string;
  readmeExcerpt?: string | null;
  language?: string | null;
  stars: number;
  url?: string | null;
  isShowcased: boolean;
}

export interface OnboardingFieldHelpItem {
  title: string;
  description: string;
}

export interface OnboardingFieldHelp {
  achievements: OnboardingFieldHelpItem;
  certificates: OnboardingFieldHelpItem;
  projects: OnboardingFieldHelpItem;
  links: OnboardingFieldHelpItem;
}

export interface OnboardingDerivedSuggestions {
  links: Partial<OnboardingLinks>;
  projectSuggestions: OnboardingProjectSuggestion[];
}

export interface OnboardingLinks {
  githubUrl: string;
  linkedinUrl: string;
  codechefUrl: string;
  leetcodeUrl: string;
  hackerrankUrl?: string;
  codeforcesUrl?: string;
  portfolioUrl: string;
}

export type ResumeExtractionStatus = 'EXTRACTED' | 'SCANNED_OR_EMPTY' | 'EXTRACTED_EMPTY';

export interface ResumeExtractionResult {
  resume: {
    id: string;
    hasFile: boolean;
    viewUrl: string;
  };
  extraction: {
    status: ResumeExtractionStatus;
    matchedSkills: OnboardingSkillItem[];
    detectedLinks: Partial<OnboardingLinks>;
    draftBio: string | null;
  };
}

export interface RecommendedCourse {
  id: string;
  slug: string;
  title: string;
  reason: string;
}

export interface OnboardingData {
  onboarding: {
    status: OnboardingStatus;
    currentStep: OnboardingStepIndex;
    focusIntent: FocusIntent | null;
    completedAt: string | null;
    dismissedAt: string | null;
  };
  student: {
    firstName: string;
    name: string;
    rollNo: string;
    year: number;
    branch: string;
    photoUrl: string | null;
  };
  profile: {
    biography: string;
    isPublic: boolean;
    links: OnboardingLinks;
    manualSkillIds: string[];
    derivedGithubSkills: DerivedGithubSkill[];
  };
  integrations: {
    githubConnected: boolean;
    githubSyncStatus: string;
    githubRepoCount: number;
    codechefConnected: boolean;
    codechefHandle?: string | null;
    codechefRating?: number | null;
    codechefStars?: number | null;
    repos?: OnboardingRepoItem[];
  };
  assets: {
    hasResume: boolean;
    resumeViewUrl?: string | null;
    videoStatus: string | null;
  };
  skillCatalog: SkillCatalogDomain[];
  recommendedCourses: RecommendedCourse[];
  derived?: OnboardingDerivedSuggestions;
  fieldHelp?: OnboardingFieldHelp;
}

export interface MergedSkillBadge {
  id: string;
  name: string;
  category: string;
  source: 'GITHUB' | 'RESUME' | 'MANUAL';
  repoCount?: number;
}

export interface LiveCardDraftState {
  biography: string;
  bioLocked: boolean;
  replaceBioWithResume: boolean;
  resumeDraftBio: string | null;
  isPublic: boolean;
  links: OnboardingLinks;
  selectedSkillIds: string[];
  mergedSkills: MergedSkillBadge[];
  featuredRepoIds: string[];
  hasPhoto: boolean;
  hasBio: boolean;
  hasSkills: boolean;
  hasLinksOrGithub: boolean;
  hasResume: boolean;
  hasVideo: boolean;
  readinessPct: number;
}

export interface ApplyOnboardingDraftPayload {
  biography?: string;
  isPublic?: boolean;
  links?: Partial<OnboardingLinks>;
  selectedSkillIds?: string[];
  featuredRepoIds?: string[];
  focusIntent?: FocusIntent | null;
}
