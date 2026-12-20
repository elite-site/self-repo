import type { ResumeFormData, ResumeTemplateId } from '../types';
import type { NewPrefillSummary } from './mergePrefill';

export interface TemplateSpec {
  id: ResumeTemplateId;
  name: string;
  atsSafe: boolean;
  supportsPhoto: boolean;
  badge: string;
  description: string;
  wordLimit: number;
  pageCapacityLines: number;
  previewImage?: string;
}

export const TEMPLATE_SPECS: Record<ResumeTemplateId, TemplateSpec> = {
  'apex-1': {
    id: 'apex-1',
    name: 'Apex ATS (1-Page)',
    atsSafe: true,
    supportsPhoto: false,
    badge: 'Recommended',
    description: 'Compact 0.5in margins, right-aligned dates, clickable links. Adapted from Naveen Beniwal (MIT).',
    wordLimit: 520,
    pageCapacityLines: 58,
    previewImage: '/resume-templates/apex-1.png',
  },
  'ats-1': {
    id: 'ats-1',
    name: 'Classic Clean',
    atsSafe: true,
    supportsPhoto: false,
    badge: 'ATS-Safe',
    description: 'Balanced single-column Helvetica layout with breathable spacing and bold section rules.',
    wordLimit: 450,
    pageCapacityLines: 48,
  },
  'lcv-classic': {
    id: 'lcv-classic',
    name: 'Classic CV',
    atsSafe: true,
    supportsPhoto: true,
    badge: 'ATS-Safe',
    description: 'latexcv Classic — refined navy accent headers, clean single-column structure (MIT).',
    wordLimit: 460,
    pageCapacityLines: 50,
    previewImage: '/resume-templates/lcv-classic.png',
  },
  'lcv-modern': {
    id: 'lcv-modern',
    name: 'Modern CV',
    atsSafe: true,
    supportsPhoto: true,
    badge: 'ATS-Safe',
    description: 'latexcv Modern — tinted top header banner with teal accent rules (MIT).',
    wordLimit: 450,
    pageCapacityLines: 48,
    previewImage: '/resume-templates/lcv-modern.png',
  },
  'lcv-minimal': {
    id: 'lcv-minimal',
    name: 'Minimalistic',
    atsSafe: true,
    supportsPhoto: false,
    badge: 'ATS-Safe',
    description: 'latexcv Minimalistic — left-aligned crisp typography, monochrome headings (MIT).',
    wordLimit: 430,
    pageCapacityLines: 46,
    previewImage: '/resume-templates/lcv-minimal.png',
  },
  'lcv-rows': {
    id: 'lcv-rows',
    name: 'Row Layout',
    atsSafe: true,
    supportsPhoto: false,
    badge: 'ATS-Safe',
    description: 'latexcv Rows — left date column paired with bold right-hand content rows (MIT).',
    wordLimit: 440,
    pageCapacityLines: 48,
    previewImage: '/resume-templates/lcv-rows.png',
  },
  'lcv-two-col': {
    id: 'lcv-two-col',
    name: 'Two Column',
    atsSafe: false,
    supportsPhoto: true,
    badge: 'Visual',
    description: 'latexcv Two Column — 50/50 split layout. Great for direct email / startups (MIT).',
    wordLimit: 480,
    pageCapacityLines: 54,
    previewImage: '/resume-templates/lcv-two-col.png',
  },
  'lcv-sidebar': {
    id: 'lcv-sidebar',
    name: 'Sidebar Right',
    atsSafe: false,
    supportsPhoto: true,
    badge: 'Visual',
    description: 'latexcv Sidebar — main content left with tinted skills/contact rail on right (MIT).',
    wordLimit: 460,
    pageCapacityLines: 52,
    previewImage: '/resume-templates/lcv-sidebar.png',
  },
  'lcv-sidebar-left': {
    id: 'lcv-sidebar-left',
    name: 'Sidebar Left',
    atsSafe: false,
    supportsPhoto: true,
    badge: 'Visual',
    description: 'latexcv Sidebar Left — left contact/skills rail with wide main column (MIT).',
    wordLimit: 460,
    pageCapacityLines: 52,
    previewImage: '/resume-templates/lcv-sidebar-left.png',
  },
};

export type MascotMood = 'idle' | 'saving' | 'happy' | 'worried' | 'celebrating';

export const WORD_LIMITS = {
  summary: 60,
  projectBullets: 75,
  experienceBullets: 80,
  achievementDetail: 25,
  totalResume: 450,
} as const;

export function countWords(text: string | undefined | null): number {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export interface ResumePageEstimate {
  estimatedPages: number;
  status: 'fit' | 'tight' | 'overflow';
  label: string;
  totalWords: number;
  wordLimit: number;
  includedProjects: number;
  includedExperience: number;
  includedAchievements: number;
  totalSkills: number;
}

export interface MascotGuidance {
  mood: MascotMood;
  message: string;
  tip: string;
}

export function countAllSkills(skills: ResumeFormData['skills']): number {
  return (
    skills.languages.length +
    skills.web.length +
    skills.databases.length +
    skills.tools.length +
    skills.ai.length +
    skills.other.length
  );
}

/**
 * Rough heuristic estimate of PDF page usage for a 1-page ATS resume.
 * Helps students see when to hide lower-priority projects/achievements.
 */
export function estimateResumePages(data: ResumeFormData): ResumePageEstimate {
  const includedProjects = data.projects.filter((p) => p.included !== false);
  const includedExperience = data.experience.filter((e) => e.included !== false);
  const includedAchievements = data.achievements.filter((a) => a.included !== false);
  const totalSkills = countAllSkills(data.skills);

  const spec =
    TEMPLATE_SPECS[data.template as ResumeTemplateId] ?? TEMPLATE_SPECS['ats-1'];
  const pageCapacityLines = spec.pageCapacityLines;
  const wordLimit = spec.wordLimit;

  let lines = 6; // Header + Education base
  let totalWords = 0;

  if (data.summary.careerObjective.trim()) {
    lines += 4;
    totalWords += countWords(data.summary.careerObjective);
  }
  if (totalSkills > 0) {
    const activeGroups = Object.values(data.skills).filter((g) => g.length > 0).length;
    lines += 2 + activeGroups;
    totalWords += Object.values(data.skills).flat().reduce((acc, s) => acc + countWords(s), 0);
  }
  for (const p of includedProjects) {
    const validBullets = p.bullets.filter((b) => b.trim());
    const bulletCount = Math.max(1, validBullets.length);
    const pWords = countWords(p.title) + validBullets.reduce((acc, b) => acc + countWords(b), 0);
    totalWords += pWords;
    lines += 1.5 + bulletCount * 1.15 + Math.max(0, (pWords - 60) / 14);
  }
  for (const exp of includedExperience) {
    const validBullets = exp.bullets.filter((b) => b.trim());
    const bulletCount = Math.max(1, validBullets.length);
    const eWords = countWords(exp.role) + countWords(exp.company) + validBullets.reduce((acc, b) => acc + countWords(b), 0);
    totalWords += eWords;
    lines += 2 + bulletCount * 1.15 + Math.max(0, (eWords - 65) / 14);
  }
  for (const a of includedAchievements) {
    totalWords += countWords(a.title) + countWords(a.detail);
  }
  lines += includedAchievements.length > 0 ? 1.5 + includedAchievements.length * 1.4 : 0;

  const estimatedPages = Number((lines / pageCapacityLines).toFixed(1));
  const overWordBudget = totalWords > wordLimit;
  const status: ResumePageEstimate['status'] =
    estimatedPages > 1.25 || totalWords > wordLimit + 80
      ? 'overflow'
      : estimatedPages > 1.0 || overWordBudget
        ? 'tight'
        : 'fit';

  const label =
    status === 'fit'
      ? `~${estimatedPages.toFixed(1)} pg · ${totalWords}/${wordLimit} words`
      : status === 'tight'
        ? `~${estimatedPages.toFixed(1)} pg · ${totalWords}/${wordLimit} words (tight)`
        : `~${estimatedPages.toFixed(1)} pg · ${totalWords}/${wordLimit} words (overflow)`;

  return {
    estimatedPages,
    status,
    label,
    totalWords,
    wordLimit,
    includedProjects: includedProjects.length,
    includedExperience: includedExperience.length,
    includedAchievements: includedAchievements.length,
    totalSkills,
  };
}

function hasMetrics(bullets: string[]): boolean {
  return bullets.some((b) => /\d+(%|\+|x|ms|s|k|m|\/)?/i.test(b));
}

export function getMascotGuidance(params: {
  step: number;
  data: ResumeFormData;
  missing: string[];
  newItemsSummary: NewPrefillSummary;
  saving: boolean;
  saveError: string | null;
  justSynced: boolean;
  jobStatus?: string | null;
}): MascotGuidance {
  const { step, data, missing, newItemsSummary, saving, saveError, justSynced, jobStatus } = params;
  const estimate = estimateResumePages(data);

  if (saving) {
    return {
      mood: 'saving',
      message: 'Saving your draft…',
      tip: 'You can keep editing — only the step area scrolls while Save stays pinned.',
    };
  }
  if (jobStatus === 'DONE') {
    return {
      mood: 'celebrating',
      message: 'Your ATS-ready PDF is generated!',
      tip: 'Download it to inspect page breaks, or adopt it as your official showcase resume.',
    };
  }
  if (jobStatus === 'FAILED') {
    return {
      mood: 'worried',
      message: 'Build failed — let’s fix the highlighted fields.',
      tip: 'Check for special symbols or missing dates, then click Generate PDF again.',
    };
  }
  if (saveError) {
    return {
      mood: 'worried',
      message: saveError,
      tip: 'Fix this field and click Save draft to persist your progress.',
    };
  }
  if (justSynced) {
    return {
      mood: 'happy',
      message: 'Synced fresh data from your Profile & Portfolio!',
      tip: 'Use the include toggles in Projects/Achievements to pick your strongest items.',
    };
  }

  const syncTip =
    newItemsSummary.total > 0
      ? `${newItemsSummary.total} new item(s) waiting in Profile & Portfolio — hit Sync anytime.`
      : null;

  switch (step) {
    case 1: {
      const missingPersonal = ['fullName', 'rollNumber', 'collegeEmail', 'phone', 'city'].filter(
        (k) => !data.personal[k as keyof ResumeFormData['personal']]?.toString().trim(),
      );
      if (missingPersonal.length > 0) {
        return {
          mood: 'worried',
          message: `Missing ${missingPersonal.length} required contact field(s).`,
          tip: `Still needed: ${missingPersonal.join(', ')}.`,
        };
      }
      const hasCodeLinks = Boolean(data.personal.github?.trim() || data.personal.linkedin?.trim());
      return {
        mood: 'happy',
        message: 'Contact header looks solid!',
        tip: syncTip ?? (hasCodeLinks ? 'MNC recruiters check GitHub & LinkedIn first — verify URLs open publicly.' : 'Add GitHub or LinkedIn so recruiters can verify your work.'),
      };
    }
    case 2: {
      const len = data.summary.careerObjective.trim().length;
      if (len > 450) {
        return {
          mood: 'worried',
          message: 'Summary is getting close to the 500-char limit.',
          tip: 'Tighten to 2–3 crisp lines focused on your target role and top stack.',
        };
      }
      return {
        mood: 'idle',
        message: len === 0 ? 'Summary is optional for freshers.' : `Summary is ${len}/500 characters.`,
        tip: 'Formula: Target role + core stack + 1 measurable project or achievement.',
      };
    }
    case 3: {
      const emptyCgpa = data.education.cgpas.some((c) => !c.value.trim() || !c.max.trim());
      return {
        mood: emptyCgpa ? 'worried' : 'idle',
        message: emptyCgpa ? 'Add both CGPA value and max scale (e.g. 8.4 / 10).' : 'Education ready.',
        tip: 'Keep degree, specialization, and graduation year accurate for ATS filters.',
      };
    }
    case 4: {
      if (estimate.totalSkills < 3) {
        return {
          mood: 'worried',
          message: `Add ${3 - estimate.totalSkills} more skill(s) to unlock PDF generation.`,
          tip: syncTip ?? 'Mirror exact keywords from job descriptions (e.g. React, REST APIs, SQL).',
        };
      }
      return {
        mood: 'happy',
        message: `${estimate.totalSkills} skills grouped cleanly.`,
        tip: syncTip ?? 'Put your strongest languages first — recruiters scan the first line.',
      };
    }
    case 5: {
      const included = data.projects.filter((p) => p.included !== false);
      const hiddenCount = data.projects.length - included.length;
      const tooManyBullets = included.some((p) => p.bullets.filter((b) => b.trim()).length > 3);
      const missingDates = included.some((p) => !p.startDate.trim() || !p.endDate.trim());
      const lacksMetric = included.length > 0 && !included.some((p) => hasMetrics(p.bullets));

      if (tooManyBullets) {
        return {
          mood: 'worried',
          message: 'One or more included projects have more than 3 bullets.',
          tip: 'PDF export allows 1–3 crisp bullets per project. Trim extra lines to save.',
        };
      }
      if (missingDates) {
        return {
          mood: 'worried',
          message: 'Every included project needs a start & end date.',
          tip: 'Use YYYY-MM (e.g. 2025-08) and Present if ongoing.',
        };
      }
      if (included.length > 3) {
        return {
          mood: 'worried',
          message: `${included.length} projects included (${hiddenCount} hidden).`,
          tip: `MNC recruiters prefer 2–3 high-impact projects on 1 page. Toggle extra ones off instead of deleting. ${estimate.label}`,
        };
      }
      if (lacksMetric) {
        return {
          mood: 'idle',
          message: `${included.length} project(s) included on PDF.`,
          tip: 'XYZ tip: Add a number (users, %, latency, stars) to at least one bullet to stand out.',
        };
      }
      return {
        mood: 'happy',
        message: `${included.length} project(s) included${hiddenCount > 0 ? ` · ${hiddenCount} saved in bank` : ''}.`,
        tip: syncTip ?? estimate.label,
      };
    }
    case 6: {
      const included = data.experience.filter((e) => e.included !== false);
      return {
        mood: included.length > 0 ? 'happy' : 'idle',
        message: included.length > 0 ? `${included.length} experience item(s) included.` : 'Experience is optional.',
        tip: included.length > 0
          ? 'Tip: Try the Apex template or Experienced section order on Review to put Experience first.'
          : 'Add internships, freelance, or club engineering roles if you have them.',
      };
    }
    case 7: {
      const included = data.achievements.filter((a) => a.included !== false);
      const hiddenCount = data.achievements.length - included.length;
      return {
        mood: 'idle',
        message: `${included.length} included${hiddenCount > 0 ? ` · ${hiddenCount} hidden` : ''}.`,
        tip: syncTip ?? 'Only include certificates and awards relevant to your target role.',
      };
    }
    case 8:
    default: {
      if (missing.length > 0) {
        return {
          mood: 'worried',
          message: `Fix ${missing.length} blocking item(s) before generating.`,
          tip: `Remaining: ${missing.join(', ')}.`,
        };
      }
      if (estimate.status === 'overflow') {
        return {
          mood: 'worried',
          message: 'Ready to generate, but content likely exceeds 1 page.',
          tip: 'Switch to Apex ATS (compact 1-page) or hide 1–2 extra projects/achievements.',
        };
      }
      return {
        mood: 'celebrating',
        message: 'Everything looks complete and ATS-ready!',
        tip: estimate.label,
      };
    }
  }
}
