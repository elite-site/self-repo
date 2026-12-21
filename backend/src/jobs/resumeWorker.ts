import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { prisma } from '../infrastructure/prisma';
import { driveService } from '../modules/media/drive';
import * as repo from '../modules/resume/repository';
import {
  sendEmail,
  type ResendSendInput,
} from '../modules/email/email.adapter';

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
import type { ResumePayload } from '../modules/resume/schemas';

const execFileAsync = promisify(execFile);
const LATEX_TIMEOUT_MS = env.RESUME_LATEX_TIMEOUT_SEC * 1000;
const POLL_INTERVAL_MS = env.RESUME_WORKER_POLL_INTERVAL_MS;
const PDF_DIR = env.RESUME_PDF_DIR;
const MAX_ATTACHMENT_MB = 5;

export interface ResumeJobRow {
  id: string;
  studentId: string;
  status: string;
  template: string;
  filePath: string | null;
  errorSummary: string | null;
  attempt: number;
  maxAttempts: number;
  retryAt: Date | null;
  emailedAt: Date | null;
  data: unknown;
  createdAt: Date;
  updatedAt: Date;
}

const LATEX_ESCAPE_MAP: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '{': '\\{',
  '}': '\\}',
  '&': '\\&',
  '%': '\\%',
  '$': '\\$',
  '#': '\\#',
  '_': '\\_',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
  '\n': ' ',
  '\r': '',
};

/** Escape a user-supplied string so it is safe inside a LaTeX document. */
export function escapeLaTeX(value: unknown): string {
  if (value === null || value === undefined) return '';
  // Single pass so replacement tokens (e.g. \textbackslash{}) are never re-escaped.
  return String(value).replace(/[\\{}&%$#_~^\n\r]/g, (ch) => LATEX_ESCAPE_MAP[ch] ?? ch);
}

/** Allow only safe link protocols inside LaTeX \href. */
function safeHref(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || /[\s{}<>\\]/.test(trimmed)) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return null;
}

function escapeHrefUrl(url: string): string {
  return url
    .replace(/%/g, '\\%')
    .replace(/#/g, '\\#')
    .replace(/&/g, '\\&');
}

function formatLinkLabel(url: string, fallbackLabel?: string): string {
  if (fallbackLabel) return escapeLaTeX(fallbackLabel);
  const cleaned = url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '');
  return escapeLaTeX(cleaned);
}

function renderLatexLink(url: string | undefined | null, label?: string): string {
  const safe = safeHref(url);
  if (!safe) return '';
  return `\\href{${escapeHrefUrl(safe)}}{${formatLinkLabel(safe, label)}}`;
}

function filterIncluded<T extends { included?: boolean }>(items: T[] | undefined): T[] {
  return (items ?? []).filter((item) => item.included !== false);
}

function joinNonEmpty(parts: string[], sep: string): string {
  return parts.filter((p) => p.trim().length > 0).join(sep);
}

/** Build a bulletized LaTeX itemize from plain text (sentences → bullets). */
function bullets(text: string): string {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length === 0) return '';
  const items = sentences.map((s) => `\\item ${escapeLaTeX(s)}`).join('\n');
  return `\\begin{itemize}[leftmargin=*,nosep]\n${items}\n\\end{itemize}`;
}

function buildContactParts(p: ResumePayload['personal']): string[] {
  const parts: string[] = [];
  if (p.city?.trim()) parts.push(escapeLaTeX(p.city.trim()));
  if (p.phone?.trim()) {
    const tel = p.phone.trim().replace(/[^+\d]/g, '');
    parts.push(
      tel ? `\\href{tel:${escapeHrefUrl(tel)}}{${escapeLaTeX(p.phone.trim())}}` : escapeLaTeX(p.phone.trim()),
    );
  }
  if (p.collegeEmail?.trim()) {
    parts.push(`\\href{mailto:${escapeHrefUrl(p.collegeEmail.trim())}}{${escapeLaTeX(p.collegeEmail.trim())}}`);
  }
  if (p.github) parts.push(renderLatexLink(p.github));
  if (p.linkedin) parts.push(renderLatexLink(p.linkedin));
  if (p.portfolioUrl) parts.push(renderLatexLink(p.portfolioUrl, 'Portfolio'));
  if (p.leetcode) parts.push(renderLatexLink(p.leetcode, 'LeetCode'));
  if (p.codechef) parts.push(renderLatexLink(p.codechef, 'CodeChef'));
  if (p.hackerrank) parts.push(renderLatexLink(p.hackerrank, 'HackerRank'));
  if (p.codeforces) parts.push(renderLatexLink(p.codeforces, 'Codeforces'));
  return parts.filter(Boolean);
}

function buildCgpaLine(cgpas: ResumePayload['education']['cgpas']): string {
  return cgpas
    .filter((c) => c.value.trim().length > 0)
    .map((c, i) => {
      const max = c.max?.trim();
      return max
        ? `Sem ${i + 1}: ${escapeLaTeX(c.value.trim())}/${escapeLaTeX(max)}`
        : `Sem ${i + 1}: ${escapeLaTeX(c.value.trim())}`;
    })
    .join(' \\quad | \\quad ');
}

/**
 * Render the Classic ATS single-column template (`ats-1`).
 */
function renderClassicLatex(data: ResumePayload): string {
  const p = data.personal;
  const e = data.education;

  const name = escapeLaTeX(p.fullName);
  const subtitle = escapeLaTeX(`${e.degree} — ${e.specialization}`);
  const contact = joinNonEmpty(buildContactParts(p), ' \\quad | \\quad ');

  const cgpaLine = buildCgpaLine(e.cgpas);
  const educationBlock = `
\\section{Education}
\\textbf{${escapeLaTeX(e.degree)} — ${escapeLaTeX(e.specialization)}} \\hfill ${escapeLaTeX(e.startYear)}--${escapeLaTeX(e.endYear)} \\\\
\\textit{${escapeLaTeX(e.college)}} \\\\
${cgpaLine ? `\\small\\textbf{Academic Performance:} ${cgpaLine} \\\\\n` : ''}\\small\\textbf{Current Status:} Semester ${escapeLaTeX(e.currentSemester)}
`;

  const summaryBlock = data.summary.careerObjective.trim().length > 0
    ? `
\\section{Summary}
${bullets(data.summary.careerObjective)}
`
    : '';

  const groups = [
    { label: 'Languages', items: data.skills.languages },
    { label: 'Web', items: data.skills.web },
    { label: 'Databases', items: data.skills.databases },
    { label: 'Tools', items: data.skills.tools },
    { label: 'AI', items: data.skills.ai },
    { label: 'Other', items: data.skills.other },
  ].filter((g) => g.items.length > 0);

  const skillsBlock = groups.length > 0
    ? `
\\section{Technical Skills}
${groups
  .map(
    ({ label, items }) =>
      `\\textbf{${escapeLaTeX(label)}:} ${items.map((i) => escapeLaTeX(i)).join(', ')}`,
  )
  .join(' \\\\\n')}
`
    : '';

  const experienceItems = filterIncluded(data.experience);
  const experienceBlock = experienceItems.length > 0
    ? `\\section{Experience}\n${experienceItems
        .map((exp) => {
          const header = `\\textbf{${escapeLaTeX(exp.role)}} — ${escapeLaTeX(exp.company)} \\hfill ${escapeLaTeX(exp.dates)}`;
          const validBullets = exp.bullets.map((b) => b.trim()).filter(Boolean);
          const bulletList = validBullets.length > 0
            ? `\n\\begin{itemize}[leftmargin=*,nosep]\n${validBullets.map((b) => `\\item ${escapeLaTeX(b)}`).join('\n')}\n\\end{itemize}`
            : ' \\\\';
          return `\\noindent${header}${bulletList}\n`;
        })
        .join('\n')}`
    : '';

  const projectItems = filterIncluded(data.projects);
  const projectsBlock = projectItems.length > 0
    ? `\\section{Projects}\n${projectItems
        .map((proj) => {
          const tech = proj.techStack.map((t) => escapeLaTeX(t)).join(', ');
          const dates = `${escapeLaTeX(proj.startDate)}--${escapeLaTeX(proj.endDate)}`;
          const linkTex = renderLatexLink(proj.link, 'Link');
          const metaParts = [
            tech.length > 0 ? `\\textit{${tech}}` : '',
            linkTex,
          ].filter(Boolean).join(' | ');
          const titleLine = `\\textbf{${escapeLaTeX(proj.title)}}${metaParts ? ` (${metaParts})` : ''} \\hfill ${dates}`;
          const validBullets = proj.bullets.map((b) => b.trim()).filter(Boolean);
          const bulletsItems = validBullets.map((b) => `\\item ${escapeLaTeX(b)}`).join('\n');
          return `
\\noindent${titleLine}
\\begin{itemize}[leftmargin=*,nosep]
${bulletsItems}
\\end{itemize}
`;
        })
        .join('\n')}`
    : '';

  const achievements = filterIncluded(data.achievements);
  const certifications = achievements.filter((a) => a.type === 'certification');
  const certificationsBlock = certifications.length > 0
    ? `
\\section{Certifications}
${certifications
  .map((a) => {
    const detailLine = a.detail?.trim() ? ` \\\\\n\\small ${escapeLaTeX(a.detail.trim())}` : '';
    return `\\textbf{${escapeLaTeX(a.title)}} — ${escapeLaTeX(a.organization)} (${escapeLaTeX(a.date)})${detailLine}`;
  })
  .join('\n\n')}
`
    : '';

  const coursework = achievements.filter((a) => a.type === 'coursework');
  const courseworkBlock = coursework.length > 0
    ? `
\\section{Relevant Coursework}
\\small ${coursework.map((a) => escapeLaTeX(a.title)).join(', ')}
`
    : '';

  const leadership = achievements.filter(
    (a) => a.type === 'leadership' || a.type === 'event' || a.type === 'competition',
  );
  const leadershipBlock = leadership.length > 0
    ? `
\\section{Achievements \\& Activities}
${leadership
  .map((a) => {
    const detailLine = a.detail?.trim() ? ` \\\\\n\\small ${escapeLaTeX(a.detail.trim())}` : '';
    return `\\textbf{${escapeLaTeX(a.title)}} — ${escapeLaTeX(a.organization)} (${escapeLaTeX(a.date)})${detailLine}`;
  })
  .join('\n\n')}
`
    : '';

  const order = data.sectionOrder ?? 'fresher';
  const blocks = order === 'experienced'
    ? [
        summaryBlock,
        skillsBlock,
        experienceBlock,
        projectsBlock,
        educationBlock,
        certificationsBlock,
        leadershipBlock,
        courseworkBlock,
      ]
    : [
        educationBlock,
        summaryBlock,
        skillsBlock,
        projectsBlock,
        experienceBlock,
        certificationsBlock,
        courseworkBlock,
        leadershipBlock,
      ];

  const body = blocks.filter(Boolean).join('\n');

  return `\\documentclass[10pt,a4paper]{article}
\\usepackage[margin=0.6in]{geometry}
\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage{enumitem}
\\usepackage{titlesec}
\\usepackage{xcolor}
\\usepackage{helvet}
\\usepackage[hidelinks]{hyperref}
\\renewcommand{\\familydefault}{\\sfdefault}
\\usepackage{fancyhdr}
\\input{glyphtounicode}
\\pdfgentounicode=1
\\pagestyle{fancy}
\\fancyhf{}
\\renewcommand{\\headrulewidth}{0pt}
\\cfoot{\\thepage}
\\urlstyle{same}

\\titleformat{\\section}{\\large\\bfseries\\raggedright}{}{0em}{\\MakeUppercase}[\\titlerule]
\\titlespacing*{\\section}{0pt}{10pt}{4pt}

\\setlist{itemsep=1pt,topsep=2pt,parsep=0pt}

\\begin{document}

\\begin{center}
{\\LARGE\\bfseries ${name}}\\\\[2pt]
{\\normalsize ${subtitle}}\\\\[3pt]
{\\small ${contact}}
\\end{center}

\\vspace{2pt}

${body}

\\end{document}
`;
}

/**
 * Render the Apex ATS 1-page compact single-column template (`apex-1`).
 * Layout macros adapted from Naveen-Beniwal/ats-resume-templates (MIT License).
 * Heavy/conflicting packages (tikz, multicol, fontawesome) are intentionally omitted
 * for reliable ATS text extraction and fast server-side LaTeX compilation.
 */
function renderApexLatex(data: ResumePayload): string {
  const p = data.personal;
  const e = data.education;

  const name = escapeLaTeX(p.fullName);
  const contact = joinNonEmpty(buildContactParts(p), ' ~ $|$ ~ ');

  const summaryBlock = data.summary.careerObjective.trim().length > 0
    ? `
\\section{Summary}
\\small{${escapeLaTeX(data.summary.careerObjective.trim())}}
\\vspace{-4pt}
`
    : '';

  const groups = [
    { label: 'Programming Languages', items: data.skills.languages },
    { label: 'Frameworks \\& Web', items: data.skills.web },
    { label: 'Databases', items: data.skills.databases },
    { label: 'Developer Tools', items: data.skills.tools },
    { label: 'AI \\& Data', items: data.skills.ai },
    { label: 'Other', items: data.skills.other },
  ].filter((g) => g.items.length > 0);

  const skillsBlock = groups.length > 0
    ? `
\\section{Technical Skills}
\\begin{itemize}[leftmargin=0.15in, label={}]
  \\small{\\item{
${groups
  .map(
    ({ label, items }) =>
      `    \\textbf{${label}}{: ${items.map((i) => escapeLaTeX(i)).join(', ')}}`,
  )
  .join(' \\\\\n')}
  }}
\\end{itemize}
\\vspace{-8pt}
`
    : '';

  const experienceItems = filterIncluded(data.experience);
  const experienceBlock = experienceItems.length > 0
    ? `
\\section{Experience}
\\resumeSubHeadingListStart
${experienceItems
  .map((exp) => {
    const validBullets = exp.bullets.map((b) => b.trim()).filter(Boolean);
    const items = validBullets.length > 0
      ? `\n  \\resumeItemListStart\n${validBullets.map((b) => `    \\resumeItem{${escapeLaTeX(b)}}`).join('\n')}\n  \\resumeItemListEnd`
      : '';
    return `  \\resumeSubheading\n    {${escapeLaTeX(exp.company)}}{${escapeLaTeX(exp.dates)}}\n    {${escapeLaTeX(exp.role)}}{}${items}`;
  })
  .join('\n')}
\\resumeSubHeadingListEnd
\\vspace{-6pt}
`
    : '';

  const projectItems = filterIncluded(data.projects);
  const projectsBlock = projectItems.length > 0
    ? `
\\section{Projects}
\\resumeSubHeadingListStart
${projectItems
  .map((proj) => {
    const tech = proj.techStack.map((t) => escapeLaTeX(t)).join(', ');
    const linkTex = renderLatexLink(proj.link, 'Link');
    const headingParts = [
      `\\textbf{${escapeLaTeX(proj.title)}}`,
      tech ? `\\emph{${tech}}` : '',
      linkTex,
    ].filter(Boolean).join(' $|$ ');
    const dates = `${escapeLaTeX(proj.startDate)}--${escapeLaTeX(proj.endDate)}`;
    const validBullets = proj.bullets.map((b) => b.trim()).filter(Boolean);
    const items = validBullets.length > 0
      ? `\n  \\resumeItemListStart\n${validBullets.map((b) => `    \\resumeItem{${escapeLaTeX(b)}}`).join('\n')}\n  \\resumeItemListEnd`
      : '';
    return `  \\resumeProjectHeading\n    {${headingParts}}{${dates}}${items}`;
  })
  .join('\n')}
\\resumeSubHeadingListEnd
\\vspace{-6pt}
`
    : '';

  const cgpaLine = buildCgpaLine(e.cgpas);
  const latestCgpa = [...e.cgpas].reverse().find((c) => c.value.trim().length > 0);
  const latestGpaText = latestCgpa
    ? ` | GPA: ${escapeLaTeX(latestCgpa.value.trim())}${latestCgpa.max?.trim() ? `/${escapeLaTeX(latestCgpa.max.trim())}` : ''}`
    : '';
  const educationBlock = `
\\section{Education}
\\resumeSubHeadingListStart
  \\resumeSubheading
    {${escapeLaTeX(e.college)}}{${escapeLaTeX(e.startYear)}--${escapeLaTeX(e.endYear)}}
    {${escapeLaTeX(e.degree)}, ${escapeLaTeX(e.specialization)}${latestGpaText}}{Sem ${escapeLaTeX(e.currentSemester)}}
${cgpaLine ? `  \\resumeItemListStart\n    \\resumeItem{Semester CGPAs: ${cgpaLine}}\n  \\resumeItemListEnd\n` : ''}\\resumeSubHeadingListEnd
\\vspace{-6pt}
`;

  const achievements = filterIncluded(data.achievements);
  const certifications = achievements.filter((a) => a.type === 'certification');
  const certificationsBlock = certifications.length > 0
    ? `
\\section{Certifications}
\\resumeItemListStart
${certifications
  .map((a) => {
    const detail = a.detail?.trim() ? ` — ${escapeLaTeX(a.detail.trim())}` : '';
    return `  \\resumeItem{\\textbf{${escapeLaTeX(a.title)}} (${escapeLaTeX(a.organization)}, ${escapeLaTeX(a.date)})${detail}}`;
  })
  .join('\n')}
\\resumeItemListEnd
\\vspace{-4pt}
`
    : '';

  const coursework = achievements.filter((a) => a.type === 'coursework');
  const courseworkBlock = coursework.length > 0
    ? `
\\section{Relevant Coursework}
\\small{${coursework.map((a) => escapeLaTeX(a.title)).join(', ')}}
\\vspace{-2pt}
`
    : '';

  const leadership = achievements.filter(
    (a) => a.type === 'leadership' || a.type === 'event' || a.type === 'competition',
  );
  const leadershipBlock = leadership.length > 0
    ? `
\\section{Achievements \\& Leadership}
\\resumeItemListStart
${leadership
  .map((a) => {
    const detail = a.detail?.trim() ? ` — ${escapeLaTeX(a.detail.trim())}` : '';
    return `  \\resumeItem{\\textbf{${escapeLaTeX(a.title)}} (${escapeLaTeX(a.organization)}, ${escapeLaTeX(a.date)})${detail}}`;
  })
  .join('\n')}
\\resumeItemListEnd
`
    : '';

  const order = data.sectionOrder ?? 'experienced';
  const blocks = order === 'fresher'
    ? [
        summaryBlock,
        educationBlock,
        skillsBlock,
        projectsBlock,
        experienceBlock,
        certificationsBlock,
        leadershipBlock,
        courseworkBlock,
      ]
    : [
        summaryBlock,
        skillsBlock,
        experienceBlock,
        projectsBlock,
        educationBlock,
        certificationsBlock,
        leadershipBlock,
        courseworkBlock,
      ];

  const body = blocks.filter(Boolean).join('\n');

  return `\\documentclass[letterpaper,10pt]{article}
\\usepackage[margin=0.5in]{geometry}
\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{fancyhdr}
\\usepackage{xcolor}
\\input{glyphtounicode}
\\pdfgentounicode=1

\\pagestyle{fancy}
\\fancyhf{}
\\fancyfoot{}
\\renewcommand{\\headrulewidth}{0pt}
\\renewcommand{\\footrulewidth}{0pt}
\\urlstyle{same}
\\raggedbottom
\\raggedright
\\setlength{\\tabcolsep}{0in}

\\titleformat{\\section}{
  \\vspace{-4pt}\\raggedright\\large\\bfseries
}{}{0em}{\\MakeUppercase}[\\color{black}\\titlerule \\vspace{-4pt}]

\\newcommand{\\resumeItem}[1]{\\item\\small{{#1 \\vspace{-2pt}}}}
\\newcommand{\\resumeSubheading}[4]{
  \\vspace{-2pt}\\item
    \\begin{tabular*}{1.0\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}
      \\textbf{#1} & \\textbf{\\small #2} \\\\
      \\textit{\\small #3} & \\textit{\\small #4} \\\\
    \\end{tabular*}\\vspace{-6pt}
}
\\newcommand{\\resumeProjectHeading}[2]{
  \\item
    \\begin{tabular*}{1.0\\textwidth}{l@{\\extracolsep{\\fill}}r}
      \\small #1 & \\textbf{\\small #2} \\\\
    \\end{tabular*}\\vspace{-6pt}
}
\\renewcommand\\labelitemi{$\\vcenter{\\hbox{\\tiny$\\bullet$}}$}
\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0.0in, label={}]}
\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}
\\newcommand{\\resumeItemListStart}{\\begin{itemize}[leftmargin=0.18in]}
\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-4pt}}

\\begin{document}

\\begin{center}
  {\\Huge\\bfseries ${name}} \\\\[4pt]
  \\small ${contact}
  \\vspace{-6pt}
\\end{center}

${body}

\\end{document}
`;
}

type LatexCvVariant =
  | 'lcv-classic'
  | 'lcv-modern'
  | 'lcv-minimal'
  | 'lcv-rows'
  | 'lcv-two-col'
  | 'lcv-sidebar'
  | 'lcv-sidebar-left';

const LATEXCV_PALETTE: Record<LatexCvVariant, { accent: string; muted: string; bg: string; margin: string }> = {
  'lcv-classic':      { accent: '1F3A5F', muted: '4B5563', bg: 'F3F4F6', margin: '0.55in' },
  'lcv-modern':       { accent: '0E7490', muted: '475569', bg: 'ECFEFF', margin: '0.55in' },
  'lcv-minimal':      { accent: '111827', muted: '6B7280', bg: 'F9FAFB', margin: '0.6in' },
  'lcv-rows':         { accent: '1E293B', muted: '475569', bg: 'F1F5F9', margin: '0.5in' },
  'lcv-two-col':      { accent: '0F4C81', muted: '475569', bg: 'EFF6FF', margin: '0.5in' },
  'lcv-sidebar':      { accent: '1D4ED8', muted: '475569', bg: 'F8FAFC', margin: '0.45in' },
  'lcv-sidebar-left': { accent: '0F766E', muted: '475569', bg: 'F0FDFA', margin: '0.45in' },
};

const PHOTO_SUPPORTED_TEMPLATES = new Set<LatexCvVariant>([
  'lcv-classic',
  'lcv-modern',
  'lcv-two-col',
  'lcv-sidebar',
  'lcv-sidebar-left',
]);

export function isPhotoSupportedTemplate(template: string): boolean {
  return PHOTO_SUPPORTED_TEMPLATES.has(template as LatexCvVariant);
}

/** Detect JPEG or PNG by magic bytes so untrusted files are never fed to pdflatex. */
function detectImageExtension(buf: Buffer): 'jpg' | 'png' | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return 'png';
  }
  return null;
}

async function prepareLocalPhoto(studentId: string, tmpDir: string): Promise<string | null> {
  try {
    const profile = await prisma.studentProfile.findUnique({
      where: { studentId },
      select: { photoDriveId: true },
    });
    if (!profile?.photoDriveId) return null;
    const streamed = await driveService.streamDriveFile(profile.photoDriveId);
    const chunks: Buffer[] = [];
    for await (const chunk of streamed.stream as AsyncIterable<Buffer | string>) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      if (chunks.reduce((sum, c) => sum + c.length, 0) > 5 * 1024 * 1024) return null;
    }
    const buf = Buffer.concat(chunks);
    const ext = detectImageExtension(buf);
    if (!ext) return null;
    const filename = `profile-photo.${ext}`;
    fs.writeFileSync(path.join(tmpDir, filename), buf);
    return filename;
  } catch (err) {
    logger.warn('[Resume] Skipping profile photo (fetch failed)', { studentId, err: String(err) });
    return null;
  }
}

/**
 * Render the 7 jankapunkt/latexcv layout variants (MIT License, Copyright 2017 Jan Küster).
 * Keeps minimal pdflatex packages (no tikz/fontawesome) and explicit bold headings
 * with \pdfgentounicode=1 for reliable text extraction.
 */
function renderLatexCvTemplate(
  data: ResumePayload,
  variant: LatexCvVariant,
  localPhotoFilename?: string | null,
): string {
  const showPhoto = Boolean(
    data.personal.includePhoto &&
    localPhotoFilename &&
    isPhotoSupportedTemplate(variant) &&
    /^[a-zA-Z0-9._-]+\.(jpg|png)$/.test(localPhotoFilename),
  );
  const p = data.personal;
  const e = data.education;
  const palette = LATEXCV_PALETTE[variant];
  const name = escapeLaTeX(p.fullName);
  const subtitle = escapeLaTeX(`${e.degree} — ${e.specialization}`);
  const contactList = buildContactParts(p);
  const contactLine = joinNonEmpty(contactList, ' \\quad | \\quad ');
  const contactStacked = contactList.map((c) => `\\small ${c}`).join(' \\\\[2pt]\n');

  const cgpaLine = buildCgpaLine(e.cgpas);

  const skillGroups = [
    { label: 'Languages', items: data.skills.languages },
    { label: 'Web', items: data.skills.web },
    { label: 'Databases', items: data.skills.databases },
    { label: 'Tools', items: data.skills.tools },
    { label: 'AI', items: data.skills.ai },
    { label: 'Other', items: data.skills.other },
  ].filter((g) => g.items.length > 0);

  const projectItems = filterIncluded(data.projects);
  const experienceItems = filterIncluded(data.experience);
  const achievements = filterIncluded(data.achievements);
  const certifications = achievements.filter((a) => a.type === 'certification');
  const coursework = achievements.filter((a) => a.type === 'coursework');
  const leadership = achievements.filter(
    (a) => a.type === 'leadership' || a.type === 'event' || a.type === 'competition',
  );

  const renderSkillsBlock = (compact = false) =>
    skillGroups.length > 0
      ? `\\section{Technical Skills}\n${skillGroups
          .map(({ label, items }) =>
            compact
              ? `\\textbf{${escapeLaTeX(label)}:} \\\\\n\\small ${items.map((i) => escapeLaTeX(i)).join(', ')}`
              : `\\textbf{${escapeLaTeX(label)}:} ${items.map((i) => escapeLaTeX(i)).join(', ')}`,
          )
          .join(compact ? ' \\\\[4pt]\n' : ' \\\\\n')}\n`
      : '';

  const renderSummaryBlock = () =>
    data.summary.careerObjective.trim()
      ? `\\section{Summary}\n\\small ${escapeLaTeX(data.summary.careerObjective.trim())}\n`
      : '';

  const renderEducationBlock = (rowMode = false) => {
    const dates = `${escapeLaTeX(e.startYear)}--${escapeLaTeX(e.endYear)}`;
    if (rowMode) {
      return `\\section{Education}\n\\noindent\\begin{tabular*}{\\textwidth}{@{}p{0.18\\textwidth}p{0.80\\textwidth}@{}}\n\\textbf{\\small ${dates}} & \\textbf{${escapeLaTeX(e.degree)} — ${escapeLaTeX(e.specialization)}} \\\\\n & \\textit{${escapeLaTeX(e.college)}} \\\\\n${cgpaLine ? ` & \\small\\textbf{CGPA:} ${cgpaLine} \\\\\n` : ''} & \\small Semester ${escapeLaTeX(e.currentSemester)} \\\\\n\\end{tabular*}\n`;
    }
    return `\\section{Education}\n\\noindent\\textbf{${escapeLaTeX(e.degree)} — ${escapeLaTeX(e.specialization)}} \\hfill \\textbf{\\small ${dates}} \\\\\n\\textit{${escapeLaTeX(e.college)}} \\\\\n${cgpaLine ? `\\small\\textbf{Academic Performance:} ${cgpaLine} \\\\\n` : ''}\\small\\textbf{Current Status:} Semester ${escapeLaTeX(e.currentSemester)}\n`;
  };

  const renderExperienceBlock = (rowMode = false) => {
    if (experienceItems.length === 0) return '';
    const entries = experienceItems
      .map((exp) => {
        const validBullets = exp.bullets.map((b) => b.trim()).filter(Boolean);
        const bulletTex = validBullets.length > 0
          ? `\n\\begin{itemize}[leftmargin=0.18in,nosep]\n${validBullets.map((b) => `\\item ${escapeLaTeX(b)}`).join('\n')}\n\\end{itemize}`
          : '';
        if (rowMode) {
          return `\\noindent\\begin{tabular*}{\\textwidth}{@{}p{0.18\\textwidth}p{0.80\\textwidth}@{}}\n\\textbf{\\small ${escapeLaTeX(exp.dates)}} & \\textbf{${escapeLaTeX(exp.role)}} — ${escapeLaTeX(exp.company)}${bulletTex} \\\\\n\\end{tabular*}`;
        }
        return `\\noindent\\textbf{${escapeLaTeX(exp.role)}} — ${escapeLaTeX(exp.company)} \\hfill \\textbf{\\small ${escapeLaTeX(exp.dates)}}${bulletTex}`;
      })
      .join('\n\\vspace{4pt}\n');
    return `\\section{Experience}\n${entries}\n`;
  };

  const renderProjectsBlock = (rowMode = false) => {
    if (projectItems.length === 0) return '';
    const entries = projectItems
      .map((proj) => {
        const tech = proj.techStack.map((t) => escapeLaTeX(t)).join(', ');
        const dates = `${escapeLaTeX(proj.startDate)}--${escapeLaTeX(proj.endDate)}`;
        const linkTex = renderLatexLink(proj.link, 'Link');
        const meta = [tech ? `\\textit{${tech}}` : '', linkTex].filter(Boolean).join(' | ');
        const validBullets = proj.bullets.map((b) => b.trim()).filter(Boolean);
        const bulletTex = validBullets.length > 0
          ? `\n\\begin{itemize}[leftmargin=0.18in,nosep]\n${validBullets.map((b) => `\\item ${escapeLaTeX(b)}`).join('\n')}\n\\end{itemize}`
          : '';
        if (rowMode) {
          return `\\noindent\\begin{tabular*}{\\textwidth}{@{}p{0.18\\textwidth}p{0.80\\textwidth}@{}}\n\\textbf{\\small ${dates}} & \\textbf{${escapeLaTeX(proj.title)}}${meta ? ` (${meta})` : ''}${bulletTex} \\\\\n\\end{tabular*}`;
        }
        return `\\noindent\\textbf{${escapeLaTeX(proj.title)}}${meta ? ` (${meta})` : ''} \\hfill \\textbf{\\small ${dates}}${bulletTex}`;
      })
      .join('\n\\vspace{4pt}\n');
    return `\\section{Projects}\n${entries}\n`;
  };

  const renderCertificationsBlock = () =>
    certifications.length > 0
      ? `\\section{Certifications}\n\\begin{itemize}[leftmargin=0.16in,nosep]\n${certifications
          .map((a) => {
            const detail = a.detail?.trim() ? ` — ${escapeLaTeX(a.detail.trim())}` : '';
            return `\\item \\textbf{${escapeLaTeX(a.title)}} (${escapeLaTeX(a.organization)}, ${escapeLaTeX(a.date)})${detail}`;
          })
          .join('\n')}\n\\end{itemize}\n`
      : '';

  const renderCourseworkBlock = () =>
    coursework.length > 0
      ? `\\section{Relevant Coursework}\n\\small ${coursework.map((a) => escapeLaTeX(a.title)).join(', ')}\n`
      : '';

  const renderLeadershipBlock = () =>
    leadership.length > 0
      ? `\\section{Achievements \\& Leadership}\n\\begin{itemize}[leftmargin=0.16in,nosep]\n${leadership
          .map((a) => {
            const detail = a.detail?.trim() ? ` — ${escapeLaTeX(a.detail.trim())}` : '';
            return `\\item \\textbf{${escapeLaTeX(a.title)}} (${escapeLaTeX(a.organization)}, ${escapeLaTeX(a.date)})${detail}`;
          })
          .join('\n')}\n\\end{itemize}\n`
      : '';

  const isRowMode = variant === 'lcv-rows';
  const order = data.sectionOrder ?? 'fresher';
  const mainBlocks = order === 'experienced'
    ? [
        renderSummaryBlock(),
        renderExperienceBlock(isRowMode),
        renderProjectsBlock(isRowMode),
        renderEducationBlock(isRowMode),
        renderCertificationsBlock(),
        renderLeadershipBlock(),
        renderCourseworkBlock(),
      ]
    : [
        renderSummaryBlock(),
        renderEducationBlock(isRowMode),
        renderProjectsBlock(isRowMode),
        renderExperienceBlock(isRowMode),
        renderCertificationsBlock(),
        renderLeadershipBlock(),
        renderCourseworkBlock(),
      ];

  const singleColumnBody = (order === 'experienced'
    ? [
        renderSummaryBlock(),
        renderSkillsBlock(false),
        renderExperienceBlock(isRowMode),
        renderProjectsBlock(isRowMode),
        renderEducationBlock(isRowMode),
        renderCertificationsBlock(),
        renderLeadershipBlock(),
        renderCourseworkBlock(),
      ]
    : [
        renderSummaryBlock(),
        renderEducationBlock(isRowMode),
        renderSkillsBlock(false),
        renderProjectsBlock(isRowMode),
        renderExperienceBlock(isRowMode),
        renderCertificationsBlock(),
        renderLeadershipBlock(),
        renderCourseworkBlock(),
      ]
  ).filter(Boolean).join('\n');

  const photoBoxTex = (size = '0.95in') =>
    showPhoto
      ? `\\includegraphics[width=${size},height=${size},keepaspectratio]{${localPhotoFilename}}`
      : '';

  const headerTex =
    variant === 'lcv-modern'
      ? showPhoto
        ? `\\noindent\\colorbox{lcvbg}{\\parbox{\\dimexpr\\textwidth-2\\fboxsep\\relax}{\\vspace{6pt}\\begin{minipage}[c]{0.78\\linewidth}\\raggedright{\\Huge\\bfseries\\color{lcvaccent} ${name}}\\\\[2pt]{\\normalsize\\color{lcvmuted} ${subtitle}}\\\\[4pt]{\\small ${contactLine}}\\end{minipage}\\hfill\\begin{minipage}[c]{0.18\\linewidth}\\raggedleft ${photoBoxTex('0.9in')}\\end{minipage}\\vspace{6pt}}}\\vspace{6pt}`
        : `\\noindent\\colorbox{lcvbg}{\\parbox{\\dimexpr\\textwidth-2\\fboxsep\\relax}{\\vspace{6pt}\\centering{\\Huge\\bfseries\\color{lcvaccent} ${name}}\\\\[2pt]{\\normalsize\\color{lcvmuted} ${subtitle}}\\\\[4pt]{\\small ${contactLine}}\\vspace{6pt}}}\\vspace{6pt}`
      : variant === 'lcv-minimal'
        ? `{\\raggedright{\\Huge\\bfseries ${name}}\\\\[2pt]{\\normalsize\\color{lcvmuted} ${subtitle}}\\\\[4pt]{\\small ${contactLine}}}\\vspace{6pt}`
        : showPhoto && (variant === 'lcv-classic' || variant === 'lcv-two-col')
          ? `\\noindent\\begin{minipage}[c]{0.78\\textwidth}\\raggedright{\\Huge\\bfseries\\color{lcvaccent} ${name}}\\\\[2pt]{\\normalsize\\color{lcvmuted} ${subtitle}}\\\\[4pt]{\\small ${contactLine}}\\end{minipage}\\hfill\\begin{minipage}[c]{0.18\\textwidth}\\raggedleft ${photoBoxTex('0.9in')}\\end{minipage}\\vspace{6pt}`
          : `\\begin{center}\n{\\Huge\\bfseries\\color{lcvaccent} ${name}}\\\\[2pt]\n{\\normalsize\\color{lcvmuted} ${subtitle}}\\\\[4pt]\n{\\small ${contactLine}}\n\\end{center}\\vspace{4pt}`;

  let documentBody: string;
  if (variant === 'lcv-sidebar' || variant === 'lcv-sidebar-left') {
    const mainPane = `\\begin{minipage}[t]{0.66\\textwidth}\n${mainBlocks.filter(Boolean).join('\n')}\n\\end{minipage}`;
    const sidebarPhoto = showPhoto ? `\\begin{center}${photoBoxTex('1.05in')}\\end{center}\\vspace{2pt}\n` : '';
    const sidePane = `\\begin{minipage}[t]{0.30\\textwidth}\n\\colorbox{lcvbg}{\\parbox{\\dimexpr\\linewidth-2\\fboxsep\\relax}{\\vspace{4pt}${sidebarPhoto}\\section{Contact}\n${contactStacked}\n\\vspace{6pt}\n${renderSkillsBlock(true)}\n\\vspace{4pt}}}\n\\end{minipage}`;
    documentBody = `${headerTex}\n${variant === 'lcv-sidebar-left' ? `${sidePane}\\hfill${mainPane}` : `${mainPane}\\hfill${sidePane}`}`;
  } else if (variant === 'lcv-two-col') {
    const leftCol = [renderSummaryBlock(), renderEducationBlock(false), renderSkillsBlock(false), renderCourseworkBlock()].filter(Boolean).join('\n');
    const rightCol = [renderExperienceBlock(false), renderProjectsBlock(false), renderCertificationsBlock(), renderLeadershipBlock()].filter(Boolean).join('\n');
    documentBody = `${headerTex}\n\\begin{minipage}[t]{0.47\\textwidth}\n${leftCol}\n\\end{minipage}\\hfill\\begin{minipage}[t]{0.49\\textwidth}\n${rightCol}\n\\end{minipage}`;
  } else {
    documentBody = `${headerTex}\n${singleColumnBody}`;
  }

  return `\\documentclass[10pt,a4paper]{article}
\\usepackage[margin=${palette.margin}]{geometry}
\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage{enumitem}
\\usepackage{titlesec}
\\usepackage{xcolor}
\\usepackage{helvet}
\\usepackage[hidelinks]{hyperref}
\\renewcommand{\\familydefault}{\\sfdefault}
\\usepackage{fancyhdr}
\\input{glyphtounicode}
\\pdfgentounicode=1
${showPhoto ? '\\usepackage{graphicx}\n' : ''}
\\definecolor{lcvaccent}{HTML}{${palette.accent}}
\\definecolor{lcvmuted}{HTML}{${palette.muted}}
\\definecolor{lcvbg}{HTML}{${palette.bg}}

\\pagestyle{fancy}
\\fancyhf{}
\\renewcommand{\\headrulewidth}{0pt}
\\urlstyle{same}
\\raggedbottom
\\raggedright
\\setlength{\\parindent}{0pt}

\\titleformat{\\section}{\\large\\bfseries\\raggedright\\color{lcvaccent}}{}{0em}{\\MakeUppercase}[\\color{lcvaccent}\\titlerule]
\\titlespacing*{\\section}{0pt}{8pt}{3pt}
\\setlist{itemsep=1pt,topsep=2pt,parsep=0pt}

\\begin{document}
${documentBody}
\\end{document}
`;
}

/** Render the complete resume payload into LaTeX for the selected template. */
export function renderResumeLatex(
  data: ResumePayload,
  options?: { localPhotoFilename?: string | null },
): string {
  if (data.template === 'apex-1') {
    return renderApexLatex(data);
  }
  if (data.template in LATEXCV_PALETTE) {
    return renderLatexCvTemplate(
      data,
      data.template as LatexCvVariant,
      options?.localPhotoFilename,
    );
  }
  return renderClassicLatex(data);
}

/** Compile LaTeX to PDF with latexmk under a wall-clock timeout.
 *
 * The returned error is intentionally generic: the .log can echo user-supplied
 * text, and student data must never be written to logs or stored (SEC-6).
 */
async function compileLatex(
  texContent: string,
  jobId: string,
  existingTmpDir?: string,
): Promise<{ pdfPath: string | null; error: string | null }> {
  const tmpDir = existingTmpDir ?? fs.mkdtempSync(path.join(os.tmpdir(), `resume-${jobId}-`));
  const texFile = path.join(tmpDir, 'resume.tex');
  fs.writeFileSync(texFile, texContent, 'utf8');

  try {
    await execFileAsync(
      'latexmk',
      [
        '-pdf',
        '-no-shell-escape',
        '-interaction=nonstopmode',
        `-jobname=${jobId}`,
        texFile,
      ],
      { cwd: tmpDir, timeout: LATEX_TIMEOUT_MS, maxBuffer: 50 * 1024 * 1024 },
    );
    const pdfPath = path.join(tmpDir, `${jobId}.pdf`);
    if (fs.existsSync(pdfPath)) {
      return { pdfPath, error: null };
    }
    return { pdfPath: null, error: 'LaTeX build completed but no PDF was produced.' };
  } catch (err) {
    logger.warn('[Resume] latexmk failed', {
      jobId,
      error: err instanceof Error ? err.message : String(err),
    });
    return {
      pdfPath: null,
      error: 'LaTeX compilation failed.',
    };
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup failures.
    }
  }
}

/** Store the compiled PDF (local disk in dev, Drive in production). */
async function storePdf(
  jobId: string,
  pdfPath: string,
): Promise<{ filePath: string; sizeMb: number }> {
  const buffer = fs.readFileSync(pdfPath);
  const sizeMb = parseFloat((buffer.length / (1024 * 1024)).toFixed(2));

  if (env.NODE_ENV === 'production') {
    const driveFileId = await driveServiceUpload(buffer, `${jobId}.pdf`);
    return { filePath: driveFileId, sizeMb };
  }

  fs.mkdirSync(PDF_DIR, { recursive: true });
  const dest = path.resolve(PDF_DIR, `${jobId}.pdf`);
  fs.copyFileSync(pdfPath, dest);
  return { filePath: `${jobId}.pdf`, sizeMb };
}

async function driveServiceUpload(
  buffer: Buffer,
  filename: string,
): Promise<string> {
  const fileId = await driveService.uploadFile(
    {
      buffer,
      originalname: filename,
      mimetype: 'application/pdf',
      size: buffer.length,
    },
    filename,
    env.GOOGLE_DRIVE_ROOT_FOLDER_ID || 'root',
    `Resumes`,
  );
  return fileId;
}

/** Build the "PDF ready" email (no attachment here; caller adds it). */
export function doneEmailBody(
  studentName: string,
  fileName: string,
  sizeMb: number,
  downloadUrl: string,
): { subject: string; text: string; html: string } {
  const attach = sizeMb < MAX_ATTACHMENT_MB;
  const attachHtml = attach
    ? '<p>The PDF is attached to this email.</p>'
    : `<p>The PDF is larger than 5 MB, so it is not attached. <a href="${escapeHtml(downloadUrl)}">Download it here</a>.</p>`;
  return {
    subject: 'Your resume PDF is ready',
    text: `Hi ${studentName},\n\nYour resume PDF (${fileName}, ${sizeMb.toFixed(2)} MB) is ready.\n${
      attach
        ? 'The PDF is attached to this email.'
        : `The PDF is larger than 5 MB, so it is not attached. Download it here: ${downloadUrl}`
    }\nYou can also download it anytime from your portal.\n\n— ELITE Committee`,
    html: `<p>Hi ${escapeHtml(studentName)},</p>` +
      `<p>Your resume PDF <b>${escapeHtml(fileName)}</b> (${sizeMb.toFixed(2)} MB) is ready.</p>` +
      attachHtml +
      '<p>You can also download it anytime from your portal.</p>' +
      '<p>— ELITE Committee</p>',
  };
}

function failedEmailBody(studentName: string): { subject: string; text: string; html: string } {
  return {
    subject: 'We could not build your resume PDF',
    text: `Hi ${studentName},\n\nWe weren't able to generate your resume PDF. Please check your entered fields and try generating again.\n\n— ELITE Committee`,
    html: `<p>Hi ${escapeHtml(studentName)},</p>` +
      `<p>We weren't able to generate your resume PDF. Please check your entered fields and try generating again.</p>` +
      `<p>— ELITE Committee</p>`,
  };
}

/** Send one email and log it in EmailLog, deduped by emailedAt. */
async function notifyAndLog(
  jobId: string,
  to: string,
  studentName: string,
  status: 'DONE' | 'FAILED',
  filePath: string | null,
  sizeMb: number,
  downloadUrl: string,
) {
  const body =
    status === 'DONE'
      ? doneEmailBody(studentName, `${jobId}.pdf`, sizeMb, downloadUrl)
      : failedEmailBody(studentName);

  const input: ResendSendInput = {
    to,
    subject: body.subject,
    html: body.html,
    text: body.text,
  };

  // Attach the PDF only when under 5 MB and available locally (dev).
  if (status === 'DONE' && sizeMb < MAX_ATTACHMENT_MB && env.NODE_ENV !== 'production' && filePath) {
    const localPath = path.resolve(PDF_DIR, filePath);
    if (fs.existsSync(localPath)) {
      input.attachments = [
        {
          content: fs.readFileSync(localPath),
          filename: `${jobId}.pdf`,
          contentType: 'application/pdf',
        },
      ];
    }
  }

  // Mark emailed first to prevent duplicate sends if the DB or worker retries after sendEmail.
  await repo.markResumeJobEmailed(jobId);

  await sendEmail(input);

  await prisma.emailLog.create({
    data: {
      eventId: env.ACTIVE_EVENT_ID,
      submissionId: jobId,
      templateType: 'RESUME',
      status: status === 'DONE' ? 'sent' : 'failed',
      resumeJobId: jobId,
    },
  });
}

/** Process one claimed job end-to-end. */
export async function processJob(job: ResumeJobRow): Promise<void> {
  const { id, studentId, data, attempt, maxAttempts } = job;

  try {
    const payload = data as ResumePayload;
    const wantsPhoto = Boolean(
      payload.personal?.includePhoto && isPhotoSupportedTemplate(payload.template),
    );
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `resume-${id}-`));
    const localPhotoFilename = wantsPhoto ? await prepareLocalPhoto(studentId, tmpDir) : null;
    const tex = renderResumeLatex(payload, { localPhotoFilename });
    const result = await compileLatex(tex, id, tmpDir);

    if (result.error) {
      throw new Error(result.error);
    }

    const stored = await storePdf(id, result.pdfPath!);

    await repo.updateResumeJob(id, {
      status: 'DONE',
      filePath: stored.filePath,
      errorSummary: null,
      attempt,
    });

    logger.info('[Resume] Build succeeded', { jobId: id, studentId, sizeMb: stored.sizeMb });
    await prisma.activityLog.create({
      data: {
        eventId: env.ACTIVE_EVENT_ID,
        category: 'FILE_UPLOAD',
        action: 'Resume builder: PDF generated',
        details: `studentId=${studentId}; jobId=${id}`,
        status: 'SUCCESS',
      },
    }).catch(() => undefined);

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: { email: true, name: true },
    });
    if (student?.email) {
      await notifyAndLog(
        id,
        student.email,
        student.name || 'there',
        'DONE',
        stored.filePath,
        stored.sizeMb,
        `/api/student/resume/jobs/${id}/download`,
      );
    }
    return;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn('[Resume] Build failed', {
      jobId: id,
      studentId,
      attempt,
      error: message,
    });
    const errorSummary = 'LaTeX build failed.'; // sanitized: no student data

    const backoffSec = repo.resumeRetryBackoffSec()[attempt - 1] ?? 0;
    if (attempt < maxAttempts) {
      // Requeue for retry after backoff.
      await repo.updateResumeJob(id, {
        status: 'QUEUED',
        errorSummary,
        attempt: attempt + 1,
        retryAt: new Date(Date.now() + backoffSec * 1000),
      });
      return;
    }

    await repo.updateResumeJob(id, {
      status: 'FAILED',
      filePath: null,
      errorSummary,
      attempt: maxAttempts,
    });

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: { email: true, name: true },
    });
    if (student?.email) {
      await notifyAndLog(id, student.email, student.name || 'there', 'FAILED', null, 0, '');
    }
    return;
  }
}

/** Claim one queued job and process it. Returns true if a job was handled. */
export async function claimAndProcess(): Promise<boolean> {
  const job = (await repo.claimQueuedJob()) as ResumeJobRow | null;
  if (!job) return false;
  await processJob(job);
  return true;
}

/** Main loop: poll the database for queued jobs forever. */
export async function runWorker(): Promise<void> {
  logger.info('[Resume Worker] Starting resume build worker', {
    pollIntervalMs: POLL_INTERVAL_MS,
    latexTimeoutSec: env.RESUME_LATEX_TIMEOUT_SEC,
  });
  while (true) {
    try {
      const handled = await claimAndProcess();
      if (!handled) {
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      }
    } catch (err) {
      logger.error('[Resume Worker] Unexpected loop error', { err });
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    }
  }
}
