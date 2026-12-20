import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/server';
import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma';
import { shortenToOneLine, buildResumePrefill } from '../src/modules/resume/prefill';
import { renderResumeLatex } from '../src/jobs/resumeWorker';

vi.mock('../src/infrastructure/prisma', () => ({
  prisma: {
    student: { findUnique: vi.fn() },
    achievement: { findMany: vi.fn() },
    certificate: { findMany: vi.fn() },
    project: { findMany: vi.fn() },
    githubRepo: { findMany: vi.fn() },
    githubStudentSkill: { findMany: vi.fn() },
    portalSettings: { findUnique: vi.fn() },
  },
}));

const studentPayload = {
  studentId: 'stud_prefill_1',
  rollNo: '23K61A1201',
  name: 'Aarav Tester',
  email: 'aarav@sasi.ac.in',
};
const token = jwt.sign(studentPayload, env.STUDENT_JWT_SECRET);

describe('Resume Prefill & Auto-Grab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires student authentication', async () => {
    const res = await request(app).get('/api/student/resume/prefill');
    expect(res.status).toBe(401);
  });

  it('grabs user info, all links, achievements, certificates, skills, and projects', async () => {
    (prisma.student.findUnique as unknown as ReturnType<typeof vi.fn>).mockImplementation((args: any) => {
      // Auth middleware calls findUnique without profile include; repository calls with select.profile
      if (!args?.select?.profile) {
        return Promise.resolve(studentPayload);
      }
      return Promise.resolve({
        id: 'stud_prefill_1',
        rollNo: '23K61A1201',
        email: 'aarav@sasi.ac.in',
        name: 'Aarav Tester',
        year: 3,
        semester: 5,
        branch: 'IT',
        profile: {
          biography: 'Backend developer focused on distributed APIs.',
          githubUrl: '',
          linkedinUrl: 'linkedin.com/in/aarav',
          leetcodeUrl: 'https://leetcode.com/u/aarav',
          codechefUrl: '',
          hackerrankUrl: 'https://www.hackerrank.com/profile/aarav',
          codeforcesUrl: 'https://codeforces.com/profile/aarav',
          portfolioUrl: 'aarav.dev',
          skills: [
            { skill: { name: 'TypeScript', category: 'Languages' } },
            { skill: { name: 'React', category: 'Frontend' } },
          ],
        },
        githubAccount: { login: 'aarav-gh' },
        codechefAccount: { handle: 'aarav_cc', verified: true, currentRating: 1450, stars: 2 },
      });
    });

    (prisma.achievement.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([
      {
        id: 'ach_1',
        title: '1st Place — Smart India Hackathon',
        description:
          '## Hackathon Win\n- Built a real-time **emergency dispatch** API.\nIt handled 500 concurrent requests across regional hubs without dropping messages.',
        organization: 'Ministry of Education',
        achievedAt: new Date('2026-02-15T00:00:00Z'),
        createdAt: new Date('2026-02-16T00:00:00Z'),
        proofUrl: 'https://example.com/proof',
        status: 'APPROVED',
        category: { name: 'Hackathon' },
      },
    ]);

    (prisma.certificate.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([
      {
        id: 'cert_1',
        title: 'AWS Certified Cloud Practitioner',
        issuer: 'Amazon Web Services',
        issuedAt: new Date('2026-01-10T00:00:00Z'),
        createdAt: new Date('2026-01-11T00:00:00Z'),
        status: 'APPROVED',
      },
    ]);

    (prisma.project.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([
      {
        id: 'proj_1',
        title: 'Campus Portal',
        description: 'Built REST APIs with Express and Postgres.\nAdded role-based auth.',
        technologies: ['TypeScript', 'Postgres'],
        githubUrl: 'github.com/aarav-gh/campus-portal',
        createdAt: new Date('2025-11-01T00:00:00Z'),
      },
    ]);

    (prisma.githubRepo.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([
      {
        id: 'repo_1',
        name: 'fast-cache',
        description: 'Lightweight in-memory TTL cache for Node.js',
        readmeExcerpt: null,
        htmlUrl: 'https://github.com/aarav-gh/fast-cache',
        primaryLanguage: 'TypeScript',
        topics: ['cache', 'nodejs'],
        githubCreatedAt: new Date('2025-08-01T00:00:00Z'),
        pushedAt: new Date('2026-03-01T00:00:00Z'),
      },
    ]);

    (prisma.githubStudentSkill.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([
      { skill: { name: 'PostgreSQL', category: 'Databases' } },
      { skill: { name: 'TypeScript', category: 'Languages' } }, // duplicate of profile skill
    ]);

    (prisma.portalSettings.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      value: 'Sasi Institute of Technology & Engineering',
    });

    const res = await request(app)
      .get('/api/student/resume/prefill')
      .set('Cookie', `pc_student_session=${token}`);

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);

    const { prefill } = res.body;
    expect(prefill.personal).toEqual({
      fullName: 'Aarav Tester',
      rollNumber: '23K61A1201',
      collegeEmail: 'aarav@sasi.ac.in',
      linkedin: 'https://linkedin.com/in/aarav',
      github: 'https://github.com/aarav-gh',
      portfolioUrl: 'https://aarav.dev',
      leetcode: 'https://leetcode.com/u/aarav',
      codechef: 'https://www.codechef.com/users/aarav_cc',
      hackerrank: 'https://www.hackerrank.com/profile/aarav',
      codeforces: 'https://codeforces.com/profile/aarav',
      includePhoto: false,
      photoUrl: '',
    });

    expect(prefill.education).toEqual({
      degree: 'B.Tech',
      specialization: 'Information Technology',
      college: 'Sasi Institute of Technology & Engineering',
      startYear: '2023',
      endYear: '2027',
      currentSemester: '5',
    });

    expect(prefill.skills.languages).toEqual(['TypeScript']);
    expect(prefill.skills.web).toEqual(['React']);
    expect(prefill.skills.databases).toEqual(['PostgreSQL']);

    expect(prefill.projects).toHaveLength(2);
    expect(prefill.projects[0].link).toBe('https://github.com/aarav-gh/campus-portal');

    expect(prefill.achievements).toHaveLength(2);
    expect(prefill.achievements[0]).toMatchObject({
      sourceKey: 'achievement:ach_1',
      type: 'competition',
      organization: 'Ministry of Education',
      date: '2026-02',
    });
    expect(prefill.achievements[0].detail).not.toContain('\n');
    expect(prefill.achievements[0].detail.length).toBeLessThanOrEqual(140);

    expect(prefill.achievements[1]).toMatchObject({
      sourceKey: 'certificate:cert_1',
      title: 'AWS Certified Cloud Practitioner',
      type: 'certification',
      organization: 'Amazon Web Services',
      date: '2026-01',
    });
  });

  it('shortens multi-line markdown descriptions to a single concise line', () => {
    const raw = `
      # Overview
      - Built an **automated** [resume tool](https://example.com) that handles 10k users.
      It also includes additional notes that exceed the single-line limit when combined together into one long paragraph of text.
    `;
    const shortened = shortenToOneLine(raw, 90);
    expect(shortened).not.toContain('\n');
    expect(shortened).not.toContain('**');
    expect(shortened).not.toContain('https://example.com');
    expect(shortened.length).toBeLessThanOrEqual(90);
    expect(shortened).toContain('resume tool');
  });

  it('renders certification achievements and extra coding links in LaTeX', () => {
    const tex = renderResumeLatex({
      personal: {
        fullName: 'Aarav Tester',
        rollNumber: '23K61A1201',
        collegeEmail: 'aarav@sasi.ac.in',
        phone: '9999999999',
        city: 'Hyderabad',
        linkedin: 'https://linkedin.com/in/aarav',
        github: 'https://github.com/aarav-gh',
        portfolioUrl: 'https://aarav.dev',
        leetcode: 'https://leetcode.com/u/aarav',
        codechef: 'https://www.codechef.com/users/aarav_cc',
      },
      summary: { careerObjective: 'Backend engineering.' },
      education: {
        degree: 'B.Tech',
        specialization: 'Information Technology',
        college: 'Sasi Institute of Technology & Engineering',
        startYear: '2023',
        endYear: '2027',
        cgpas: [{ value: '8.5', max: '10' }],
        currentSemester: '5',
      },
      skills: {
        languages: ['TypeScript'],
        web: ['React'],
        databases: ['PostgreSQL'],
        tools: [],
        ai: [],
        other: [],
      },
      projects: [
        {
          title: 'Campus Portal',
          techStack: ['TypeScript'],
          bullets: ['Built REST API.'],
          link: 'https://github.com/aarav-gh/campus-portal',
          startDate: '2025-11',
          endDate: 'Present',
        },
      ],
      experience: [],
      achievements: [
        {
          title: 'AWS Certified Cloud Practitioner',
          type: 'certification',
          organization: 'Amazon Web Services',
          date: '2026-01',
          detail: 'Verified certificate issued by Amazon Web Services',
        },
      ],
      template: 'ats-1',
    });

    expect(tex).toContain('\\section{Certifications}');
    expect(tex).toContain('AWS Certified Cloud Practitioner');
    expect(tex).toContain('https://leetcode.com/u/aarav');
    expect(tex).toContain('\\href{https://www.codechef.com/users/aarav_cc}{CodeChef}');
  });

  it('handles empty profile gracefully in buildResumePrefill', () => {
    const prefill = buildResumePrefill({
      student: {
        id: 's1',
        rollNo: '24K61A1202',
        email: null,
        name: 'Minimal Student',
        year: 2,
        semester: null,
        branch: 'IT',
        profile: null,
        githubAccount: null,
        codechefAccount: null,
      },
      achievements: [],
      certificates: [],
      projects: [],
      githubRepos: [],
      githubSkills: [],
      institutionName: null,
    });

    expect(prefill.personal.fullName).toBe('Minimal Student');
    expect(prefill.personal.github).toBe('');
    expect(prefill.achievements).toEqual([]);
    expect(prefill.sourcesMeta.linksCount).toBe(0);
  });
});
