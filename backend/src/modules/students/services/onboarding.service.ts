import * as repo from '../students.repository';
import { env, isTestEnv } from '../../../config/env';
import { TtlCache } from '../../../utils/ttlCache';
import { onPrismaModelMutation } from '../../../infrastructure/prismaMutationHook';
import { AppError, NotFoundError } from '../../../utils/appError';
import { logger } from '../../../utils/logger';
import { clearPublicStudentCaches } from '../../public';
import { syncAccountFromProfile } from '../../codechef';
import { ActivityService } from '../../admin/services/activity.service';
import { ValidationService } from '../../../services/validation.service';
import { uploadStudentResume } from './resume.service';
import {
  parseResumeBuffer,
  SkillAliasEntry,
  SkillCatalogEntry,
} from './resumeParser.service';
import {
  ApplyOnboardingDraftInput,
  FocusIntent,
  OnboardingProgressInput,
} from '../schemas/onboarding.schema';
import { RESUME_EXTRACTION_UNSUPPORTED } from '../students.errors';
import { getRepoReadmeExcerpt } from '../../github';

const GITHUB_README_TIMEOUT_MS = 2500;
const MAX_PROJECT_SUGGESTIONS = 5;
const MAX_README_EXCERPT_CHARS = 280;

const SKILL_CATALOG_CACHE_TTL_MS = 10 * 60 * 1000;
const skillCatalogCache = new TtlCache<SkillCatalogEntry[]>(SKILL_CATALOG_CACHE_TTL_MS, 4);
const skillAliasCache = new TtlCache<SkillAliasEntry[]>(SKILL_CATALOG_CACHE_TTL_MS, 4);

if (typeof onPrismaModelMutation === 'function') {
  onPrismaModelMutation(['Skill', 'SkillSourceMap'], () => {
    skillCatalogCache.clear();
    skillAliasCache.clear();
  });
}

export const ONBOARDING_INTEREST_DOMAINS = [
  'Web & Mobile',
  'AI & Data Science',
  'Systems & Cloud',
  'Languages & Core CS',
  'Competitive & DSA',
  'Security & Web3',
] as const;

export type OnboardingInterestDomain = (typeof ONBOARDING_INTEREST_DOMAINS)[number];

const CATEGORY_TO_DOMAIN: Record<string, OnboardingInterestDomain> = {
  frontend: 'Web & Mobile',
  backend: 'Web & Mobile',
  mobile: 'Web & Mobile',
  web: 'Web & Mobile',
  'data science & ai': 'AI & Data Science',
  ai: 'AI & Data Science',
  ml: 'AI & Data Science',
  'data science': 'AI & Data Science',
  'devops & cloud': 'Systems & Cloud',
  databases: 'Systems & Cloud',
  testing: 'Systems & Cloud',
  cloud: 'Systems & Cloud',
  systems: 'Systems & Cloud',
  languages: 'Languages & Core CS',
  'core cs': 'Languages & Core CS',
  programming: 'Languages & Core CS',
  competitive: 'Competitive & DSA',
  'competitive coding': 'Competitive & DSA',
  dsa: 'Competitive & DSA',
  algorithms: 'Competitive & DSA',
  security: 'Security & Web3',
  web3: 'Security & Web3',
  cybersecurity: 'Security & Web3',
  blockchain: 'Security & Web3',
};

const INTENT_LABELS: Record<FocusIntent, string> = {
  PLACEMENT: 'Placement',
  HACKATHONS: 'Hackathons',
  OPEN_SOURCE: 'Open Source',
  EXPLORE: 'Exploration',
};

function mapCategoryToDomain(category: string | null): OnboardingInterestDomain {
  if (!category) return 'Languages & Core CS';
  const normalized = category.trim().toLowerCase();
  return CATEGORY_TO_DOMAIN[normalized] || 'Languages & Core CS';
}

export function groupSkillsByInterestDomain(skills: SkillCatalogEntry[]) {
  const buckets = new Map<OnboardingInterestDomain, SkillCatalogEntry[]>();
  for (const domain of ONBOARDING_INTEREST_DOMAINS) {
    buckets.set(domain, []);
  }

  for (const skill of skills) {
    const domain = mapCategoryToDomain(skill.category);
    buckets.get(domain)!.push(skill);
  }

  return ONBOARDING_INTEREST_DOMAINS
    .map((domain) => ({
      domain,
      skills: buckets.get(domain) || [],
    }))
    .filter((group) => group.skills.length > 0);
}

async function getCachedSkillCatalog(): Promise<SkillCatalogEntry[]> {
  const fetcher = () => repo.findAllActiveSkillsForOnboarding();
  if (isTestEnv()) return fetcher();
  return skillCatalogCache.wrap('active_skills', fetcher);
}

async function getCachedSkillAliases(): Promise<SkillAliasEntry[]> {
  const fetcher = async () => {
    const rows = await repo.findAllSkillSourceMapsForOnboarding();
    return rows.map((row) => ({
      alias: row.sourceKey,
      skillName: row.skill.name,
    }));
  };
  if (isTestEnv()) return fetcher();
  return skillAliasCache.wrap('skill_aliases', fetcher);
}

function buildCourseRecommendationReason(
  category: string | null,
  focusIntent: string | null
): string {
  const intentLabel =
    focusIntent && focusIntent in INTENT_LABELS
      ? INTENT_LABELS[focusIntent as FocusIntent]
      : null;

  if (intentLabel && category) {
    return `Matches your ${intentLabel} focus & ${category} track`;
  }
  if (intentLabel) {
    return `Recommended for your ${intentLabel} goal`;
  }
  if (category) {
    return `Popular in ${category}`;
  }
  return 'Recommended next step on LearningHub';
}

function buildDerivedLinkSuggestions(student: {
  profile: { githubUrl: string | null; linkedinUrl: string | null; codechefUrl: string | null; leetcodeUrl: string | null; hackerrankUrl: string | null; codeforcesUrl: string | null; portfolioUrl: string | null } | null;
  githubAccount: { login: string } | null;
  codechefAccount: { handle: string } | null;
}) {
  const profile = student.profile;
  const githubFromAccount = student.githubAccount?.login
    ? `https://github.com/${student.githubAccount.login}`
    : '';
  const codechefFromAccount = student.codechefAccount?.handle
    ? `https://www.codechef.com/users/${student.codechefAccount.handle}`
    : '';

  return {
    githubUrl: profile?.githubUrl || githubFromAccount,
    linkedinUrl: profile?.linkedinUrl || '',
    codechefUrl: profile?.codechefUrl || codechefFromAccount,
    leetcodeUrl: profile?.leetcodeUrl || '',
    hackerrankUrl: profile?.hackerrankUrl || '',
    codeforcesUrl: profile?.codeforcesUrl || '',
    portfolioUrl: profile?.portfolioUrl || '',
  };
}

function truncateText(value: string, maxChars: number): string {
  if (value.length <= maxChars) return value;
  const slice = value.slice(0, maxChars + 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > 40 ? slice.slice(0, lastSpace) : value.slice(0, maxChars);
  return `${cut.trimEnd()}...`;
}

async function getGithubProjectSuggestions(studentId: string, repos: Array<{
  id: string;
  name: string;
  fullName: string;
  description: string | null;
  primaryLanguage: string | null;
  stars: number;
  isShowcased: boolean;
  htmlUrl: string | null;
}>): Promise<Array<{
  id: string;
  name: string;
  fullName: string;
  description: string;
  readmeExcerpt: string | null;
  language: string | null;
  stars: number;
  url: string | null;
  isShowcased: boolean;
}>> {
  const ordered = [...repos]
    .sort((a, b) => {
      if (a.isShowcased !== b.isShowcased) return a.isShowcased ? -1 : 1;
      return (b.stars || 0) - (a.stars || 0);
    })
    .slice(0, MAX_PROJECT_SUGGESTIONS);

  if (ordered.length === 0) return [];

  const suggestions = await Promise.all(
    ordered.map(async (repo) => {
      let readmeExcerpt: string | null = null;
      try {
        const result = await Promise.race([
          getRepoReadmeExcerpt(studentId, repo.id),
          new Promise<null>((resolve) => {
            const timer = setTimeout(() => resolve(null), GITHUB_README_TIMEOUT_MS);
            if (timer.unref) timer.unref();
          }),
        ]);
        if (result && typeof result === 'object' && 'readmeExcerpt' in result) {
          const raw = (result as { readmeExcerpt?: unknown }).readmeExcerpt;
          if (typeof raw === 'string' && raw.trim()) {
            readmeExcerpt = truncateText(raw.trim(), MAX_README_EXCERPT_CHARS);
          }
        }
      } catch (err) {
        // Best-effort only (`ERR-9`): missing README/API issues must not block onboarding.
        logger.warn('[onboarding.service] Failed to load GitHub README excerpt for project suggestion', {
          studentId,
          repoId: repo.id,
          errName: err instanceof Error ? err.name : 'UnknownError',
        });
      }

      const description = (repo.description || '').trim();
      return {
        id: repo.id,
        name: repo.name,
        fullName: repo.fullName,
        description,
        readmeExcerpt,
        language: repo.primaryLanguage || null,
        stars: repo.stars || 0,
        url: repo.htmlUrl || null,
        isShowcased: Boolean(repo.isShowcased),
      };
    })
  );

  return suggestions;
}

function getOnboardingFieldHelp() {
  return {
    achievements: {
      title: 'Achievements',
      description: 'Awards, hackathon wins, scholarships, leadership roles, or notable recognitions. Add a short description so recruiters understand the impact.',
    },
    certificates: {
      title: 'Certificates',
      description: 'Course or professional certificates (e.g., AWS, Coursera, NPTEL). Include issuer and what skill it proves.',
    },
    projects: {
      title: 'Projects',
      description: 'Projects you built or contributed to. A good description explains the problem, what you built, and your tech stack. GitHub README details can be used as a starting point and edited in Resume Builder.',
    },
    links: {
      title: 'Profiles & Links',
      description: 'Connect coding and professional profiles so we can auto-fill your showcase. Confirm or edit any suggested link before saving.',
    },
  } as const;
}

export async function getOnboardingState(
  studentId: string,
  options: { logStarted?: boolean } = {}
) {
  const [student, activeSkills, recommendedRaw] = await Promise.all([
    repo.findStudentOnboardingDetails(studentId),
    getCachedSkillCatalog(),
    env.FEATURE_LEARNINGHUB
      ? repo.findRecommendedCoursesForOnboarding(studentId).catch((err) => {
          logger.warn('[onboarding.service] Failed to load recommended courses', {
            studentId,
            err,
          });
          return [];
        })
      : Promise.resolve([]),
  ]);

  if (!student) {
    throw new NotFoundError('Student account not found.');
  }

  const projectSuggestions = student.githubAccount
    ? await getGithubProjectSuggestions(studentId, student.githubRepos)
    : [];

  if (
    options.logStarted !== false &&
    student.onboardingStatus === 'PENDING' &&
    student.onboardingStep === 0
  ) {
    ActivityService.logNonBlocking({
      category: 'APPLICATION',
      action: 'onboarding_started',
      details: JSON.stringify({ studentId, step: 0 }),
      status: 'INFO',
    });
  }

  const photoUrl =
    student.profile?.photoDriveId || student.profile?.photoUrl
      ? `/api/public/media/photo/${student.profile?.id || student.id}`
      : null;

  const links = {
    githubUrl: student.profile?.githubUrl || '',
    linkedinUrl: student.profile?.linkedinUrl || '',
    codechefUrl: student.profile?.codechefUrl || '',
    leetcodeUrl: student.profile?.leetcodeUrl || '',
    hackerrankUrl: student.profile?.hackerrankUrl || '',
    codeforcesUrl: student.profile?.codeforcesUrl || '',
    portfolioUrl: student.profile?.portfolioUrl || '',
  };

  const derived = {
    links: buildDerivedLinkSuggestions({
      profile: student.profile,
      githubAccount: student.githubAccount ? { login: student.githubAccount.login } : null,
      codechefAccount: student.codechefAccount ? { handle: student.codechefAccount.handle } : null,
    }),
    projectSuggestions,
  };

  const manualSkillIds = (student.profile?.skills || []).map((s) => s.skill.id);
  const derivedGithubSkills = (student.githubSkills || []).map((gs) => ({
    skillId: gs.skill.id,
    name: gs.skill.name,
    category: gs.skill.category,
    repoCount: gs.repoCount,
  }));

  const latestResume = student.resumes?.[0] || null;
  const latestVideo = student.introVideos?.[0] || null;
  const hasResume = Boolean(latestResume?.id && latestResume?.driveFileId);
  const hasVideo = Boolean(latestVideo?.id);
  const hasPhoto = Boolean(photoUrl);
  const hasBio = Boolean(student.profile?.biography && student.profile.biography.trim().length > 0);
  const hasSkills = manualSkillIds.length > 0 || derivedGithubSkills.length > 0;
  const hasLinks =
    Boolean(student.githubAccount) || Object.values(links).some((v) => v.length > 0);

  const pillars = {
    photo: hasPhoto,
    bio: hasBio,
    skills: hasSkills,
    links: hasLinks,
    resume: hasResume,
    video: hasVideo,
  };

  let completionPct = 0;
  if (hasPhoto) completionPct += 15;
  if (hasBio) completionPct += 15;
  if (hasSkills) completionPct += 20;
  if (hasLinks) completionPct += 15;
  if (hasResume) completionPct += 15;
  if (hasVideo) completionPct += 20;

  const completedPillars = Object.values(pillars).filter(Boolean).length;
  const pillarOrder: Array<[keyof typeof pillars, string]> = [
    ['links', 'coding profiles'],
    ['resume', 'resume PDF'],
    ['skills', 'skills'],
    ['bio', 'bio'],
    ['photo', 'profile photo'],
    ['video', 'intro video'],
  ];
  const nextMissing = pillarOrder.find(([key]) => !pillars[key])?.[1] || null;

  const firstName = student.name.trim().split(/\s+/)[0] || student.name;

  return {
    onboarding: {
      status: student.onboardingStatus,
      currentStep: student.onboardingStep,
      focusIntent: student.focusIntent,
      completedAt: student.onboardingCompletedAt,
      dismissedAt: student.onboardingDismissedAt,
    },
    student: {
      firstName,
      name: student.name,
      rollNo: student.rollNo,
      year: student.year,
      branch: student.branch,
      photoUrl,
      photoOffsetX: student.profile?.photoOffsetX ?? 0,
      photoOffsetY: student.profile?.photoOffsetY ?? 0,
      photoZoom: student.profile?.photoZoom ?? 1,
    },
    profile: {
      biography: student.profile?.biography || '',
      isPublic: student.profile?.isPublic ?? false,
      links,
      manualSkillIds,
      derivedGithubSkills,
    },
    integrations: {
      githubConnected: Boolean(student.githubAccount),
      githubLogin: student.githubAccount?.login || null,
      githubSyncStatus: student.githubAccount?.syncStatus || null,
      githubRepoCount: student.githubRepos.length,
      codechefConnected: Boolean(student.codechefAccount),
    },
    assets: {
      hasResume,
      resumeStatus: latestResume?.status || null,
      resumeViewUrl:
        hasResume && latestResume ? `/api/public/media/resume/${latestResume.id}` : null,
      videoStatus: latestVideo?.status || null,
      videoIsPublic: Boolean(latestVideo?.isPublic),
    },
    githubRepos: student.githubRepos.map((r) => ({
      id: r.id,
      name: r.name,
      fullName: r.fullName,
      description: r.description,
      primaryLanguage: r.primaryLanguage,
      stars: r.stars,
      isShowcased: r.isShowcased,
      htmlUrl: r.htmlUrl,
    })),
    codechef: student.codechefAccount
      ? {
          connected: true,
          handle: student.codechefAccount.handle,
          verified: student.codechefAccount.verified,
          currentRating:
            student.codechefAccount.currentRating !== null
              ? Math.round(student.codechefAccount.currentRating)
              : null,
          stars: student.codechefAccount.stars,
          totalSolved: student.codechefAccount.totalSolved,
        }
      : null,
    skillCatalog: groupSkillsByInterestDomain(activeSkills),
    recommendedCourses: recommendedRaw.map((course) => ({
      id: course.id,
      slug: course.slug,
      title: course.title,
      category: course.category,
      level: course.level,
      reason: buildCourseRecommendationReason(course.category, student.focusIntent),
    })),
    derived,
    fieldHelp: getOnboardingFieldHelp(),
    readiness: {
      completionPct,
      completedPillars,
      totalPillars: 6,
      pillars,
      nextMissing,
    },
  };
}

export async function updateOnboardingProgress(
  studentId: string,
  input: OnboardingProgressInput
) {
  const existing = await repo.findStudentById(studentId);
  if (!existing) {
    throw new NotFoundError('Student account not found.');
  }

  const updated = await repo.updateStudentOnboardingProgress(studentId, {
    onboardingStep: input.step,
    ...(input.focusIntent !== undefined ? { focusIntent: input.focusIntent } : {}),
  });

  return {
    onboarding: {
      status: updated.onboardingStatus,
      currentStep: updated.onboardingStep,
      focusIntent: updated.focusIntent,
      completedAt: updated.onboardingCompletedAt,
      dismissedAt: updated.onboardingDismissedAt,
    },
  };
}

export async function applyOnboardingDraft(
  studentId: string,
  input: ApplyOnboardingDraftInput
) {
  const existing = await repo.findStudentById(studentId);
  if (!existing) {
    throw new NotFoundError('Student account not found.');
  }

  await repo.applyOnboardingDraftTransaction(studentId, {
    biography: input.biography,
    links: input.links,
    isPublic: input.isPublic,
    focusIntent: input.focusIntent,
    skillIds: input.skillIds,
    featuredRepoIds: input.featuredRepoIds,
  });

  if (input.links.codechefUrl && env.FEATURE_CODECHEF) {
    try {
      await syncAccountFromProfile(studentId, input.links.codechefUrl);
    } catch (err) {
      // Non-fatal: profile draft is already persisted; CodeChef can re-sync later (`ERR-9`).
      logger.warn('[onboarding.service] Non-fatal CodeChef sync failure during applyDraft', {
        studentId,
        err,
      });
    }
  }

  clearPublicStudentCaches();
  return getOnboardingState(studentId, { logStarted: false });
}

export async function completeOnboarding(studentId: string) {
  const existing = await repo.findStudentOnboardingDetails(studentId);
  if (!existing) {
    throw new NotFoundError('Student account not found.');
  }

  await repo.updateStudentOnboardingProgress(studentId, {
    onboardingStatus: 'COMPLETED',
    onboardingCompletedAt: new Date(),
    onboardingStep: 5,
  });

  clearPublicStudentCaches();
  const state = await getOnboardingState(studentId, { logStarted: false });

  const durationSec = existing.createdAt
    ? Math.max(0, Math.round((Date.now() - new Date(existing.createdAt).getTime()) / 1000))
    : 0;

  ActivityService.logNonBlocking({
    category: 'APPLICATION',
    action: 'onboarding_completed',
    details: JSON.stringify({
      studentId,
      durationSec,
      completionPct: state.readiness.completionPct,
    }),
    status: 'SUCCESS',
  });

  return state;
}

export async function dismissOnboarding(studentId: string) {
  const existing = await repo.findStudentOnboardingDetails(studentId);
  if (!existing) {
    throw new NotFoundError('Student account not found.');
  }

  await repo.updateStudentOnboardingProgress(studentId, {
    onboardingStatus: 'DISMISSED',
    onboardingDismissedAt: new Date(),
  });

  ActivityService.logNonBlocking({
    category: 'APPLICATION',
    action: 'onboarding_dismissed',
    details: JSON.stringify({
      studentId,
      atStep: existing.onboardingStep,
    }),
    status: 'INFO',
  });

  return getOnboardingState(studentId, { logStarted: false });
}

export async function uploadAndExtractResume(
  studentId: string,
  resumeFile: Express.Multer.File
) {
  const validation = await ValidationService.validatePdf(
    resumeFile.buffer,
    resumeFile.originalname,
    resumeFile.size
  );

  if (!validation.valid) {
    throw new AppError(
      RESUME_EXTRACTION_UNSUPPORTED,
      validation.error || 'Resume must be a valid PDF document.',
      400,
      'onboarding.service:uploadAndExtractResume',
      [{ field: 'resume', message: validation.error || 'Invalid PDF document.' }]
    );
  }

  const [resume, skillCatalog, aliasEntries] = await Promise.all([
    uploadStudentResume(studentId, resumeFile),
    getCachedSkillCatalog(),
    getCachedSkillAliases(),
  ]);

  const extraction = await parseResumeBuffer(
    resumeFile.buffer,
    skillCatalog,
    aliasEntries
  );

  ActivityService.logNonBlocking({
    category: 'FILE_UPLOAD',
    action: 'onboarding_resume_extracted',
    details: JSON.stringify({
      studentId,
      status: extraction.status,
    }),
    status: 'SUCCESS',
  });

  return {
    resume: {
      id: resume.id,
      hasFile: resume.hasFile,
      viewUrl: resume.viewUrl,
      filename: resume.filename,
      sizeMb: resume.sizeMb,
      status: resume.status,
    },
    extraction,
  };
}
