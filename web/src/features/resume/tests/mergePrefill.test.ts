import { describe, expect, it } from 'vitest';
import { EMPTY_FORM_DATA } from '../hooks/useResumeBuilder';
import type { ResumePrefillDTO } from '../types';
import {
  countNewPrefillItems,
  hydrateDraftsToFormData,
  mergePrefillOnLoad,
  syncFromPrefill,
} from '../utils/mergePrefill';
import { shortenToOneLine } from '../utils/shortenDescription';

function makePrefill(overrides?: Partial<ResumePrefillDTO>): ResumePrefillDTO {
  return {
    personal: {
      fullName: 'Aarav Tester',
      rollNumber: '23K61A1201',
      collegeEmail: 'aarav@sasi.ac.in',
      linkedin: 'https://www.linkedin.com/in/aarav',
      github: 'https://github.com/aarav-gh',
      portfolioUrl: 'https://aarav.dev',
      leetcode: 'https://leetcode.com/u/aarav',
      codechef: 'https://www.codechef.com/users/aarav_cc',
      hackerrank: '',
      codeforces: '',
    },
    summary: {
      careerObjective: 'Backend engineer building reliable APIs.',
    },
    education: {
      degree: 'B.Tech',
      specialization: 'Information Technology',
      college: 'Sasi Institute of Technology & Engineering',
      startYear: '2023',
      endYear: '2027',
      currentSemester: '5',
    },
    skills: {
      languages: ['TypeScript', 'Python'],
      web: ['React'],
      databases: ['PostgreSQL'],
      tools: ['Git'],
      ai: [],
      other: [],
    },
    projects: [
      {
        title: 'Campus Portal',
        techStack: ['TypeScript', 'React'],
        bullets: ['Built student showcase platform.'],
        link: 'https://github.com/aarav-gh/campus-portal',
        startDate: '2025-11',
        endDate: 'Present',
      },
    ],
    achievements: [
      {
        sourceKey: 'achievement:ach_1',
        title: 'Smart India Hackathon Winner',
        type: 'competition',
        organization: 'Ministry of Education',
        date: '2026-02',
        detail: 'Built real-time emergency dispatch API.\nHandled 500 concurrent requests across nodes.',
      },
      {
        sourceKey: 'certificate:cert_1',
        title: 'AWS Cloud Practitioner',
        type: 'certification',
        organization: 'Amazon Web Services',
        date: '2026-01',
        detail: 'Verified certificate issued by Amazon Web Services',
      },
    ],
    sourcesMeta: {
      achievementsCount: 1,
      certificatesCount: 1,
      projectsCount: 1,
      skillsCount: 5,
      linksCount: 5,
    },
    ...overrides,
  };
}

describe('Resume Builder prefill merge & one-line shortener', () => {
  it('auto-grabs user info, links, skills, projects, achievements & certificates when no drafts exist', () => {
    const prefill = makePrefill();
    const { formData, autoGrabbedCount } = mergePrefillOnLoad(
      EMPTY_FORM_DATA,
      new Set<number>(),
      prefill,
    );

    expect(autoGrabbedCount).toBeGreaterThan(0);
    expect(formData.personal.fullName).toBe('Aarav Tester');
    expect(formData.personal.github).toBe('https://github.com/aarav-gh');
    expect(formData.personal.leetcode).toBe('https://leetcode.com/u/aarav');
    expect(formData.personal.codechef).toBe('https://www.codechef.com/users/aarav_cc');
    expect(formData.summary.careerObjective).toBe('Backend engineer building reliable APIs.');
    expect(formData.education.college).toBe('Sasi Institute of Technology & Engineering');
    expect(formData.skills.languages).toEqual(['TypeScript', 'Python']);
    expect(formData.projects).toHaveLength(1);
    expect(formData.achievements).toHaveLength(2);
    expect(formData.achievements[0].detail).not.toContain('\n');
    expect(formData.achievements[1].type).toBe('certification');
  });

  it('never overwrites existing draft edits on load', () => {
    const prefill = makePrefill();
    const { formData: hydrated, savedSteps } = hydrateDraftsToFormData(
      [
        {
          step: 1,
          data: {
            fullName: 'Custom Name',
            rollNumber: '23K61A1201',
            collegeEmail: 'aarav@sasi.ac.in',
            phone: '9999999999',
            city: 'Hyderabad',
            linkedin: '',
            github: 'https://github.com/custom',
            portfolioUrl: '',
          },
        },
        {
          step: 7,
          data: [],
        },
      ],
      EMPTY_FORM_DATA,
    );

    const { formData } = mergePrefillOnLoad(hydrated, savedSteps, prefill);

    // Custom fullName & github preserved; empty linkedin & portfolioUrl auto-filled
    expect(formData.personal.fullName).toBe('Custom Name');
    expect(formData.personal.github).toBe('https://github.com/custom');
    expect(formData.personal.linkedin).toBe('https://www.linkedin.com/in/aarav');
    expect(formData.personal.portfolioUrl).toBe('https://aarav.dev');
    // Step 7 was explicitly saved as empty, so auto-load respects user choice until explicit sync
    expect(formData.achievements).toEqual([]);
  });

  it('deduplicates and appends only newly added portfolio items during explicit sync', () => {
    const prefill = makePrefill();
    const initial = mergePrefillOnLoad(EMPTY_FORM_DATA, new Set<number>(), prefill).formData;

    const updatedPrefill = makePrefill({
      personal: {
        ...prefill.personal,
        codeforces: 'https://codeforces.com/profile/aarav',
      },
      achievements: [
        ...prefill.achievements,
        {
          sourceKey: 'certificate:cert_2',
          title: 'Google Data Analytics',
          type: 'certification',
          organization: 'Coursera',
          date: '2026-03',
          detail: 'Verified certificate issued by Coursera',
        },
      ],
    });

    const summary = countNewPrefillItems(initial, updatedPrefill);
    expect(summary.links).toBe(1);
    expect(summary.achievements).toBe(1);
    expect(summary.total).toBe(2);

    const { next, added } = syncFromPrefill(initial, updatedPrefill);
    expect(added.links).toBe(1);
    expect(added.achievements).toBe(1);
    expect(next.personal.codeforces).toBe('https://codeforces.com/profile/aarav');
    expect(next.achievements).toHaveLength(3);
  });

  it('shortens multi-line descriptions into one clean line', () => {
    const result = shortenToOneLine(
      '### Title\n- Built **fast** [service](https://x.dev)\nwith extra narrative text.',
      70,
    );
    expect(result).not.toContain('\n');
    expect(result).not.toContain('**');
    expect(result.length).toBeLessThanOrEqual(70);
  });
});
