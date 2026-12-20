import { describe, it, expect } from 'vitest';
import {
  escapeLaTeX,
  renderResumeLatex,
  doneEmailBody,
} from '../src/jobs/resumeWorker';
import {
  validateResumePayload,
  validateDraftStep,
  MAX_PROJECTS,
  type ResumePayload,
} from '../src/modules/resume/schemas';

const basePayload: ResumePayload = {
  personal: {
    fullName: 'Ada Lovelace',
    rollNumber: '23K61A1201',
    collegeEmail: 'ada@sasi.ac.in',
    phone: '+91 90000 00001',
    city: 'Hyderabad',
    linkedin: 'https://linkedin.com/in/ada',
    github: 'https://github.com/ada',
    portfolioUrl: 'https://ada.dev',
  },
  summary: { careerObjective: 'Backend engineer seeking SDE internship.' },
  education: {
    degree: 'B.Tech',
    specialization: 'Information Technology',
    college: 'Sasi Institute of Technology & Engineering',
    startYear: '2023',
    endYear: '2027',
    cgpas: [
      { value: '8.5', max: '10' },
      { value: '9.1', max: '10' },
    ],
    currentSemester: '5',
  },
  skills: {
    languages: ['TypeScript', 'Python', 'C++'],
    web: ['React', 'Node.js'],
    databases: ['PostgreSQL'],
    tools: ['Git'],
    ai: [],
    other: [],
  },
  projects: [
    {
      title: 'Included Project',
      techStack: ['React', 'Node.js'],
      bullets: ['Built API handling 500 req/s with {zero} downtime.'],
      link: 'https://github.com/ada/included',
      startDate: '2025-01',
      endDate: 'Present',
      included: true,
    },
    {
      title: 'Hidden Project',
      techStack: ['Rust'],
      bullets: ['Should not appear in PDF when excluded.'],
      link: 'https://github.com/ada/hidden',
      startDate: '2024-06',
      endDate: '2024-12',
      included: false,
    },
  ],
  experience: [
    {
      role: 'SDE Intern',
      company: 'Acme Corp',
      dates: 'May 2025 - Jul 2025',
      bullets: ['Reduced query latency by 40%.'],
      included: true,
    },
    {
      role: 'Hidden Intern',
      company: 'Old Co',
      dates: '2024',
      bullets: ['Hidden role should not render.'],
      included: false,
    },
  ],
  achievements: [
    {
      title: 'AWS Cloud Practitioner',
      type: 'certification',
      organization: 'AWS',
      date: '2025-03',
      detail: 'Verified certification.',
      included: true,
    },
    {
      title: 'Hidden Cert',
      type: 'certification',
      organization: 'Old Org',
      date: '2024-01',
      detail: 'Excluded.',
      included: false,
    },
  ],
  template: 'ats-1',
  sectionOrder: 'fresher',
};

describe('Resume LaTeX rendering & bug fixes', () => {
  it('escapes curly braces and all special LaTeX characters', () => {
    const escaped = escapeLaTeX('a\\b{c}d&e%f$g#h_i~j^k');
    expect(escaped).toContain('\\textbackslash{}');
    expect(escaped).toContain('\\{');
    expect(escaped).toContain('\\}');
    expect(escaped).toContain('\\&');
    expect(escaped).toContain('\\%');
    expect(escaped).toContain('\\$');
    expect(escaped).toContain('\\#');
    expect(escaped).toContain('\\_');
  });

  it('classic template (ats-1) fixes CGPA, renders experience & links, and omits hidden items', () => {
    const tex = renderResumeLatex(basePayload);
    expect(tex).toContain('\\pdfgentounicode=1');
    expect(tex).toContain('Sem 1: 8.5/10');
    expect(tex).toContain('Sem 2: 9.1/10');
    expect(tex).not.toContain('Sem 8.5: 8.5');
    expect(tex).toContain('\\section{Experience}');
    expect(tex).toContain('SDE Intern');
    expect(tex).not.toContain('Hidden Intern');
    expect(tex).toContain('Included Project');
    expect(tex).not.toContain('Hidden Project');
    expect(tex).toContain('\\href{https://github.com/ada/included}{Link}');
    expect(tex).toContain('\\{zero\\}');
    expect(tex).toContain('AWS Cloud Practitioner');
    expect(tex).not.toContain('Hidden Cert');
    expect(tex).toContain('\\\\');
  });

  it('apex template (apex-1) renders compact ATS layout and respects sectionOrder', () => {
    const tex = renderResumeLatex({
      ...basePayload,
      template: 'apex-1',
      sectionOrder: 'experienced',
    });
    expect(tex).toContain('\\usepackage[margin=0.5in]{geometry}');
    expect(tex).toContain('\\pdfgentounicode=1');
    expect(tex).toContain('\\resumeSubheading');
    expect(tex).toContain('\\resumeProjectHeading');
    expect(tex).not.toContain('tikz');
    expect(tex).not.toContain('fontawesome');

    const expIdx = tex.indexOf('\\section{Experience}');
    const eduIdx = tex.indexOf('\\section{Education}');
    expect(expIdx).toBeGreaterThan(-1);
    expect(eduIdx).toBeGreaterThan(-1);
    expect(expIdx).toBeLessThan(eduIdx);
  });

  it('handles 10 projects cleanly and enforces MAX_PROJECTS cap', () => {
    const tenProjects = Array.from({ length: 10 }, (_, i) => ({
      title: `Project ${i + 1}`,
      techStack: ['TypeScript'],
      bullets: [`Delivered feature ${i + 1} with 99% uptime.`],
      link: `https://github.com/ada/proj-${i + 1}`,
      startDate: '2025-01',
      endDate: '2025-05',
      included: i < 3,
    }));

    const valid = validateResumePayload({ ...basePayload, projects: tenProjects });
    expect(valid.ok).toBe(true);
    if (valid.ok && valid.data) {
      const tex = renderResumeLatex(valid.data);
      expect(tex).toContain('Project 1');
      expect(tex).toContain('Project 3');
      expect(tex).not.toContain('Project 4');
    }

    const tooMany = Array.from({ length: MAX_PROJECTS + 1 }, (_, i) => ({
      title: `Project ${i + 1}`,
      techStack: [],
      bullets: ['Bullet'],
      link: '',
      startDate: '2025-01',
      endDate: '2025-05',
    }));
    const invalid = validateResumePayload({ ...basePayload, projects: tooMany });
    expect(invalid.ok).toBe(false);
  });

  it('allows generating a resume with only experience when projects are hidden/empty', () => {
    const res = validateResumePayload({
      ...basePayload,
      projects: [],
      achievements: [],
    });
    expect(res.ok).toBe(true);
  });

  it('rejects payload when ALL body items are hidden', () => {
    const res = validateResumePayload({
      ...basePayload,
      projects: basePayload.projects.map((p) => ({ ...p, included: false })),
      experience: basePayload.experience.map((e) => ({ ...e, included: false })),
      achievements: basePayload.achievements.map((a) => ({ ...a, included: false })),
    });
    expect(res.ok).toBe(false);
  });

  it('validates step 8 template and sectionOrder', () => {
    expect(validateDraftStep(8, { template: 'apex-1', sectionOrder: 'experienced' }).ok).toBe(true);
    expect(validateDraftStep(8, { template: 'invalid-template' }).ok).toBe(false);
  });

  it('renders bold headings without broken bold small-caps fallback in both templates', () => {
    const classic = renderResumeLatex(basePayload);
    expect(classic).toContain('\\large\\bfseries\\raggedright');
    expect(classic).toContain('\\MakeUppercase');
    expect(classic).not.toContain('\\bfseries\\scshape');
    expect(classic).toContain('\\LARGE\\bfseries Ada Lovelace');

    const apex = renderResumeLatex({ ...basePayload, template: 'apex-1' });
    expect(apex).toContain('\\raggedright\\large\\bfseries');
    expect(apex).toContain('\\MakeUppercase');
    expect(apex).not.toContain('\\scshape\\raggedright\\large\\bfseries');
    expect(apex).toContain('\\Huge\\bfseries Ada Lovelace');
  });

  it('renders all 7 jankapunkt/latexcv templates with bold headings, pdfgentounicode, and selective filtering', () => {
    const variants = [
      'lcv-classic',
      'lcv-modern',
      'lcv-minimal',
      'lcv-rows',
      'lcv-two-col',
      'lcv-sidebar',
      'lcv-sidebar-left',
    ] as const;

    for (const template of variants) {
      const valid = validateResumePayload({ ...basePayload, template });
      expect(valid.ok).toBe(true);
      const tex = renderResumeLatex({ ...basePayload, template });
      expect(tex).toContain('\\pdfgentounicode=1');
      expect(tex).toContain('\\MakeUppercase');
      expect(tex).toContain('\\bfseries');
      expect(tex).toContain('Ada Lovelace');
      expect(tex).toContain('Included Project');
      expect(tex).not.toContain('Hidden Project');
      expect(tex).not.toContain('Hidden Intern');
      expect(tex).not.toContain('tikz');
      expect(tex).not.toContain('fontawesome');
    }
  });

  it('renders profile photo safely only on photo-supported templates when opted in', () => {
    const withPhoto = {
      ...basePayload,
      personal: { ...basePayload.personal, includePhoto: true },
    };

    const sidebarTex = renderResumeLatex(
      { ...withPhoto, template: 'lcv-sidebar' },
      { localPhotoFilename: 'profile-photo.jpg' },
    );
    expect(sidebarTex).toContain('\\usepackage{graphicx}');
    expect(sidebarTex).toContain('profile-photo.jpg');

    const apexTex = renderResumeLatex(
      { ...withPhoto, template: 'apex-1' },
      { localPhotoFilename: 'profile-photo.jpg' },
    );
    expect(apexTex).not.toContain('graphicx');
    expect(apexTex).not.toContain('profile-photo.jpg');

    // Rejects path traversal filenames
    const badFileTex = renderResumeLatex(
      { ...withPhoto, template: 'lcv-modern' },
      { localPhotoFilename: '../secret.jpg' },
    );
    expect(badFileTex).not.toContain('graphicx');
    expect(badFileTex).not.toContain('secret.jpg');
  });

  it('doneEmailBody keeps greeting, filename, size, and attachment message', () => {
    const email = doneEmailBody('Ada', 'resume-1.pdf', 0.42, '/download');
    expect(email.html).toContain('Hi Ada');
    expect(email.html).toContain('resume-1.pdf');
    expect(email.html).toContain('0.42 MB');
    expect(email.html).toContain('attached to this email');
    expect(email.html).toContain('ELITE Committee');

    const bigEmail = doneEmailBody('Ada', 'resume-big.pdf', 6.5, '/download');
    expect(bigEmail.html).toContain('larger than 5 MB');
    expect(bigEmail.html).toContain('/download');
  });
});
