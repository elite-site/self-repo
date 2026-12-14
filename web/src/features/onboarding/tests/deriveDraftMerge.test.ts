import { describe, expect, it } from 'vitest';
import type { OnboardingData, ResumeExtractionResult } from '../types';
import { deriveDraftMerge, MAX_MANUAL_SKILLS } from '../utils/deriveDraftMerge';

function makeServerData(overrides?: Partial<OnboardingData>): OnboardingData {
  return {
    onboarding: {
      status: 'PENDING',
      currentStep: 0,
      focusIntent: null,
      completedAt: null,
      dismissedAt: null,
    },
    student: {
      firstName: 'Aarav',
      name: 'Aarav Demo',
      rollNo: '24XX1A1201',
      year: 3,
      branch: 'IT',
      photoUrl: null,
    },
    profile: {
      biography: '',
      isPublic: true,
      links: {
        githubUrl: '',
        linkedinUrl: '',
        codechefUrl: '',
        leetcodeUrl: '',
        portfolioUrl: '',
      },
      manualSkillIds: [],
      derivedGithubSkills: [],
    },
    integrations: {
      githubConnected: false,
      githubSyncStatus: 'IDLE',
      githubRepoCount: 0,
      codechefConnected: false,
      repos: [],
    },
    assets: {
      hasResume: false,
      videoStatus: null,
    },
    skillCatalog: [
      {
        domain: 'Web & Mobile',
        skills: [
          { id: 'sk_react', name: 'React', category: 'Frameworks' },
          { id: 'sk_ts', name: 'TypeScript', category: 'Languages' },
          { id: 'sk_node', name: 'Node.js', category: 'Backend' },
        ],
      },
    ],
    recommendedCourses: [],
    ...overrides,
  };
}

function makeResumeExtraction(
  overrides?: Partial<ResumeExtractionResult['extraction']>,
): ResumeExtractionResult {
  return {
    resume: {
      id: 'res_01',
      hasFile: true,
      viewUrl: '/api/public/media/resume/res_01',
    },
    extraction: {
      status: 'EXTRACTED',
      matchedSkills: [
        { id: 'sk_py', name: 'Python', category: 'Languages', source: 'RESUME' },
        { id: 'sk_ts', name: 'TypeScript', category: 'Languages', source: 'RESUME' },
      ],
      detectedLinks: {
        linkedinUrl: 'linkedin.com/in/aarav-demo',
        githubUrl: 'https://github.com/aarav-demo',
        codechefUrl: 'https://www.codechef.com/users/aarav_cc',
      },
      draftBio: 'Third-year IT student building full-stack TypeScript web apps.',
      ...overrides,
    },
  };
}

describe('deriveDraftMerge', () => {
  it('never overwrites non-empty existing biography unless replaceBioWithResume is checked', () => {
    const serverData = makeServerData({
      profile: {
        ...makeServerData().profile,
        biography: 'Existing handcrafted student bio.',
      },
    });
    const resume = makeResumeExtraction();

    const lockedResult = deriveDraftMerge(serverData, {}, resume);
    expect(lockedResult.bioLocked).toBe(true);
    expect(lockedResult.biography).toBe('Existing handcrafted student bio.');
    expect(lockedResult.resumeDraftBio).toBe(
      'Third-year IT student building full-stack TypeScript web apps.',
    );

    const replacedResult = deriveDraftMerge(
      serverData,
      { replaceBioWithResume: true },
      resume,
    );
    expect(replacedResult.bioLocked).toBe(true);
    expect(replacedResult.biography).toBe(
      'Third-year IT student building full-stack TypeScript web apps.',
    );
  });

  it('pre-fills empty biography with resume draftBio and respects user edits', () => {
    const serverData = makeServerData();
    const resume = makeResumeExtraction();

    const prefilled = deriveDraftMerge(serverData, {}, resume);
    expect(prefilled.bioLocked).toBe(false);
    expect(prefilled.biography).toBe(
      'Third-year IT student building full-stack TypeScript web apps.',
    );

    const edited = deriveDraftMerge(
      serverData,
      { bioTouched: true, biography: 'Custom edited bio' },
      resume,
    );
    expect(edited.biography).toBe('Custom edited bio');
  });

  it('applies detected social URLs only to currently blank link fields and normalizes them', () => {
    const serverData = makeServerData({
      profile: {
        ...makeServerData().profile,
        links: {
          githubUrl: 'https://github.com/existing-handle',
          linkedinUrl: '',
          codechefUrl: '',
          leetcodeUrl: '',
          portfolioUrl: '',
        },
      },
    });
    const resume = makeResumeExtraction({
      detectedLinks: {
        githubUrl: 'https://github.com/different-handle',
        linkedinUrl: 'linkedin.com/in/aarav-demo',
        codechefUrl: 'aarav_cc',
      },
    });

    const merged = deriveDraftMerge(
      serverData,
      { links: { codechefUrl: 'https://www.codechef.com/users/local_cc' } },
      resume,
    );

    expect(merged.links.githubUrl).toBe('https://github.com/existing-handle');
    expect(merged.links.linkedinUrl).toBe('https://www.linkedin.com/in/aarav-demo');
    expect(merged.links.codechefUrl).toBe('https://www.codechef.com/users/local_cc');
  });

  it('deduplicates GitHub, manual, and resume skills and enforces the 50-skill cap', () => {
    const serverData = makeServerData({
      profile: {
        ...makeServerData().profile,
        manualSkillIds: ['sk_react', 'sk_ts'],
        derivedGithubSkills: [
          { skillId: 'sk_node', name: 'Node.js', category: 'Backend', repoCount: 4 },
          { skillId: 'sk_ts', name: 'TypeScript', category: 'Languages', repoCount: 3 },
        ],
      },
    });
    const resume = makeResumeExtraction();

    const merged = deriveDraftMerge(serverData, {}, resume);
    expect(merged.selectedSkillIds).toEqual(['sk_react', 'sk_ts', 'sk_py']);
    // GitHub-derived skills retain GITHUB source and are not duplicated in mergedSkills
    expect(merged.mergedSkills.map((s) => `${s.id}:${s.source}`)).toEqual([
      'sk_node:GITHUB',
      'sk_ts:GITHUB',
      'sk_react:MANUAL',
      'sk_py:RESUME',
    ]);

    const manySkillIds = Array.from({ length: 60 }, (_, idx) => `sk_extra_${idx}`);
    const capped = deriveDraftMerge(
      serverData,
      { selectedSkillIds: [...manySkillIds, 'sk_extra_0'] },
      resume,
    );
    expect(capped.selectedSkillIds).toHaveLength(MAX_MANUAL_SKILLS);
    expect(new Set(capped.selectedSkillIds).size).toBe(MAX_MANUAL_SKILLS);
  });

  it('computes readinessPct across all 6 pillars (photo, bio, skills, links/github, resume, video)', () => {
    const empty = deriveDraftMerge(makeServerData(), {});
    expect(empty.readinessPct).toBe(0);

    const half = deriveDraftMerge(
      makeServerData({
        student: { ...makeServerData().student, photoUrl: '/api/public/media/photo/p1' },
        profile: { ...makeServerData().profile, biography: 'Builder', manualSkillIds: ['sk_react'] },
      }),
      {},
    );
    expect(half.readinessPct).toBe(50);

    const full = deriveDraftMerge(
      makeServerData({
        student: { ...makeServerData().student, photoUrl: '/api/public/media/photo/p1' },
        profile: { ...makeServerData().profile, biography: 'Builder', manualSkillIds: ['sk_react'] },
        integrations: { ...makeServerData().integrations, githubConnected: true },
        assets: { hasResume: true, videoStatus: 'APPROVED' },
      }),
      {},
    );
    expect(full.readinessPct).toBe(100);
  });
});
