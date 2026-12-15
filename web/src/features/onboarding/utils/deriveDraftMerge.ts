import { normalizeSocialLink, type SocialLinkKind } from '@/shared/utils/socialLinks';
import type {
  LiveCardDraftState,
  MergedSkillBadge,
  OnboardingData,
  OnboardingLinks,
  ResumeExtractionResult,
} from '../types';

export const MAX_MANUAL_SKILLS = 50;
const BIO_MAX_LENGTH = 300;
const READINESS_PILLARS_TOTAL = 6;

export interface LocalOnboardingEdits {
  biography?: string;
  bioTouched?: boolean;
  replaceBioWithResume?: boolean;
  isPublic?: boolean;
  links?: Partial<OnboardingLinks>;
  selectedSkillIds?: string[];
  ignoredResumeSkillIds?: string[];
  featuredRepoIds?: string[];
  hasPhoto?: boolean;
  hasResume?: boolean;
  hasVideo?: boolean;
}

const EMPTY_LINKS: OnboardingLinks = {
  githubUrl: '',
  linkedinUrl: '',
  codechefUrl: '',
  leetcodeUrl: '',
  hackerrankUrl: '',
  codeforcesUrl: '',
  portfolioUrl: '',
};

const LINK_FIELD_KIND: ReadonlyArray<{ field: keyof OnboardingLinks; kind: SocialLinkKind }> = [
  { field: 'githubUrl', kind: 'github' },
  { field: 'linkedinUrl', kind: 'linkedin' },
  { field: 'codechefUrl', kind: 'codechef' },
  { field: 'leetcodeUrl', kind: 'leetcode' },
  { field: 'hackerrankUrl', kind: 'hackerrank' },
  { field: 'codeforcesUrl', kind: 'codeforces' },
  { field: 'portfolioUrl', kind: 'portfolio' },
];

function mergeLinks(
  serverLinks: Partial<OnboardingLinks> | undefined,
  localLinks: Partial<OnboardingLinks> | undefined,
  detectedLinks: Partial<OnboardingLinks> | undefined,
  derivedLinks: Partial<OnboardingLinks> | undefined,
): OnboardingLinks {
  const merged: OnboardingLinks = { ...EMPTY_LINKS };

  for (const { field, kind } of LINK_FIELD_KIND) {
    const localVal = localLinks?.[field];
    const serverVal = serverLinks?.[field];
    const current = localVal !== undefined ? localVal : (serverVal ?? '');

    if (current.trim().length > 0) {
      merged[field] = current;
      continue;
    }

    // Best-effort derived suggestion (e.g. GitHub login / CodeChef handle already known).
    const derived = derivedLinks?.[field];
    if (derived && derived.trim().length > 0) {
      const normalized = normalizeSocialLink(kind, derived);
      merged[field] = normalized.ok ? normalized.value : derived.trim();
      continue;
    }

    const detected = detectedLinks?.[field];
    if (detected && detected.trim().length > 0) {
      const normalized = normalizeSocialLink(kind, detected);
      merged[field] = normalized.ok ? normalized.value : '';
    } else {
      merged[field] = current;
    }
  }

  return merged;
}

function buildSkillLookup(
  serverData: OnboardingData | null | undefined,
  resumeExtraction: ResumeExtractionResult | null | undefined,
): Map<string, { name: string; category: string }> {
  const lookup = new Map<string, { name: string; category: string }>();

  for (const domain of serverData?.skillCatalog ?? []) {
    for (const skill of domain.skills) {
      lookup.set(skill.id, { name: skill.name, category: skill.category });
    }
  }

  for (const derived of serverData?.profile.derivedGithubSkills ?? []) {
    lookup.set(derived.skillId, { name: derived.name, category: derived.category });
  }

  for (const matched of resumeExtraction?.extraction.matchedSkills ?? []) {
    lookup.set(matched.id, { name: matched.name, category: matched.category });
  }

  return lookup;
}

/**
 * Pure non-destructive merge of server onboarding data, user edits, and
 * resume extraction results per Live Intro Studio §19.3.
 */
export function deriveDraftMerge(
  serverData: OnboardingData | null | undefined,
  localEdits: LocalOnboardingEdits = {},
  resumeExtraction: ResumeExtractionResult | null = null,
): LiveCardDraftState {
  const serverBio = serverData?.profile.biography ?? '';
  const bioLocked = serverBio.trim().length > 0;
  const rawDraftBio = resumeExtraction?.extraction.draftBio?.trim() || null;
  const resumeDraftBio = rawDraftBio ? rawDraftBio.slice(0, BIO_MAX_LENGTH) : null;
  const replaceBioWithResume = Boolean(localEdits.replaceBioWithResume);

  let biography: string;
  if (localEdits.bioTouched && localEdits.biography !== undefined) {
    biography = localEdits.biography;
  } else if (bioLocked) {
    biography = replaceBioWithResume && resumeDraftBio ? resumeDraftBio : serverBio;
  } else if (localEdits.biography !== undefined && localEdits.biography.trim().length > 0) {
    biography = localEdits.biography;
  } else {
    biography = resumeDraftBio ?? '';
  }

  const links = mergeLinks(
    serverData?.profile.links,
    localEdits.links,
    resumeExtraction?.extraction.detectedLinks,
    serverData?.derived?.links,
  );

  const ignoredResumeSet = new Set(localEdits.ignoredResumeSkillIds ?? []);
  const resumeSkills = (resumeExtraction?.extraction.matchedSkills ?? []).filter(
    (s) => !ignoredResumeSet.has(s.id),
  );
  const resumeSkillIds = new Set(resumeSkills.map((s) => s.id));

  const baseSkillIds =
    localEdits.selectedSkillIds !== undefined
      ? localEdits.selectedSkillIds
      : (serverData?.profile.manualSkillIds ?? []);

  const dedupedSkillIds: string[] = [];
  const seenIds = new Set<string>();

  for (const id of baseSkillIds) {
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);
    dedupedSkillIds.push(id);
    if (dedupedSkillIds.length >= MAX_MANUAL_SKILLS) break;
  }

  if (dedupedSkillIds.length < MAX_MANUAL_SKILLS) {
    for (const skill of resumeSkills) {
      if (!skill.id || seenIds.has(skill.id)) continue;
      seenIds.add(skill.id);
      dedupedSkillIds.push(skill.id);
      if (dedupedSkillIds.length >= MAX_MANUAL_SKILLS) break;
    }
  }

  const skillLookup = buildSkillLookup(serverData, resumeExtraction);
  const mergedSkills: MergedSkillBadge[] = [];
  const mergedSeenIds = new Set<string>();

  for (const gh of serverData?.profile.derivedGithubSkills ?? []) {
    if (!gh.skillId || mergedSeenIds.has(gh.skillId)) continue;
    mergedSeenIds.add(gh.skillId);
    mergedSkills.push({
      id: gh.skillId,
      name: gh.name,
      category: gh.category,
      source: 'GITHUB',
      repoCount: gh.repoCount,
    });
  }

  for (const id of dedupedSkillIds) {
    if (mergedSeenIds.has(id)) continue;
    mergedSeenIds.add(id);
    const meta = skillLookup.get(id);
    mergedSkills.push({
      id,
      name: meta?.name ?? id,
      category: meta?.category ?? 'General',
      source: resumeSkillIds.has(id) ? 'RESUME' : 'MANUAL',
    });
  }

  const featuredRepoIds =
    localEdits.featuredRepoIds !== undefined
      ? localEdits.featuredRepoIds
      : (serverData?.integrations.repos ?? [])
          .filter((r) => r.isShowcased)
          .map((r) => r.id);

  const hasPhoto = localEdits.hasPhoto ?? Boolean(serverData?.student.photoUrl);
  const hasBio = biography.trim().length > 0;
  const hasSkills = mergedSkills.length > 0;
  const hasLinksOrGithub =
    Boolean(serverData?.integrations.githubConnected) ||
    Boolean(serverData?.integrations.codechefConnected) ||
    Object.values(links).some((value) => Boolean(value?.trim()));
  const hasResume =
    localEdits.hasResume ??
    (Boolean(serverData?.assets.hasResume) || Boolean(resumeExtraction?.resume.hasFile));
  const hasVideo = localEdits.hasVideo ?? Boolean(serverData?.assets.videoStatus);

  const completedPillars = [
    hasPhoto,
    hasBio,
    hasSkills,
    hasLinksOrGithub,
    hasResume,
    hasVideo,
  ].filter(Boolean).length;

  const readinessPct = Math.round((completedPillars / READINESS_PILLARS_TOTAL) * 100);

  return {
    biography,
    bioLocked,
    replaceBioWithResume,
    resumeDraftBio,
    isPublic: localEdits.isPublic ?? serverData?.profile.isPublic ?? true,
    links,
    selectedSkillIds: dedupedSkillIds,
    mergedSkills,
    featuredRepoIds,
    hasPhoto,
    hasBio,
    hasSkills,
    hasLinksOrGithub,
    hasResume,
    hasVideo,
    readinessPct,
  };
}
