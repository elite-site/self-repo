import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AppError, NotFoundError } from '../src/utils/appError';

vi.mock('../src/modules/students/students.repository', () => ({
  findStudentById: vi.fn(),
  findStudentOnboardingDetails: vi.fn(),
  findAllActiveSkillsForOnboarding: vi.fn(),
  findAllSkillSourceMapsForOnboarding: vi.fn(),
  findRecommendedCoursesForOnboarding: vi.fn(),
  updateStudentOnboardingProgress: vi.fn(),
  applyOnboardingDraftTransaction: vi.fn(),
}));

vi.mock('../src/modules/public', () => ({
  clearPublicStudentCaches: vi.fn(),
}));

vi.mock('../src/modules/codechef', () => ({
  syncAccountFromProfile: vi.fn(),
}));

vi.mock('../src/modules/admin/services/activity.service', () => ({
  ActivityService: {
    logNonBlocking: vi.fn(),
  },
}));

vi.mock('../src/modules/students/services/resume.service', () => ({
  uploadStudentResume: vi.fn(),
}));

vi.mock('../src/modules/students/services/resumeParser.service', () => ({
  parseResumeBuffer: vi.fn(),
}));

import * as repo from '../src/modules/students/students.repository';
import { clearPublicStudentCaches } from '../src/modules/public';
import { syncAccountFromProfile } from '../src/modules/codechef';
import { ActivityService } from '../src/modules/admin/services/activity.service';
import { uploadStudentResume } from '../src/modules/students/services/resume.service';
import { parseResumeBuffer } from '../src/modules/students/services/resumeParser.service';
import {
  applyOnboardingDraft,
  completeOnboarding,
  dismissOnboarding,
  getOnboardingState,
  updateOnboardingProgress,
  uploadAndExtractResume,
} from '../src/modules/students/services/onboarding.service';
import {
  ONBOARDING_INVALID_SKILLS,
  RESUME_EXTRACTION_UNSUPPORTED,
} from '../src/modules/students/students.errors';

const STUDENT_ID = 'stud_synth_1';

function makeStudentDetails(overrides: Record<string, unknown> = {}) {
  return {
    id: STUDENT_ID,
    rollNo: '24XX1A1201',
    name: 'Aarav Synth',
    year: 3,
    branch: 'IT',
    onboardingStatus: 'PENDING',
    onboardingStep: 0,
    onboardingCompletedAt: null,
    onboardingDismissedAt: null,
    focusIntent: null,
    createdAt: new Date('2026-10-01T00:00:00Z'),
    profile: {
      id: 'prof_1',
      biography: 'Building web systems.',
      photoDriveId: 'secret_drive_photo_id',
      photoUrl: null,
      photoOffsetX: 10,
      photoOffsetY: 5,
      photoZoom: 1.2,
      githubUrl: 'https://github.com/synth-dev',
      linkedinUrl: '',
      codechefUrl: '',
      leetcodeUrl: '',
      hackerrankUrl: '',
      codeforcesUrl: '',
      portfolioUrl: '',
      isPublic: true,
      skills: [{ skill: { id: 'sk_react', name: 'React', category: 'Frontend' } }],
    },
    githubAccount: { id: 'gh_1', login: 'synth-dev', syncStatus: 'IDLE' },
    githubRepos: [
      {
        id: 'repo_1',
        name: 'portal',
        fullName: 'synth-dev/portal',
        description: 'Synthetic repo',
        primaryLanguage: 'TypeScript',
        stars: 12,
        isShowcased: true,
        htmlUrl: 'https://github.com/synth-dev/portal',
      },
    ],
    githubSkills: [
      {
        skillId: 'sk_ts',
        repoCount: 4,
        skill: { id: 'sk_ts', name: 'TypeScript', category: 'Languages' },
      },
    ],
    codechefAccount: null,
    resumes: [{ id: 'res_1', status: 'PENDING', driveFileId: 'secret_drive_resume_id' }],
    introVideos: [],
    ...overrides,
  };
}

describe('onboarding.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(repo.findAllActiveSkillsForOnboarding).mockResolvedValue([
      { id: 'sk_react', name: 'React', category: 'Frontend' },
      { id: 'sk_py', name: 'Python', category: 'Data Science & AI' },
      { id: 'sk_docker', name: 'Docker', category: 'DevOps & Cloud' },
      { id: 'sk_ts', name: 'TypeScript', category: 'Languages' },
    ]);
    vi.mocked(repo.findRecommendedCoursesForOnboarding).mockResolvedValue([
      {
        id: 'crs_1',
        slug: 'ts-foundations',
        title: 'TypeScript Foundations',
        category: 'Languages',
        level: 'BEGINNER',
      },
    ]);
  });

  it('hydrates onboarding state without leaking driveFileId and logs onboarding_started once at step 0', async () => {
    vi.mocked(repo.findStudentOnboardingDetails).mockResolvedValue(makeStudentDetails() as any);

    const state = await getOnboardingState(STUDENT_ID);
    const json = JSON.stringify(state);

    expect(state.onboarding.status).toBe('PENDING');
    expect(state.student.firstName).toBe('Aarav');
    expect(state.student.photoUrl).toBe('/api/public/media/photo/prof_1');
    expect(state.assets.hasResume).toBe(true);
    expect(state.assets.resumeViewUrl).toBe('/api/public/media/resume/res_1');
    expect(json).not.toContain('secret_drive_photo_id');
    expect(json).not.toContain('secret_drive_resume_id');
    expect(json).not.toContain('drive.google.com');

    expect(state.skillCatalog.map((g) => g.domain)).toEqual(
      expect.arrayContaining([
        'Web & Mobile',
        'AI & Data Science',
        'Systems & Cloud',
        'Languages & Core CS',
      ])
    );
    expect(state.readiness.completionPct).toBe(80);
    expect(ActivityService.logNonBlocking).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'onboarding_started',
        details: JSON.stringify({ studentId: STUDENT_ID, step: 0 }),
      })
    );
  });

  it('throws NotFoundError when student does not exist', async () => {
    vi.mocked(repo.findStudentOnboardingDetails).mockResolvedValue(null);
    await expect(getOnboardingState('missing_id')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('updates onboarding progress step and focusIntent scoped to authenticated studentId', async () => {
    vi.mocked(repo.findStudentById).mockResolvedValue({ id: STUDENT_ID } as any);
    vi.mocked(repo.updateStudentOnboardingProgress).mockResolvedValue({
      id: STUDENT_ID,
      onboardingStatus: 'PENDING',
      onboardingStep: 2,
      onboardingCompletedAt: null,
      onboardingDismissedAt: null,
      focusIntent: 'PLACEMENT',
    } as any);

    const res = await updateOnboardingProgress(STUDENT_ID, {
      step: 2,
      focusIntent: 'PLACEMENT',
    });

    expect(repo.updateStudentOnboardingProgress).toHaveBeenCalledWith(STUDENT_ID, {
      onboardingStep: 2,
      focusIntent: 'PLACEMENT',
    });
    expect(res.onboarding.currentStep).toBe(2);
    expect(res.onboarding.focusIntent).toBe('PLACEMENT');
  });

  it('applies onboarding draft transactionally, syncs CodeChef non-fatally, and clears public caches', async () => {
    vi.mocked(repo.findStudentById).mockResolvedValue({ id: STUDENT_ID } as any);
    vi.mocked(repo.applyOnboardingDraftTransaction).mockResolvedValue({ id: 'prof_1' } as any);
    vi.mocked(syncAccountFromProfile).mockRejectedValue(new Error('CodeChef upstream down'));
    vi.mocked(repo.findStudentOnboardingDetails).mockResolvedValue(makeStudentDetails() as any);

    const state = await applyOnboardingDraft(STUDENT_ID, {
      biography: 'Updated synthetic bio',
      links: { codechefUrl: 'https://www.codechef.com/users/synth_cc' },
      isPublic: true,
      focusIntent: 'HACKATHONS',
      skillIds: ['sk_react'],
      featuredRepoIds: ['repo_1'],
    });

    expect(repo.applyOnboardingDraftTransaction).toHaveBeenCalledWith(
      STUDENT_ID,
      expect.objectContaining({
        biography: 'Updated synthetic bio',
        skillIds: ['sk_react'],
        featuredRepoIds: ['repo_1'],
      })
    );
    expect(syncAccountFromProfile).toHaveBeenCalledWith(
      STUDENT_ID,
      'https://www.codechef.com/users/synth_cc'
    );
    expect(clearPublicStudentCaches).toHaveBeenCalledTimes(1);
    expect(state.student.firstName).toBe('Aarav');
  });

  it('propagates transaction rollback error when skillIds are invalid and skips cache clear', async () => {
    vi.mocked(repo.findStudentById).mockResolvedValue({ id: STUDENT_ID } as any);
    vi.mocked(repo.applyOnboardingDraftTransaction).mockRejectedValue(
      new AppError(ONBOARDING_INVALID_SKILLS, 'Invalid skills', 400)
    );

    await expect(
      applyOnboardingDraft(STUDENT_ID, {
        links: {},
        skillIds: ['nonexistent_skill'],
      })
    ).rejects.toMatchObject({
      code: ONBOARDING_INVALID_SKILLS,
      status: 400,
    });

    expect(clearPublicStudentCaches).not.toHaveBeenCalled();
  });

  it('transitions PENDING -> COMPLETED, clears caches, and logs non-PII completion', async () => {
    vi.mocked(repo.findStudentOnboardingDetails)
      .mockResolvedValueOnce(makeStudentDetails() as any)
      .mockResolvedValueOnce(
        makeStudentDetails({ onboardingStatus: 'COMPLETED', onboardingStep: 5 }) as any
      );
    vi.mocked(repo.updateStudentOnboardingProgress).mockResolvedValue({} as any);

    const result = await completeOnboarding(STUDENT_ID);

    expect(repo.updateStudentOnboardingProgress).toHaveBeenCalledWith(
      STUDENT_ID,
      expect.objectContaining({
        onboardingStatus: 'COMPLETED',
        onboardingStep: 5,
      })
    );
    expect(clearPublicStudentCaches).toHaveBeenCalledTimes(1);
    expect(result.onboarding.status).toBe('COMPLETED');
    expect(ActivityService.logNonBlocking).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'onboarding_completed',
      })
    );
  });

  it('transitions PENDING -> DISMISSED and logs atStep with zero PII', async () => {
    vi.mocked(repo.findStudentOnboardingDetails)
      .mockResolvedValueOnce(makeStudentDetails({ onboardingStep: 3 }) as any)
      .mockResolvedValueOnce(
        makeStudentDetails({ onboardingStatus: 'DISMISSED', onboardingStep: 3 }) as any
      );
    vi.mocked(repo.updateStudentOnboardingProgress).mockResolvedValue({} as any);

    const result = await dismissOnboarding(STUDENT_ID);

    expect(repo.updateStudentOnboardingProgress).toHaveBeenCalledWith(
      STUDENT_ID,
      expect.objectContaining({
        onboardingStatus: 'DISMISSED',
      })
    );
    expect(result.onboarding.status).toBe('DISMISSED');
    expect(ActivityService.logNonBlocking).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'onboarding_dismissed',
        details: JSON.stringify({ studentId: STUDENT_ID, atStep: 3 }),
      })
    );
  });

  it('rejects non-PDF bytes with RESUME_EXTRACTION_UNSUPPORTED before uploading', async () => {
    const pngBuffer = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(64)]);
    const fakeFile = {
      originalname: 'fake.pdf',
      mimetype: 'application/pdf',
      size: pngBuffer.length,
      buffer: pngBuffer,
    } as Express.Multer.File;

    await expect(uploadAndExtractResume(STUDENT_ID, fakeFile)).rejects.toMatchObject({
      code: RESUME_EXTRACTION_UNSUPPORTED,
      status: 400,
    });
    expect(uploadStudentResume).not.toHaveBeenCalled();
  });

  it('validates real PDF magic bytes, uploads resume, and returns extracted draft', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
    const fakeFile = {
      originalname: 'resume.pdf',
      mimetype: 'application/pdf',
      size: pdfBuffer.length,
      buffer: pdfBuffer,
    } as Express.Multer.File;

    vi.mocked(repo.findAllSkillSourceMapsForOnboarding).mockResolvedValue([
      { sourceKey: 'reactjs', skill: { name: 'React' } },
    ]);
    vi.mocked(uploadStudentResume).mockResolvedValue({
      id: 'res_new',
      hasFile: true,
      viewUrl: '/api/public/media/resume/res_new',
    } as any);
    vi.mocked(parseResumeBuffer).mockResolvedValue({
      status: 'EXTRACTED',
      matchedSkills: [{ id: 'sk_react', name: 'React', category: 'Frontend', source: 'RESUME' }],
      detectedLinks: { githubUrl: 'https://github.com/synth-dev' },
      draftBio: 'Synthetic bio',
    });

    const result = await uploadAndExtractResume(STUDENT_ID, fakeFile);

    expect(uploadStudentResume).toHaveBeenCalledWith(STUDENT_ID, fakeFile);
    expect(parseResumeBuffer).toHaveBeenCalled();
    expect(result.resume.id).toBe('res_new');
    expect(result.extraction.status).toBe('EXTRACTED');
    expect(ActivityService.logNonBlocking).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'onboarding_resume_extracted',
        details: JSON.stringify({ studentId: STUDENT_ID, status: 'EXTRACTED' }),
      })
    );
  });
});
