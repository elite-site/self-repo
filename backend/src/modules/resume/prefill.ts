import type {
  AchievementInput,
  EducationInput,
  PersonalInput,
  ProjectInput,
  SkillsInput,
} from './schemas';

export interface PrefillAchievementItem extends AchievementInput {
  sourceKey?: string;
  sourceStatus?: string;
}

export interface ResumePrefillData {
  personal: Partial<PersonalInput>;
  summary: { careerObjective: string };
  education: Partial<EducationInput>;
  skills: SkillsInput;
  projects: ProjectInput[];
  achievements: PrefillAchievementItem[];
  sourcesMeta: {
    achievementsCount: number;
    certificatesCount: number;
    projectsCount: number;
    skillsCount: number;
    linksCount: number;
  };
}

export interface ResumePrefillSources {
  student: {
    id: string;
    rollNo: string;
    email: string | null;
    name: string;
    year: number;
    semester: number | null;
    branch: string;
    profile: {
      biography: string | null;
      photoUrl?: string | null;
      githubUrl: string | null;
      linkedinUrl: string | null;
      leetcodeUrl: string | null;
      codechefUrl: string | null;
      hackerrankUrl: string | null;
      codeforcesUrl: string | null;
      portfolioUrl: string | null;
      skills: Array<{ skill: { name: string; category: string | null } }>;
    } | null;
    githubAccount: { login: string } | null;
    codechefAccount: { handle: string; verified: boolean; currentRating: number | null; stars: number | null } | null;
  };
  achievements: Array<{
    id: string;
    title: string;
    description: string | null;
    organization: string | null;
    achievedAt: Date | null;
    createdAt: Date;
    proofUrl: string | null;
    status: string;
    category: { name: string } | null;
  }>;
  certificates: Array<{
    id: string;
    title: string;
    issuer: string | null;
    issuedAt: Date | null;
    createdAt: Date;
    status: string;
  }>;
  projects: Array<{
    id: string;
    title: string;
    description: string | null;
    technologies: string[];
    githubUrl: string | null;
    createdAt: Date;
    team?: { name: string } | null;
  }>;
  githubRepos: Array<{
    id: string;
    name: string;
    description: string | null;
    readmeExcerpt: string | null;
    htmlUrl: string;
    primaryLanguage: string | null;
    topics: string[];
    githubCreatedAt: Date | null;
    pushedAt: Date | null;
  }>;
  githubSkills: Array<{
    skill: { name: string; category: string | null };
  }>;
  institutionName?: string | null;
}

const BRANCH_SPECIALIZATION: Record<string, string> = {
  IT: 'Information Technology',
  CSE: 'Computer Science and Engineering',
  ECE: 'Electronics and Communication Engineering',
  EEE: 'Electrical and Electronics Engineering',
  MECH: 'Mechanical Engineering',
  CIVIL: 'Civil Engineering',
  AIDS: 'Artificial Intelligence and Data Science',
  AIML: 'Artificial Intelligence and Machine Learning',
};

const DEFAULT_INSTITUTION = 'Sasi Institute of Technology & Engineering';

/** Collapse multi-line or markdown-heavy text into one crisp resume line. */
export function shortenToOneLine(input: string | null | undefined, maxChars = 140): string {
  if (!input) return '';
  const text = String(input)
    // Remove markdown images & links -> keep link label
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    // Strip markdown headings, blockquotes, list markers, emphasis, inline code
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+•]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/^\s*>\s+/gm, '')
    .replace(/[*_`~]/g, '')
    // Collapse all whitespace/newlines into single spaces
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return '';
  if (text.length <= maxChars) return text;

  // Prefer the first sentence if it is concise enough
  const sentenceMatch = text.match(/^.{15,}?[.!?](?=\s|$)/);
  if (sentenceMatch && sentenceMatch[0].length <= maxChars) {
    return sentenceMatch[0].trim();
  }

  const slice = text.slice(0, Math.max(1, maxChars - 1));
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxChars * 0.5) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[,;:-]+$/, '').trim()}…`;
}

/** Normalize a stored URL/handle so it satisfies the resume http/https URL validator. */
export function normalizeResumeUrl(raw: string | null | undefined): string {
  const val = (raw ?? '').trim();
  if (!val || /\s/.test(val)) return '';
  if (/^https?:\/\/.+/i.test(val)) return val;
  if (/^[a-z][a-z0-9+.-]*:/i.test(val)) return '';
  const cleaned = val.replace(/^\/+/, '');
  if (!cleaned.includes('.')) return '';
  return `https://${cleaned}`;
}

function formatYearMonth(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}`;
}

function deriveStudyYears(rollNo: string, year: number): { startYear: string; endYear: string } {
  const match = rollNo.trim().match(/^(\d{2})[A-Za-z]/);
  if (match) {
    const start = 2000 + parseInt(match[1], 10);
    return { startYear: String(start), endYear: String(start + 4) };
  }
  if (year >= 1 && year <= 4) {
    const currentYear = new Date().getFullYear();
    const start = currentYear - (year - 1);
    return { startYear: String(start), endYear: String(start + 4) };
  }
  return { startYear: '', endYear: '' };
}

export function inferAchievementType(
  title: string,
  description?: string | null,
  categoryName?: string | null,
): AchievementInput['type'] {
  const haystack = `${categoryName ?? ''} ${title} ${description ?? ''}`.toLowerCase();
  if (/certif|credential|license|licence|badge|aws|azure|gcp|nptel|coursera|udemy/.test(haystack)) {
    return 'certification';
  }
  if (/lead|president|vice|secretary|coordinator|captain|mentor|club|chapter|organizer/.test(haystack)) {
    return 'leadership';
  }
  if (/course|coursework|bootcamp|specialization|nanodegree|training/.test(haystack)) {
    return 'coursework';
  }
  if (/hackathon|contest|competition|rank|rating|winner|place|finalist|codechef|leetcode|codeforces|icpc|sih/.test(haystack)) {
    return 'competition';
  }
  if (/workshop|seminar|conference|symposium|meetup|event|fest/.test(haystack)) {
    return 'event';
  }
  return 'competition';
}

function resolveSkillBucket(category?: string | null): keyof SkillsInput {
  const c = (category ?? '').trim().toLowerCase();
  if (c === 'languages' || c === 'language' || c === 'programming') return 'languages';
  if (c === 'frontend' || c === 'backend' || c === 'web' || c === 'mobile' || c === 'web3') return 'web';
  if (c === 'databases' || c === 'database') return 'databases';
  if (c === 'devops & cloud' || c === 'devops' || c === 'tools' || c === 'testing' || c === 'security') return 'tools';
  if (c === 'data science & ai' || c === 'ai' || c === 'ml') return 'ai';
  return 'other';
}

export function mapSkillsToGroups(
  skills: Array<{ name: string; category?: string | null }>,
): SkillsInput {
  const groups: SkillsInput = {
    languages: [],
    web: [],
    databases: [],
    tools: [],
    ai: [],
    other: [],
  };
  const seen = new Set<string>();

  for (const s of skills) {
    const name = (s.name ?? '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const bucket = resolveSkillBucket(s.category);
    groups[bucket].push(name);
  }

  return groups;
}

function extractBullets(raw: string | null | undefined, fallback: string): string[] {
  if (!raw || !raw.trim()) return [fallback];
  const lines = raw
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((line) => shortenToOneLine(line, 140))
    .filter(Boolean);

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const k = line.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    unique.push(line);
    if (unique.length >= 3) break;
  }
  return unique.length > 0 ? unique : [fallback];
}

export function buildResumePrefill(sources: ResumePrefillSources): ResumePrefillData {
  const { student, achievements, certificates, projects, githubRepos, githubSkills, institutionName } = sources;
  const profile = student.profile;

  const githubUrl =
    normalizeResumeUrl(profile?.githubUrl) ||
    (student.githubAccount?.login ? `https://github.com/${student.githubAccount.login}` : '');
  const codechefUrl =
    normalizeResumeUrl(profile?.codechefUrl) ||
    (student.codechefAccount?.handle ? `https://www.codechef.com/users/${student.codechefAccount.handle}` : '');

  const personal: Partial<PersonalInput> = {
    fullName: student.name || '',
    rollNumber: student.rollNo || '',
    collegeEmail: student.email || '',
    linkedin: normalizeResumeUrl(profile?.linkedinUrl),
    github: githubUrl,
    portfolioUrl: normalizeResumeUrl(profile?.portfolioUrl),
    leetcode: normalizeResumeUrl(profile?.leetcodeUrl),
    codechef: codechefUrl,
    hackerrank: normalizeResumeUrl(profile?.hackerrankUrl),
    codeforces: normalizeResumeUrl(profile?.codeforcesUrl),
    photoUrl: normalizeResumeUrl(profile?.photoUrl),
    includePhoto: false,
  };

  const linkValues = [
    personal.linkedin,
    personal.github,
    personal.portfolioUrl,
    personal.leetcode,
    personal.codechef,
    personal.hackerrank,
    personal.codeforces,
  ].filter((v) => Boolean(v && v.trim()));

  const careerObjective = (profile?.biography ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 500);

  const branchCode = (student.branch || 'IT').trim().toUpperCase();
  const { startYear, endYear } = deriveStudyYears(student.rollNo || '', student.year);
  const currentSemester = student.semester
    ? String(student.semester)
    : student.year
      ? String(student.year * 2)
      : '';

  const education: Partial<EducationInput> = {
    degree: 'B.Tech',
    specialization: BRANCH_SPECIALIZATION[branchCode] || student.branch || 'Information Technology',
    college: institutionName?.trim() || DEFAULT_INSTITUTION,
    startYear,
    endYear,
    currentSemester,
  };

  const combinedSkills: Array<{ name: string; category?: string | null }> = [
    ...(profile?.skills ?? []).map((s) => s.skill),
    ...githubSkills.map((s) => s.skill),
  ];
  const skills = mapSkillsToGroups(combinedSkills);
  const skillsCount =
    skills.languages.length +
    skills.web.length +
    skills.databases.length +
    skills.tools.length +
    skills.ai.length +
    skills.other.length;

  const projectItems: ProjectInput[] = [];
  const seenProjects = new Set<string>();

  for (const p of projects) {
    const title = (p.title || '').trim();
    if (!title) continue;
    const key = title.toLowerCase();
    if (seenProjects.has(key)) continue;
    seenProjects.add(key);

    const ym = formatYearMonth(p.createdAt) || formatYearMonth(new Date());
    projectItems.push({
      title,
      techStack: (p.technologies ?? []).map((t) => t.trim()).filter(Boolean),
      bullets: extractBullets(p.description, `Built ${title}.`),
      link: normalizeResumeUrl(p.githubUrl),
      startDate: ym,
      endDate: 'Present',
    });
  }

  for (const repo of githubRepos) {
    const title = (repo.name || '').trim();
    if (!title) continue;
    const key = title.toLowerCase();
    if (seenProjects.has(key)) continue;
    seenProjects.add(key);

    const techSet = new Set<string>();
    if (repo.primaryLanguage) techSet.add(repo.primaryLanguage.trim());
    for (const topic of repo.topics ?? []) {
      if (topic.trim()) techSet.add(topic.trim());
    }

    const startYm = formatYearMonth(repo.githubCreatedAt || repo.pushedAt) || formatYearMonth(new Date());
    const endYm = formatYearMonth(repo.pushedAt) || 'Present';
    projectItems.push({
      title,
      techStack: Array.from(techSet).slice(0, 6),
      bullets: extractBullets(
        repo.description || repo.readmeExcerpt,
        `Developed ${title} repository.`,
      ),
      link: normalizeResumeUrl(repo.htmlUrl),
      startDate: startYm,
      endDate: endYm,
    });
  }

  const achievementItems: PrefillAchievementItem[] = [];

  for (const a of achievements) {
    const title = (a.title || '').trim();
    if (!title) continue;
    const detailText = shortenToOneLine(a.description, 140);
    const proofText = !detailText && a.proofUrl ? shortenToOneLine(a.proofUrl, 140) : '';
    achievementItems.push({
      sourceKey: `achievement:${a.id}`,
      sourceStatus: a.status,
      title,
      type: inferAchievementType(title, a.description, a.category?.name),
      organization: (a.organization || a.category?.name || 'College / Organization').trim(),
      date: formatYearMonth(a.achievedAt || a.createdAt) || formatYearMonth(new Date()),
      detail: detailText || proofText,
    });
  }

  for (const c of certificates) {
    const title = (c.title || '').trim();
    if (!title) continue;
    const issuer = (c.issuer || '').trim();
    achievementItems.push({
      sourceKey: `certificate:${c.id}`,
      sourceStatus: c.status,
      title,
      type: 'certification',
      organization: issuer || 'Issuing Authority',
      date: formatYearMonth(c.issuedAt || c.createdAt) || formatYearMonth(new Date()),
      detail: issuer ? shortenToOneLine(`Verified certificate issued by ${issuer}`, 140) : '',
    });
  }

  return {
    personal,
    summary: { careerObjective },
    education,
    skills,
    projects: projectItems,
    achievements: achievementItems,
    sourcesMeta: {
      achievementsCount: achievements.length,
      certificatesCount: certificates.length,
      projectsCount: projectItems.length,
      skillsCount,
      linksCount: linkValues.length,
    },
  };
}
