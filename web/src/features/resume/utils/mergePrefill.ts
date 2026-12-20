import type {
  ResumeAchievementItem,
  ResumeFormData,
  ResumePrefillDTO,
  ResumeSyncScope,
} from '../types';
import { shortenToOneLine } from './shortenDescription';

export interface NewPrefillSummary {
  links: number;
  skills: number;
  projects: number;
  achievements: number;
  total: number;
}

export interface SyncResult {
  next: ResumeFormData;
  added: {
    links: number;
    skills: number;
    projects: number;
    achievements: number;
    total: number;
  };
}

type PersonalStringKey = Exclude<keyof ResumeFormData['personal'], 'includePhoto'>;

const PERSONAL_KEYS: PersonalStringKey[] = [
  'fullName',
  'rollNumber',
  'collegeEmail',
  'phone',
  'city',
  'linkedin',
  'github',
  'portfolioUrl',
  'leetcode',
  'codechef',
  'hackerrank',
  'codeforces',
  'photoUrl',
];

const LINK_KEYS: PersonalStringKey[] = [
  'linkedin',
  'github',
  'portfolioUrl',
  'leetcode',
  'codechef',
  'hackerrank',
  'codeforces',
];

const SKILL_GROUPS: Array<keyof ResumeFormData['skills']> = [
  'languages',
  'web',
  'databases',
  'tools',
  'ai',
  'other',
];

function totalSkillCount(skills: ResumeFormData['skills']): number {
  return SKILL_GROUPS.reduce((sum, k) => sum + (skills[k]?.length ?? 0), 0);
}

function achievementIdentity(item: Pick<ResumeAchievementItem, 'sourceKey' | 'title' | 'organization'>): string {
  if (item.sourceKey) return `src:${item.sourceKey}`;
  return `txt:${item.title.trim().toLowerCase()}::${item.organization.trim().toLowerCase()}`;
}

function achievementTextKey(item: Pick<ResumeAchievementItem, 'title' | 'organization'>): string {
  return `${item.title.trim().toLowerCase()}::${item.organization.trim().toLowerCase()}`;
}

function projectIdentity(item: { title: string; link?: string }): string {
  const link = (item.link ?? '').trim().toLowerCase();
  if (link) return `url:${link}`;
  return `title:${item.title.trim().toLowerCase()}`;
}

function toCleanAchievement(item: ResumeAchievementItem): ResumeAchievementItem {
  return {
    title: item.title,
    type: item.type,
    organization: item.organization,
    date: item.date,
    detail: shortenToOneLine(item.detail, 140),
    ...(item.sourceKey ? { sourceKey: item.sourceKey } : {}),
  };
}

/**
 * Reconstruct ResumeFormData from saved per-step drafts (with legacy full-object fallback).
 */
export function hydrateDraftsToFormData(
  drafts: Array<{ step: number; data: unknown }>,
  base: ResumeFormData,
): { formData: ResumeFormData; savedSteps: Set<number> } {
  const savedSteps = new Set<number>();
  let next: ResumeFormData = {
    ...base,
    personal: { ...base.personal },
    summary: { ...base.summary },
    education: { ...base.education, cgpas: [...base.education.cgpas] },
    skills: {
      languages: [...base.skills.languages],
      web: [...base.skills.web],
      databases: [...base.skills.databases],
      tools: [...base.skills.tools],
      ai: [...base.skills.ai],
      other: [...base.skills.other],
    },
    projects: [...base.projects],
    experience: [...base.experience],
    achievements: [...base.achievements],
  };

  const sorted = [...drafts].sort((a, b) => a.step - b.step);
  for (const d of sorted) {
    if (!d.data || typeof d.data !== 'object') continue;
    savedSteps.add(d.step);
    const raw = d.data as Record<string, unknown>;

    // Legacy drafts stored the entire ResumeFormData object under a single step.
    if ('personal' in raw && 'education' in raw && 'skills' in raw) {
      const full = raw as Partial<ResumeFormData>;
      next = {
        ...next,
        ...full,
        personal: { ...next.personal, ...(full.personal ?? {}) },
        summary: { ...next.summary, ...(full.summary ?? {}) },
        education: { ...next.education, ...(full.education ?? {}) },
        skills: { ...next.skills, ...(full.skills ?? {}) },
        projects: Array.isArray(full.projects) ? full.projects : next.projects,
        experience: Array.isArray(full.experience) ? full.experience : next.experience,
        achievements: Array.isArray(full.achievements) ? full.achievements : next.achievements,
      };
      continue;
    }

    switch (d.step) {
      case 1:
        next.personal = { ...next.personal, ...(raw as Partial<ResumeFormData['personal']>) };
        break;
      case 2:
        next.summary = { ...next.summary, ...(raw as Partial<ResumeFormData['summary']>) };
        break;
      case 3:
        next.education = { ...next.education, ...(raw as Partial<ResumeFormData['education']>) };
        break;
      case 4:
        next.skills = { ...next.skills, ...(raw as Partial<ResumeFormData['skills']>) };
        break;
      case 5: {
        const projectsVal = (raw as { projects?: ResumeFormData['projects'] }).projects;
        if (Array.isArray(projectsVal)) next.projects = projectsVal;
        break;
      }
      case 6:
        if (Array.isArray(d.data)) next.experience = d.data as ResumeFormData['experience'];
        break;
      case 7:
        if (Array.isArray(d.data)) next.achievements = d.data as ResumeFormData['achievements'];
        break;
      case 8: {
        const tmpl = (raw as { template?: string }).template;
        if (typeof tmpl === 'string' && tmpl.trim()) next.template = tmpl;
        const order = (raw as { sectionOrder?: ResumeFormData['sectionOrder'] }).sectionOrder;
        if (order === 'fresher' || order === 'experienced') next.sectionOrder = order;
        break;
      }
    }
  }

  return { formData: next, savedSteps };
}

/**
 * Non-destructive automatic prefill on initial load.
 * Never overwrites non-empty fields or explicitly saved steps.
 */
export function mergePrefillOnLoad(
  draftData: ResumeFormData,
  savedSteps: Set<number>,
  prefill: ResumePrefillDTO | null | undefined,
): { formData: ResumeFormData; autoGrabbedCount: number } {
  if (!prefill) return { formData: draftData, autoGrabbedCount: 0 };

  let autoGrabbedCount = 0;

  const personal = { ...draftData.personal };
  for (const key of PERSONAL_KEYS) {
    const current = (personal[key] ?? '').trim();
    const incoming = (prefill.personal?.[key] ?? '').trim();
    if (!current && incoming) {
      personal[key] = incoming;
      autoGrabbedCount += 1;
    }
  }

  const summary = { ...draftData.summary };
  if (!summary.careerObjective.trim() && prefill.summary?.careerObjective?.trim()) {
    summary.careerObjective = prefill.summary.careerObjective.trim();
    autoGrabbedCount += 1;
  }

  const education = {
    ...draftData.education,
    cgpas: draftData.education.cgpas.length > 0 ? draftData.education.cgpas : [{ value: '', max: '10' }],
  };
  const eduFields: Array<'degree' | 'specialization' | 'college' | 'startYear' | 'endYear' | 'currentSemester'> = [
    'degree',
    'specialization',
    'college',
    'startYear',
    'endYear',
    'currentSemester',
  ];
  for (const key of eduFields) {
    const current = (education[key] ?? '').trim();
    const incoming = (prefill.education?.[key] ?? '').trim();
    if (!current && incoming) {
      education[key] = incoming;
      autoGrabbedCount += 1;
    }
  }

  let skills = draftData.skills;
  if (!savedSteps.has(4) && totalSkillCount(draftData.skills) === 0 && totalSkillCount(prefill.skills) > 0) {
    skills = {
      languages: [...prefill.skills.languages],
      web: [...prefill.skills.web],
      databases: [...prefill.skills.databases],
      tools: [...prefill.skills.tools],
      ai: [...prefill.skills.ai],
      other: [...prefill.skills.other],
    };
    autoGrabbedCount += totalSkillCount(skills);
  }

  let projects = draftData.projects;
  if (!savedSteps.has(5) && draftData.projects.length === 0 && prefill.projects.length > 0) {
    projects = prefill.projects.map((p) => ({
      ...p,
      bullets: p.bullets.map((b) => shortenToOneLine(b, 140)).filter(Boolean),
    }));
    autoGrabbedCount += projects.length;
  }

  let achievements = draftData.achievements;
  if (!savedSteps.has(7) && draftData.achievements.length === 0 && prefill.achievements.length > 0) {
    achievements = prefill.achievements.map(toCleanAchievement);
    autoGrabbedCount += achievements.length;
  }

  return {
    formData: {
      ...draftData,
      personal,
      summary,
      education,
      skills,
      projects,
      achievements,
    },
    autoGrabbedCount,
  };
}

/**
 * Compute how many new/unsynced items exist in Profile & Portfolio vs current form state.
 */
export function countNewPrefillItems(
  current: ResumeFormData,
  prefill: ResumePrefillDTO | null | undefined,
): NewPrefillSummary {
  if (!prefill) {
    return { links: 0, skills: 0, projects: 0, achievements: 0, total: 0 };
  }

  let links = 0;
  for (const key of LINK_KEYS) {
    const incoming = (prefill.personal?.[key] ?? '').trim();
    const existing = (current.personal[key] ?? '').trim();
    if (incoming && !existing) {
      links += 1;
    }
  }

  const existingSkills = new Set<string>();
  for (const g of SKILL_GROUPS) {
    for (const s of current.skills[g] ?? []) {
      existingSkills.add(s.trim().toLowerCase());
    }
  }
  let skills = 0;
  for (const g of SKILL_GROUPS) {
    for (const s of prefill.skills[g] ?? []) {
      const k = s.trim().toLowerCase();
      if (k && !existingSkills.has(k)) {
        existingSkills.add(k);
        skills += 1;
      }
    }
  }

  const existingProjectKeys = new Set(current.projects.map((p) => projectIdentity(p)));
  const existingProjectTitles = new Set(current.projects.map((p) => p.title.trim().toLowerCase()));
  let projects = 0;
  for (const p of prefill.projects) {
    if (!existingProjectKeys.has(projectIdentity(p)) && !existingProjectTitles.has(p.title.trim().toLowerCase())) {
      projects += 1;
    }
  }

  const existingAchIds = new Set(current.achievements.map((a) => achievementIdentity(a)));
  const existingAchText = new Set(current.achievements.map((a) => achievementTextKey(a)));
  let achievements = 0;
  for (const a of prefill.achievements) {
    if (!existingAchIds.has(achievementIdentity(a)) && !existingAchText.has(achievementTextKey(a))) {
      achievements += 1;
    }
  }

  return {
    links,
    skills,
    projects,
    achievements,
    total: links + skills + projects + achievements,
  };
}

/**
 * Explicit non-destructive sync from Profile & Portfolio into the current form state.
 * Deduplicates skills, projects, achievements, and certificates.
 */
export function syncFromPrefill(
  current: ResumeFormData,
  prefill: ResumePrefillDTO | null | undefined,
  scopes?: ResumeSyncScope[],
): SyncResult {
  if (!prefill) {
    return { next: current, added: { links: 0, skills: 0, projects: 0, achievements: 0, total: 0 } };
  }

  const enabled = new Set<ResumeSyncScope>(
    scopes ?? ['personal', 'summary', 'education', 'skills', 'projects', 'achievements'],
  );

  let addedLinks = 0;
  let addedSkills = 0;
  let addedProjects = 0;
  let addedAchievements = 0;

  const personal = { ...current.personal };
  if (enabled.has('personal')) {
    for (const key of PERSONAL_KEYS) {
      const incoming = (prefill.personal?.[key] ?? '').trim();
      const existing = (personal[key] ?? '').trim();
      if (incoming && !existing) {
        personal[key] = incoming;
        if (LINK_KEYS.includes(key)) addedLinks += 1;
      }
    }
  }

  const summary = { ...current.summary };
  if (enabled.has('summary') && !summary.careerObjective.trim() && prefill.summary?.careerObjective?.trim()) {
    summary.careerObjective = prefill.summary.careerObjective.trim();
  }

  const education = { ...current.education };
  if (enabled.has('education')) {
    const eduFields: Array<'degree' | 'specialization' | 'college' | 'startYear' | 'endYear' | 'currentSemester'> = [
      'degree',
      'specialization',
      'college',
      'startYear',
      'endYear',
      'currentSemester',
    ];
    for (const key of eduFields) {
      const incoming = (prefill.education?.[key] ?? '').trim();
      if (incoming && !(education[key] ?? '').trim()) {
        education[key] = incoming;
      }
    }
  }

  const skills: ResumeFormData['skills'] = {
    languages: [...current.skills.languages],
    web: [...current.skills.web],
    databases: [...current.skills.databases],
    tools: [...current.skills.tools],
    ai: [...current.skills.ai],
    other: [...current.skills.other],
  };
  if (enabled.has('skills')) {
    const seenSkills = new Set<string>();
    for (const g of SKILL_GROUPS) {
      for (const s of skills[g]) seenSkills.add(s.trim().toLowerCase());
    }
    for (const g of SKILL_GROUPS) {
      for (const s of prefill.skills[g] ?? []) {
        const k = s.trim().toLowerCase();
        if (k && !seenSkills.has(k)) {
          seenSkills.add(k);
          skills[g].push(s);
          addedSkills += 1;
        }
      }
    }
  }

  const projects = [...current.projects];
  if (enabled.has('projects')) {
    const seenIds = new Set(projects.map((p) => projectIdentity(p)));
    const seenTitles = new Set(projects.map((p) => p.title.trim().toLowerCase()));
    for (const p of prefill.projects) {
      const id = projectIdentity(p);
      const t = p.title.trim().toLowerCase();
      if (!seenIds.has(id) && !seenTitles.has(t)) {
        seenIds.add(id);
        seenTitles.add(t);
        projects.push({
          ...p,
          bullets: p.bullets.map((b) => shortenToOneLine(b, 140)).filter(Boolean),
        });
        addedProjects += 1;
      }
    }
  }

  const achievements = [...current.achievements];
  if (enabled.has('achievements')) {
    const seenIds = new Set(achievements.map((a) => achievementIdentity(a)));
    const seenText = new Set(achievements.map((a) => achievementTextKey(a)));
    for (const a of prefill.achievements) {
      const id = achievementIdentity(a);
      const txt = achievementTextKey(a);
      if (!seenIds.has(id) && !seenText.has(txt)) {
        seenIds.add(id);
        seenText.add(txt);
        achievements.push(toCleanAchievement(a));
        addedAchievements += 1;
      }
    }
  }

  return {
    next: {
      ...current,
      personal,
      summary,
      education,
      skills,
      projects,
      achievements,
    },
    added: {
      links: addedLinks,
      skills: addedSkills,
      projects: addedProjects,
      achievements: addedAchievements,
      total: addedLinks + addedSkills + addedProjects + addedAchievements,
    },
  };
}
