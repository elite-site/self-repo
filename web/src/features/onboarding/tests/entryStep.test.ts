import { describe, expect, it } from 'vitest';
import type { OnboardingData } from '../types';
import { resolveEntryStep } from '../utils/entryStep';

function makeData(overrides: Partial<OnboardingData> = {}): OnboardingData {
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
    assets: { hasResume: false, videoStatus: null },
    skillCatalog: [],
    recommendedCourses: [],
    ...overrides,
  };
}

const fullyCollected = makeData({
  onboarding: {
    status: 'PENDING',
    currentStep: 0,
    focusIntent: 'PLACEMENT',
    completedAt: null,
    dismissedAt: null,
  },
  student: {
    firstName: 'Aarav',
    name: 'Aarav Demo',
    rollNo: '24XX1A1201',
    year: 3,
    branch: 'IT',
    photoUrl: '/api/public/media/photo/student_1',
  },
  profile: {
    biography: 'Full-stack builder.',
    isPublic: true,
    links: {
      githubUrl: 'https://github.com/aarav',
      linkedinUrl: '',
      codechefUrl: '',
      leetcodeUrl: '',
      portfolioUrl: '',
    },
    manualSkillIds: ['sk_react'],
    derivedGithubSkills: [],
  },
  integrations: {
    githubConnected: true,
    githubSyncStatus: 'SYNCED',
    githubRepoCount: 6,
    codechefConnected: false,
    repos: [],
  },
  assets: { hasResume: true, videoStatus: 'READY' },
});

describe('resolveEntryStep', () => {
  it('opens Act 0 for a student with nothing collected', () => {
    expect(resolveEntryStep(makeData())).toBe(0);
  });

  it('does not ask for the focus intent twice', () => {
    const data = makeData({
      onboarding: {
        status: 'PENDING',
        currentStep: 0,
        focusIntent: 'HACKATHONS',
        completedAt: null,
        dismissedAt: null,
      },
    });

    expect(resolveEntryStep(data)).toBe(1);
  });

  it('skips every act whose data is already on the profile', () => {
    expect(resolveEntryStep(fullyCollected)).toBe(5);
  });

  it('still asks for the intent when only a resume is on file', () => {
    const data = makeData({ assets: { hasResume: true, videoStatus: null } });

    expect(resolveEntryStep(data)).toBe(0);
  });

  it('never pulls a student back behind the act they saved', () => {
    const data = makeData({
      onboarding: {
        status: 'PENDING',
        currentStep: 2,
        focusIntent: null,
        completedAt: null,
        dismissedAt: null,
      },
    });

    expect(resolveEntryStep(data)).toBe(2);
  });
});
