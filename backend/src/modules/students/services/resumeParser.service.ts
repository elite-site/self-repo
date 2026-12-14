import pdfParse from 'pdf-parse';
import { logger } from '../../../utils/logger';

export interface SkillCatalogEntry {
  id: string;
  name: string;
  category: string | null;
}

export interface SkillAliasEntry {
  alias: string;
  skillName: string;
}

export interface DetectedResumeLinks {
  githubUrl?: string;
  linkedinUrl?: string;
  codechefUrl?: string;
  leetcodeUrl?: string;
  hackerrankUrl?: string;
  codeforcesUrl?: string;
}

export interface MatchedResumeSkill {
  id: string;
  name: string;
  category: string | null;
  source: 'RESUME';
}

export interface ResumeExtractionResult {
  status: 'EXTRACTED' | 'SCANNED_OR_EMPTY';
  matchedSkills: MatchedResumeSkill[];
  detectedLinks: DetectedResumeLinks;
  draftBio: string | null;
}

const PARSE_TIMEOUT_MS = 5000;
const MAX_PDF_PAGES = 4;
const MAX_TEXT_CHARS = 50_000;
const MIN_TEXT_CHARS = 20;
const MAX_DRAFT_BIO_CHARS = 300;

const HIGH_AMBIGUITY_SKILLS = new Set(['c', 'r', 'go']);

const BUILTIN_SKILL_ALIASES: ReadonlyArray<[string, string]> = [
  ['reactjs', 'React'],
  ['react.js', 'React'],
  ['nextjs', 'Next.js'],
  ['next.js', 'Next.js'],
  ['vuejs', 'Vue.js'],
  ['vue.js', 'Vue.js'],
  ['nuxtjs', 'Nuxt.js'],
  ['nuxt.js', 'Nuxt.js'],
  ['nodejs', 'Node.js'],
  ['node.js', 'Node.js'],
  ['node', 'Node.js'],
  ['expressjs', 'Express.js'],
  ['express.js', 'Express.js'],
  ['express', 'Express.js'],
  ['postgres', 'PostgreSQL'],
  ['postgresql', 'PostgreSQL'],
  ['ts', 'TypeScript'],
  ['js', 'JavaScript'],
  ['k8s', 'Kubernetes'],
  ['scikit-learn', 'Scikit-learn'],
  ['sklearn', 'Scikit-learn'],
  ['tailwindcss', 'Tailwind CSS'],
  ['tailwind', 'Tailwind CSS'],
  ['mongo', 'MongoDB'],
  ['cpp', 'C++'],
  ['cplusplus', 'C++'],
  ['csharp', 'C#'],
  ['golang', 'Go'],
  ['html', 'HTML5'],
  ['css', 'CSS3'],
  ['mui', 'Material-UI'],
  ['restful api', 'REST API'],
  ['rest apis', 'REST API'],
  ['pytorch', 'PyTorch'],
  ['tensorflow', 'TensorFlow'],
  ['nlp', 'Natural Language Processing'],
  ['ml', 'Machine Learning'],
  ['dl', 'Deep Learning'],
];

const RESERVED_GITHUB_PATHS = new Set([
  'features',
  'marketplace',
  'explore',
  'topics',
  'trending',
  'collections',
  'events',
  'sponsors',
  'settings',
  'login',
  'signup',
  'orgs',
  'about',
  'pricing',
  'security',
  'blog',
  'contact',
  'enterprise',
  'pulls',
  'issues',
  'notifications',
]);

const RESERVED_LEETCODE_PATHS = new Set([
  'problems',
  'contest',
  'explore',
  'discuss',
  'problemset',
  'tag',
  'interview',
  'studyplan',
  'company',
]);

const RESERVED_HACKERRANK_PATHS = new Set([
  'domains',
  'challenges',
  'contests',
  'skills-verification',
  'dashboard',
  'apply',
  'work',
]);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripTrailingHandlePunctuation(raw: string): string {
  return raw.replace(/[.,;!?)\]]+$/g, '').replace(/\/+$/g, '');
}

function emptyResult(): ResumeExtractionResult {
  return {
    status: 'SCANNED_OR_EMPTY',
    matchedSkills: [],
    detectedLinks: {},
    draftBio: null,
  };
}

async function extractPdfTextWithTimeout(buffer: Buffer): Promise<string> {
  let timer: NodeJS.Timeout | undefined;
  const parsePromise = pdfParse(buffer, { max: MAX_PDF_PAGES });
  // Prevent unhandled rejection when timeout rejects first
  parsePromise.catch(() => undefined);

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('PDF_PARSE_TIMEOUT'));
    }, PARSE_TIMEOUT_MS);
    if (timer.unref) timer.unref();
  });

  try {
    const parsed = await Promise.race([parsePromise, timeoutPromise]);
    return typeof parsed?.text === 'string' ? parsed.text : '';
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function extractLinksFromResumeText(text: string): DetectedResumeLinks {
  const detected: DetectedResumeLinks = {};

  const githubMatches = text.matchAll(
    /(?:https?:\/\/)?(?:www\.)?github\.com\/([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38}))(?=[/\s?#),.\]]|$)/gi
  );
  for (const m of githubMatches) {
    const handle = stripTrailingHandlePunctuation(m[1] || '');
    if (handle && !RESERVED_GITHUB_PATHS.has(handle.toLowerCase())) {
      detected.githubUrl = `https://github.com/${handle}`;
      break;
    }
  }

  const linkedinMatch = text.match(
    /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([a-zA-Z0-9._%-]+)/i
  );
  if (linkedinMatch?.[1]) {
    const slug = stripTrailingHandlePunctuation(linkedinMatch[1]);
    if (slug) {
      detected.linkedinUrl = `https://www.linkedin.com/in/${slug}`;
    }
  }

  const codechefMatch = text.match(
    /(?:https?:\/\/)?(?:www\.)?codechef\.com\/users\/([a-zA-Z0-9_.-]+)/i
  );
  if (codechefMatch?.[1]) {
    const handle = stripTrailingHandlePunctuation(codechefMatch[1]);
    if (handle) {
      detected.codechefUrl = `https://www.codechef.com/users/${handle}`;
    }
  }

  const leetcodeMatches = text.matchAll(
    /(?:https?:\/\/)?(?:www\.)?leetcode\.com\/(?:u\/)?([a-zA-Z0-9_.-]+)/gi
  );
  for (const m of leetcodeMatches) {
    const handle = stripTrailingHandlePunctuation(m[1] || '');
    if (handle && !RESERVED_LEETCODE_PATHS.has(handle.toLowerCase())) {
      detected.leetcodeUrl = `https://leetcode.com/u/${handle}`;
      break;
    }
  }

  const hackerrankMatches = text.matchAll(
    /(?:https?:\/\/)?(?:www\.)?hackerrank\.com\/(?:profile\/)?([a-zA-Z0-9_.-]+)/gi
  );
  for (const m of hackerrankMatches) {
    const handle = stripTrailingHandlePunctuation(m[1] || '');
    if (handle && !RESERVED_HACKERRANK_PATHS.has(handle.toLowerCase())) {
      detected.hackerrankUrl = `https://www.hackerrank.com/profile/${handle}`;
      break;
    }
  }

  const codeforcesMatch = text.match(
    /(?:https?:\/\/)?(?:www\.)?codeforces\.com\/profile\/([a-zA-Z0-9_.-]+)/i
  );
  if (codeforcesMatch?.[1]) {
    const handle = stripTrailingHandlePunctuation(codeforcesMatch[1]);
    if (handle) {
      detected.codeforcesUrl = `https://codeforces.com/profile/${handle}`;
    }
  }

  return detected;
}

function matchesHighAmbiguitySkill(text: string, lowerSkill: string): boolean {
  if (lowerSkill === 'c') {
    return (
      /(?:^|[,/|•·(;:]\s*)C(?=\s*[,/|•·);:]|$)/m.test(text) ||
      /\bC\s+(?:programming|language|lang)\b/.test(text) ||
      /\b(?:programming|languages?)\s*:\s*C(?=$|[\s,|/])/i.test(text)
    );
  }
  if (lowerSkill === 'r') {
    return (
      /\bR\s*(?:Studio|programming|language)\b/i.test(text) ||
      /\bRStudio\b/i.test(text) ||
      /(?:^|[,/|•·(;:]\s*)R(?=\s*[,/|•·);:]|$)/m.test(text)
    );
  }
  if (lowerSkill === 'go') {
    return (
      /\bGolang\b/i.test(text) ||
      /\bGo\s+(?:programming|language|lang)\b/.test(text) ||
      /(?:^|[,/|•·(;:]\s*)Go(?=\s*[,/|•·);:]|$)/m.test(text)
    );
  }
  return false;
}

function matchesTokenBoundary(text: string, token: string): boolean {
  const escaped = escapeRegex(token);
  const re = new RegExp(`(^|[^a-z0-9+#.])${escaped}($|[^a-z0-9+#.]|\\.(?=\\s|$))`, 'i');
  return re.test(text);
}

export function matchSkillsFromResumeText(
  text: string,
  skillCatalog: SkillCatalogEntry[],
  aliasEntries: SkillAliasEntry[] = []
): MatchedResumeSkill[] {
  const catalogByLowerName = new Map<string, SkillCatalogEntry>();
  for (const skill of skillCatalog) {
    catalogByLowerName.set(skill.name.toLowerCase(), skill);
  }

  const matchedById = new Map<string, MatchedResumeSkill>();

  const recordMatch = (skill: SkillCatalogEntry) => {
    if (!matchedById.has(skill.id)) {
      matchedById.set(skill.id, {
        id: skill.id,
        name: skill.name,
        category: skill.category,
        source: 'RESUME',
      });
    }
  };

  for (const skill of skillCatalog) {
    const lowerName = skill.name.toLowerCase();
    if (HIGH_AMBIGUITY_SKILLS.has(lowerName)) {
      if (matchesHighAmbiguitySkill(text, lowerName)) {
        recordMatch(skill);
      }
      continue;
    }

    if (matchesTokenBoundary(text, skill.name)) {
      recordMatch(skill);
    }
  }

  const combinedAliases: SkillAliasEntry[] = [
    ...BUILTIN_SKILL_ALIASES.map(([alias, skillName]) => ({ alias, skillName })),
    ...aliasEntries,
  ];

  for (const entry of combinedAliases) {
    const alias = entry.alias.trim().toLowerCase();
    if (!alias || alias.length < 2 || HIGH_AMBIGUITY_SKILLS.has(alias)) continue;

    const targetSkill = catalogByLowerName.get(entry.skillName.trim().toLowerCase());
    if (!targetSkill || matchedById.has(targetSkill.id)) continue;

    if (matchesTokenBoundary(text, alias)) {
      recordMatch(targetSkill);
    }
  }

  return Array.from(matchedById.values());
}

function scrubPiiFromBio(raw: string): string {
  let cleaned = raw
    // Strip emails
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, ' ')
    // Strip URLs (including bare social/coding profile links)
    .replace(
      /https?:\/\/[^\s,)]+|www\.[^\s,)]+|(?:github\.com|linkedin\.com|codechef\.com|leetcode\.com|hackerrank\.com|codeforces\.com)\/[^\s,)]+/gi,
      ' '
    )
    // Strip roll numbers (e.g., 24K61A1201)
    .replace(/\b\d{2}[A-Za-z0-9]{2,3}\d[A-Za-z]\d{3,4}\b/g, ' ')
    // Strip phone numbers (sequences containing >= 8 digits)
    .replace(/(?:\+?\d[\d\s().-]{6,}\d)/g, (match) => {
      const digitCount = (match.match(/\d/g) || []).length;
      return digitCount >= 8 ? ' ' : match;
    });

  cleaned = cleaned
    .replace(/[|•·]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;!?])/g, '$1')
    .replace(/^[\s.,;:\-–—]+|[\s\-–—]+$/g, '')
    .trim();

  return cleaned;
}

function truncateBioCleanly(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const slice = text.slice(0, maxChars + 1);
  const lastSentenceEnd = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? ')
  );
  if (lastSentenceEnd >= Math.floor(maxChars * 0.5)) {
    return slice.slice(0, lastSentenceEnd + 1).trim();
  }
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > 0 ? slice.slice(0, lastSpace) : text.slice(0, maxChars);
  return `${cut.replace(/[.,;:-]+$/, '').trim()}...`.slice(0, maxChars);
}

export function extractDraftBioFromResumeText(text: string): string | null {
  const lines = text.split(/\r?\n/);
  const summaryHeaderRe =
    /^\s*(?:PROFESSIONAL\s+SUMMARY|EXECUTIVE\s+SUMMARY|CAREER\s+OBJECTIVE|ABOUT\s+ME|SUMMARY|OBJECTIVE|PROFILE)\s*[:\-–—]?\s*(.*)$/i;
  const nextSectionHeaderRe =
    /^\s*(?:EDUCATION|EXPERIENCE|WORK\s+EXPERIENCE|INTERNSHIPS?|PROJECTS?|TECHNICAL\s+SKILLS|SKILLS|CERTIFICATIONS?|ACHIEVEMENTS?|AWARDS?|PUBLICATIONS?|CONTACT|LANGUAGES|COURSEWORK|EXTRACURRICULAR)\s*[:\-–—]?\s*$/i;

  let startIdx = -1;
  const collected: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    const match = line.match(summaryHeaderRe);
    if (match) {
      startIdx = i;
      if (match[1] && match[1].trim()) {
        collected.push(match[1].trim());
      }
      break;
    }
  }

  if (startIdx === -1) return null;

  for (let i = startIdx + 1; i < lines.length && collected.length < 8; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      if (collected.length > 0) break;
      continue;
    }
    if (nextSectionHeaderRe.test(trimmed)) break;
    if (/^[A-Z][A-Z\s&/]{2,30}$/.test(trimmed) && trimmed.split(/\s+/).length <= 4) {
      break;
    }
    collected.push(trimmed);
  }

  if (collected.length === 0) return null;

  const joined = collected.join(' ').replace(/\s+/g, ' ').trim();
  const scrubbed = scrubPiiFromBio(joined);
  if (scrubbed.length < 15) return null;

  // Prefer the first 1-2 sentences
  const sentences = scrubbed.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [scrubbed];
  const firstTwo = sentences.slice(0, 2).join(' ').replace(/\s+/g, ' ').trim();
  const candidate = firstTwo.length >= 15 ? firstTwo : scrubbed;

  return truncateBioCleanly(candidate, MAX_DRAFT_BIO_CHARS);
}

/**
 * Deterministically extracts links, matched skills, and a PII-scrubbed draft bio
 * from an already magic-byte-verified resume PDF buffer in memory.
 */
export async function parseResumeBuffer(
  buffer: Buffer,
  skillCatalog: SkillCatalogEntry[],
  aliasEntries: SkillAliasEntry[] = []
): Promise<ResumeExtractionResult> {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return emptyResult();
  }

  let rawText: string;
  try {
    rawText = await extractPdfTextWithTimeout(buffer);
  } catch (err) {
    // Non-fatal fallback (`ERR-9`): never fail upload or log raw resume text (`SEC-5`).
    logger.warn('[resumeParser] Non-fatal PDF text extraction failure', {
      errName: err instanceof Error ? err.name : 'UnknownError',
      reason: err instanceof Error && err.message === 'PDF_PARSE_TIMEOUT' ? 'timeout' : 'parse_error',
    });
    return emptyResult();
  }

  const trimmedText = rawText.trim();
  if (trimmedText.length < MIN_TEXT_CHARS) {
    return emptyResult();
  }

  const cappedText = trimmedText.slice(0, MAX_TEXT_CHARS);
  const detectedLinks = extractLinksFromResumeText(cappedText);
  const matchedSkills = matchSkillsFromResumeText(cappedText, skillCatalog, aliasEntries);
  const draftBio = extractDraftBioFromResumeText(cappedText);

  return {
    status: 'EXTRACTED',
    matchedSkills,
    detectedLinks,
    draftBio,
  };
}
