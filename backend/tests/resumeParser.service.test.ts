import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('pdf-parse', () => ({
  default: vi.fn(),
}));

import pdfParse from 'pdf-parse';
import {
  parseResumeBuffer,
  SkillCatalogEntry,
} from '../src/modules/students/services/resumeParser.service';

const mockPdfParse = pdfParse as unknown as ReturnType<typeof vi.fn>;

const SKILL_CATALOG: SkillCatalogEntry[] = [
  { id: 'sk_ts', name: 'TypeScript', category: 'Languages' },
  { id: 'sk_js', name: 'JavaScript', category: 'Languages' },
  { id: 'sk_java', name: 'Java', category: 'Languages' },
  { id: 'sk_c', name: 'C', category: 'Languages' },
  { id: 'sk_cpp', name: 'C++', category: 'Languages' },
  { id: 'sk_cs', name: 'C#', category: 'Languages' },
  { id: 'sk_go', name: 'Go', category: 'Languages' },
  { id: 'sk_r', name: 'R', category: 'Languages' },
  { id: 'sk_py', name: 'Python', category: 'Languages' },
  { id: 'sk_react', name: 'React', category: 'Frontend' },
  { id: 'sk_next', name: 'Next.js', category: 'Frontend' },
  { id: 'sk_node', name: 'Node.js', category: 'Backend' },
  { id: 'sk_pg', name: 'PostgreSQL', category: 'Databases' },
  { id: 'sk_k8s', name: 'Kubernetes', category: 'DevOps & Cloud' },
  { id: 'sk_sklearn', name: 'Scikit-learn', category: 'Data Science & AI' },
  { id: 'sk_css', name: 'CSS3', category: 'Languages' },
];

describe('resumeParser.service: parseResumeBuffer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('matches skills with boundary safety and avoids false positives for Java/C/R/Go', async () => {
    mockPdfParse.mockResolvedValue({
      text: `
        Aarav Demo Student
        Computer Science undergraduate with Good communication skills and React experience.
        Built JavaScript applications and REST services.
        Skills: TypeScript, C++, Python
      `,
    });

    const result = await parseResumeBuffer(Buffer.from('%PDF-1.4 mock'), SKILL_CATALOG);
    const names = result.matchedSkills.map((s) => s.name);

    expect(result.status).toBe('EXTRACTED');
    expect(names).toContain('React');
    expect(names).toContain('JavaScript');
    expect(names).toContain('TypeScript');
    expect(names).toContain('C++');
    expect(names).toContain('Python');

    // Boundary & ambiguity guards
    expect(names).not.toContain('Java');
    expect(names).not.toContain('C');
    expect(names).not.toContain('R');
    expect(names).not.toContain('Go');
    expect(names).not.toContain('CSS3');
  });

  it('matches high-ambiguity skills C, R, Go only in explicit technical context', async () => {
    mockPdfParse.mockResolvedValue({
      text: `
        Technical Skills
        Languages: C, C++, R Studio, Golang, Java
      `,
    });

    const result = await parseResumeBuffer(Buffer.from('%PDF-1.4 mock'), SKILL_CATALOG);
    const names = result.matchedSkills.map((s) => s.name);

    expect(names).toEqual(expect.arrayContaining(['C', 'C++', 'R', 'Go', 'Java']));
  });

  it('resolves built-in aliases and SkillSourceMap aliasEntries', async () => {
    mockPdfParse.mockResolvedValue({
      text: `
        Built backend services using nodejs, postgres, k8s, nextjs, reactjs, ts, and scikit-learn.
        Also used FastAPI via custom alias fastapi-framework.
      `,
    });

    const extendedCatalog: SkillCatalogEntry[] = [
      ...SKILL_CATALOG,
      { id: 'sk_fastapi', name: 'FastAPI', category: 'Backend' },
    ];

    const result = await parseResumeBuffer(
      Buffer.from('%PDF-1.4 mock'),
      extendedCatalog,
      [{ alias: 'fastapi-framework', skillName: 'FastAPI' }]
    );
    const names = result.matchedSkills.map((s) => s.name);

    expect(names).toEqual(
      expect.arrayContaining([
        'Node.js',
        'PostgreSQL',
        'Kubernetes',
        'Next.js',
        'React',
        'TypeScript',
        'Scikit-learn',
        'FastAPI',
      ])
    );
  });

  it('extracts and normalizes social/coding URLs while ignoring reserved site paths', async () => {
    mockPdfParse.mockResolvedValue({
      text: `
        Links:
        github.com/features
        https://github.com/synthetic-dev
        linkedin.com/in/synthetic-student/
        https://www.codechef.com/users/synth_cc
        leetcode.com/problems
        leetcode.com/u/synth_lc
        hackerrank.com/profile/synth_hr
        codeforces.com/profile/synth_cf
      `,
    });

    const result = await parseResumeBuffer(Buffer.from('%PDF-1.4 mock'), SKILL_CATALOG);

    expect(result.detectedLinks).toEqual({
      githubUrl: 'https://github.com/synthetic-dev',
      linkedinUrl: 'https://www.linkedin.com/in/synthetic-student',
      codechefUrl: 'https://www.codechef.com/users/synth_cc',
      leetcodeUrl: 'https://leetcode.com/u/synth_lc',
      hackerrankUrl: 'https://www.hackerrank.com/profile/synth_hr',
      codeforcesUrl: 'https://codeforces.com/profile/synth_cf',
    });
  });

  it('extracts summary draftBio, strips PII (email/phone/rollNo/URLs), and caps at 300 chars', async () => {
    mockPdfParse.mockResolvedValue({
      text: `
        Synthetic Student
        SUMMARY
        Third-year IT student (24XX1A1201) building scalable TypeScript APIs and PostgreSQL backends. Reach me at demo.student@sasi.ac.in or +91 98765 43210 or https://github.com/synth. Passionate about distributed systems, developer tooling, open-source infrastructure, and clean software architecture across modern web stacks.
        EDUCATION
        B.Tech Information Technology
      `,
    });

    const result = await parseResumeBuffer(Buffer.from('%PDF-1.4 mock'), SKILL_CATALOG);

    expect(result.draftBio).toBeTruthy();
    expect(result.draftBio!.length).toBeLessThanOrEqual(300);
    expect(result.draftBio).not.toContain('demo.student@sasi.ac.in');
    expect(result.draftBio).not.toContain('98765');
    expect(result.draftBio).not.toContain('24XX1A1201');
    expect(result.draftBio).not.toContain('https://github.com/synth');
  });

  it('returns SCANNED_OR_EMPTY gracefully for short/scanned text or parse errors', async () => {
    mockPdfParse.mockResolvedValueOnce({ text: '   short   ' });
    const shortRes = await parseResumeBuffer(Buffer.from('%PDF-1.4 mock'), SKILL_CATALOG);
    expect(shortRes).toEqual({
      status: 'SCANNED_OR_EMPTY',
      matchedSkills: [],
      detectedLinks: {},
      draftBio: null,
    });

    mockPdfParse.mockRejectedValueOnce(new Error('Corrupt XRef stream'));
    const errRes = await parseResumeBuffer(Buffer.from('%PDF-1.4 corrupt'), SKILL_CATALOG);
    expect(errRes.status).toBe('SCANNED_OR_EMPTY');
    expect(errRes.matchedSkills).toEqual([]);
  });

  it('times out non-fatally after 5000ms and returns SCANNED_OR_EMPTY', async () => {
    vi.useFakeTimers();
    mockPdfParse.mockImplementationOnce(() => new Promise(() => undefined));

    const promise = parseResumeBuffer(Buffer.from('%PDF-1.4 hung'), SKILL_CATALOG);
    await vi.advanceTimersByTimeAsync(5005);
    const result = await promise;

    expect(result).toEqual({
      status: 'SCANNED_OR_EMPTY',
      matchedSkills: [],
      detectedLinks: {},
      draftBio: null,
    });
  });
});
