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

/** Escape a user-supplied string so it is safe inside a LaTeX document. */
export function escapeLaTeX(value: unknown): string {
  if (value === null || value === undefined) return '';
  const s = String(value);
  // Backslash first so its replacement is never re-scanned.
  return s
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/&/g, '\\&')
    .replace(/%/g, '\\%')
    .replace(/\$/g, '\\$')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}')
    .replace(/\n/g, ' ')
    .replace(/\r/g, '');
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

/** Render the complete resume payload into LaTeX (single ATS-friendly template). */
export function renderResumeLatex(data: ResumePayload): string {
  const p = data.personal;
  const e = data.education;

  const name = escapeLaTeX(p.fullName);
  const subtitle = escapeLaTeX(`${e.degree} Student`);
  const contact = joinNonEmpty(
    [
      escapeLaTeX(p.city),
      escapeLaTeX(p.phone),
      escapeLaTeX(p.collegeEmail),
      p.github ? escapeLaTeX(p.github) : '',
      p.linkedin ? escapeLaTeX(p.linkedin) : '',
      p.portfolioUrl ? escapeLaTeX(p.portfolioUrl) : '',
      p.leetcode ? escapeLaTeX(p.leetcode) : '',
      p.codechef ? escapeLaTeX(p.codechef) : '',
      p.hackerrank ? escapeLaTeX(p.hackerrank) : '',
      p.codeforces ? escapeLaTeX(p.codeforces) : '',
    ],
    ' \\quad | \\quad ',
  );

  const blocks: string[] = [];

  // Education (always present)
  const cgpaLine = e.cgpas
    .map((c) => `Sem ${escapeLaTeX(c.value)}: ${escapeLaTeX(c.value)}`)
    .join(' \\quad | \\quad ');
  blocks.push(`
\\section{Education}
\\textbf{${escapeLaTeX(e.degree)} — ${escapeLaTeX(e.specialization)}} \\hfill ${escapeLaTeX(e.startYear)}–${escapeLaTeX(e.endYear)} \\
\\textit{${escapeLaTeX(e.college)}} \\
\\small\\textbf{Academic Performance:} ${cgpaLine} \\
\\small\\textbf{Current Status:} Semester ${escapeLaTeX(e.currentSemester)}
`);

  // Profile / Summary
  if (data.summary.careerObjective.trim().length > 0) {
    blocks.push(`
\\section{Profile}
${bullets(data.summary.careerObjective)}
`);
  }

  // Technical Skills
  const groups = [
    { label: 'Languages', items: data.skills.languages },
    { label: 'Web', items: data.skills.web },
    { label: 'Databases', items: data.skills.databases },
    { label: 'Tools', items: data.skills.tools },
    { label: 'AI', items: data.skills.ai },
    { label: 'Other', items: data.skills.other },
  ].filter((g) => g.items.length > 0);

  if (groups.length > 0) {
    const skillLines = groups
      .map(
        ({ label, items }) =>
          `\\textbf{${escapeLaTeX(label)}:} ${items
            .map((i) => escapeLaTeX(i))
            .join(', ')}`,
      )
      .join(' \\\\ \n');
    blocks.push(`
\\section{Technical Skills}
${skillLines}
`);
  }

  // Projects (required, at least one)
  if (data.projects.length > 0) {
    const projectBlocks = data.projects.map((proj) => {
      const tech = proj.techStack.map((t) => escapeLaTeX(t)).join(', ');
      const dates = `${escapeLaTeX(proj.startDate)}–${escapeLaTeX(proj.endDate)}`;
      const titleLine = `\\textbf{${escapeLaTeX(proj.title)}} ${
        tech.length > 0 ? `[${tech}]` : ''
      } \\hfill ${dates} \\`;
      const bulletsItems = proj.bullets
        .map((b) => `\\item ${escapeLaTeX(b)}`)
        .join('\n');
      return `
\\noindent${titleLine}
\\begin{itemize}[leftmargin=*,nosep]
${bulletsItems}
\\end{itemize}
`;
    });
    blocks.push(`\\section{Projects}\n${projectBlocks.join('\n')}`);
  }

  // Certifications (from achievements of type certification)
  const certifications = data.achievements.filter((a) => a.type === 'certification');
  if (certifications.length > 0) {
    blocks.push(`
\\section{Certifications}
${certifications
  .map((a) => {
    const detailLine = a.detail?.trim() ? ` \\\\ \n\\small ${escapeLaTeX(a.detail.trim())}` : '';
    return `\\textbf{${escapeLaTeX(a.title)}} — ${escapeLaTeX(a.organization)} (${escapeLaTeX(a.date)})${detailLine}`;
  })
  .join('\n\n')}
`);
  }

  // Coursework (from achievements of type coursework)
  const coursework = data.achievements.filter((a) => a.type === 'coursework');
  if (coursework.length > 0) {
    blocks.push(`
\\section{Relevant Coursework}
\\small ${coursework.map((a) => escapeLaTeX(a.title)).join(', ')}
`);
  }

  // Leadership & Activities (leadership, event, competition)
  const leadership = data.achievements.filter(
    (a) =>
      a.type === 'leadership' ||
      a.type === 'event' ||
      a.type === 'competition',
  );
  if (leadership.length > 0) {
    blocks.push(`
\\section{Leadership \\& Activities}
${leadership
  .map(
    (a) =>
      `\\textbf{${escapeLaTeX(a.title)}} — ${escapeLaTeX(a.organization)} (${escapeLaTeX(a.date)}) \\\\ \n\\small ${escapeLaTeX(a.detail)}`,
  )
  .join('\n')}
`);
  }

  const body = blocks.join('\n');

  return `\\documentclass[11pt,a4paper]{article}
\\usepackage[margin=0.8in]{geometry}
\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage{enumitem}
\\usepackage{titlesec}
\\usepackage{xcolor}
\\usepackage{helvet}
\\renewcommand{\\familydefault}{\\sfdefault}
\\usepackage{fancyhdr}
\\pagestyle{fancy}
\\fancyhf{}
\\renewcommand{\\headrulewidth}{0pt}
\\cfoot{\\thepage}

\\titleformat{\\section}{\\Large\\bfseries\\scshape}{}{0em}{}[\\titlerule]
\\titlespacing*{\\section}{0pt}{12pt}{5pt}

\\setlist{itemsep=1pt,topsep=3pt,parsep=0pt}

\\begin{document}

\\begin{center}
{\\Huge\\bfseries ${name}}\\\\[2pt]
{\\large ${subtitle}}\\\\[4pt]
${contact}
\\end{center}

\\vspace{4pt}

${body}

\\end{document}
`;
}

/** Compile LaTeX to PDF with latexmk under a wall-clock timeout.
 *
 * The returned error is intentionally generic: the .log can echo user-supplied
 * text, and student data must never be written to logs or stored (SEC-6).
 */
async function compileLatex(
  texContent: string,
  jobId: string,
): Promise<{ pdfPath: string | null; error: string | null }> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `resume-${jobId}-`));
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
function doneEmailBody(
  studentName: string,
  fileName: string,
  sizeMb: number,
  downloadUrl: string,
): { subject: string; text: string; html: string } {
  const attach = sizeMb < MAX_ATTACHMENT_MB;
  return {
    subject: 'Your resume PDF is ready',
    text: `Hi ${studentName},\n\nYour resume PDF (${fileName}, ${sizeMb.toFixed(2)} MB) is ready.\n${
      attach
        ? 'The PDF is attached to this email.'
        : `The PDF is larger than 5 MB, so it is not attached. Download it here: ${downloadUrl}`
    }\nYou can also download it anytime from your portal.\n\n— ELITE Committee`,
    html: `<p>Hi ${escapeLaTeX(studentName)},</p>` +
      `<p>Your resume PDF <b>${escapeLaTeX(fileName)}</b> (${sizeMb.toFixed(2)} MB) is ready.</p>` +
      attach
        ? '<p>The PDF is attached to this email.</p>'
        : `<p>The PDF is larger than 5 MB, so it is not attached. <a href="${escapeLaTeX(downloadUrl)}">Download it here</a>.</p>` +
      '<p>You can also download it anytime from your portal.</p>' +
      '<p>— ELITE Committee</p>',
  };
}

function failedEmailBody(studentName: string): { subject: string; text: string; html: string } {
  return {
    subject: 'We could not build your resume PDF',
    text: `Hi ${studentName},\n\nWe weren't able to generate your resume PDF. Please check your entered fields and try generating again.\n\n— ELITE Committee`,
    html: `<p>Hi ${escapeLaTeX(studentName)},</p>` +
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

  await sendEmail(input);

  // Prevent duplicate sends on retry (ERR: emailedAt dedup).
  await repo.markResumeJobEmailed(jobId);
  await repo.updateResumeJob(jobId, { emailedAt: new Date() });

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
    const tex = renderResumeLatex(payload);
    const result = await compileLatex(tex, id);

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
