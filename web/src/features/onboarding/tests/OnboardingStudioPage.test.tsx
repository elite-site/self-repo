import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@/shared/ui/Toast';
import { ConfirmProvider } from '@/shared/ui/ConfirmDialog';
import { onboardingApi } from '../api';
import type { OnboardingData } from '../types';

const mockUseReducedMotion = vi.fn(() => false);
const mockConfetti = vi.fn();

vi.mock('@/shared/hooks/useReducedMotion', () => ({
  useReducedMotion: () => mockUseReducedMotion(),
}));

vi.mock('gsap', () => ({
  default: {
    registerPlugin: vi.fn(),
    to: vi.fn(() => ({ kill: vi.fn() })),
  },
}));

vi.mock('gsap/MorphSVGPlugin', () => ({
  MorphSVGPlugin: {},
}));

vi.mock('canvas-confetti', () => ({
  default: mockConfetti,
}));

import { OnboardingStudioPage } from '../pages/OnboardingStudioPage';

function makeOnboardingPayload(overrides?: Partial<OnboardingData>): OnboardingData {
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
    recommendedCourses: [
      {
        id: 'course_1',
        slug: 'system-design-essentials',
        title: 'System Design Essentials',
        reason: 'Matches your Placement focus',
      },
    ],
    ...overrides,
  };
}

function renderStudio(initialEntry = '/onboarding') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <Routes>
              <Route path="/onboarding" element={<OnboardingStudioPage />} />
              <Route path="/dashboard" element={<h1>Student Dashboard</h1>} />
            </Routes>
          </MemoryRouter>
        </ConfirmProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('OnboardingStudioPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseReducedMotion.mockReturnValue(false);
    vi.spyOn(onboardingApi, 'saveProgress').mockImplementation(async (step, focusIntent) => ({
      onboarding: {
        status: 'PENDING',
        currentStep: step as OnboardingData['onboarding']['currentStep'],
        focusIntent: focusIntent ?? null,
        completedAt: null,
        dismissedAt: null,
      },
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders loading skeleton while onboarding payload is pending', () => {
    vi.spyOn(onboardingApi, 'getOnboarding').mockImplementation(() => new Promise(() => {}));

    renderStudio();

    expect(screen.getByText('Loading Live Intro Studio')).toHaveAttribute('role', 'status');
  });

  it('renders error state with retry action and recovers when retried', async () => {
    const user = userEvent.setup();
    const getSpy = vi
      .spyOn(onboardingApi, 'getOnboarding')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce(makeOnboardingPayload());

    renderStudio();

    expect(await screen.findByText('Could not load Live Intro Studio')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Try again/i }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledTimes(2);
      expect(screen.getByRole('heading', { name: /let's build your Year 3 IT showcase/i })).toBeInTheDocument();
    });
  });

  it('renders split-stage with IntroMascot, polite aria-live SpeechBubble, and LiveProfileCard', async () => {
    vi.spyOn(onboardingApi, 'getOnboarding').mockResolvedValue(makeOnboardingPayload());

    const { container } = renderStudio();

    expect(
      await screen.findByRole('heading', { name: /let's build your Year 3 IT showcase/i }),
    ).toBeInTheDocument();

    const liveCard = screen.getByRole('region', { name: 'Live Public Profile Card Preview' });
    expect(liveCard).toBeInTheDocument();
    expect(within(liveCard).getByText('Aarav Demo')).toBeInTheDocument();

    // One stage is mounted, not one per breakpoint: a second copy would run a
    // second mascot animation loop and announce every line twice.
    const mascotBodies = container.querySelectorAll('#mascot-body-rig');
    expect(mascotBodies).toHaveLength(1);

    // The mascot's live region is the bubble's <p>; the Toast provider owns its
    // own polite <div>, so count only the paragraph.
    const liveSpeechRegions = container.querySelectorAll('p[aria-live="polite"]');
    expect(liveSpeechRegions).toHaveLength(1);
    expect(liveSpeechRegions[0].textContent?.length).toBeGreaterThan(0);
  });

  it('navigates Act 0 -> Act 1 -> Act 2 -> Act 3, updates mascot speech, and toggles skill Chip aria-pressed + LiveProfileCard', async () => {
    const user = userEvent.setup();
    vi.spyOn(onboardingApi, 'getOnboarding').mockResolvedValue(makeOnboardingPayload());

    const { container } = renderStudio();

    await screen.findByRole('heading', { name: /let's build your Year 3 IT showcase/i });

    // Select focus intent in Act 0 -> updates mascot speech & saves progress
    const placementBtn = screen.getByRole('button', { name: /Placement & Internships/i });
    await user.click(placementBtn);

    expect(placementBtn).toHaveAttribute('aria-pressed', 'true');
    expect(onboardingApi.saveProgress).toHaveBeenCalledWith(0, 'PLACEMENT');
    await waitFor(() => {
      const liveText = container.querySelector('[aria-live="polite"]')?.textContent ?? '';
      expect(liveText).toContain('Placement mode activated!');
    });

    // Advance Act 0 -> Act 1
    await user.click(screen.getByRole('button', { name: /Let's Build My Card/i }));
    expect(
      await screen.findByRole('heading', { name: /Connect GitHub & your coding handles/i }),
    ).toBeInTheDocument();

    // Skip Act 1 -> Act 2
    await user.click(screen.getByRole('button', { name: /Skip for now/i }));
    expect(
      await screen.findByRole('heading', { name: /Drop your resume/i }),
    ).toBeInTheDocument();

    // Skip Act 2 -> Act 3
    await user.click(screen.getByRole('button', { name: /Skip for now/i }));
    expect(
      await screen.findByRole('heading', { name: /Shape your stack, bio & headshot/i }),
    ).toBeInTheDocument();

    // Tap React Chip -> toggles aria-pressed and updates LiveProfileCard skills
    const reactChip = screen.getByRole('button', { name: 'React' });
    expect(reactChip).toHaveAttribute('aria-pressed', 'false');

    await user.click(reactChip);
    expect(reactChip).toHaveAttribute('aria-pressed', 'true');

    const liveCard = screen.getByRole('region', { name: 'Live Public Profile Card Preview' });
    expect(within(liveCard).getByText('React')).toBeInTheDocument();
  });

  it('persists dismissal and navigates to /dashboard when Skip to Dashboard is confirmed', async () => {
    const user = userEvent.setup();
    vi.spyOn(onboardingApi, 'getOnboarding').mockResolvedValue(makeOnboardingPayload());
    const dismissSpy = vi.spyOn(onboardingApi, 'dismiss').mockResolvedValue({ success: true });

    renderStudio();

    await screen.findByRole('heading', { name: /let's build your Year 3 IT showcase/i });

    await user.click(
      screen.getByRole('button', { name: /Skip Intro Studio and go to Dashboard/i }),
    );

    // ConfirmDialog opens
    expect(await screen.findByText('Skip Intro Studio for now?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Go to Dashboard' }));

    await waitFor(() => {
      expect(dismissSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('heading', { name: 'Student Dashboard' })).toBeInTheDocument();
    });
  });

  it('respects prefers-reduced-motion by disabling confetti on Act 5 and rendering cleanly', async () => {
    mockUseReducedMotion.mockReturnValue(true);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as CanvasRenderingContext2D);
    vi.spyOn(onboardingApi, 'getOnboarding').mockResolvedValue(
      makeOnboardingPayload({
        onboarding: {
          status: 'PENDING',
          currentStep: 5,
          focusIntent: 'PLACEMENT',
          completedAt: null,
          dismissedAt: null,
        },
      }),
    );

    renderStudio('/onboarding?step=5');

    expect(
      await screen.findByRole('heading', { name: /Your ELITE showcase is ready to launch!/i }),
    ).toBeInTheDocument();

    // Wait a tick to confirm dynamic confetti import never fires under reduced motion
    await waitFor(() => {
      expect(mockConfetti).not.toHaveBeenCalled();
    });
    expect(screen.getByRole('button', { name: /Enter My Dashboard/i })).toBeInTheDocument();

    // Also ensure keyboard Escape doesn't crash under reduced motion
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(await screen.findByText('Skip Intro Studio for now?')).toBeInTheDocument();
  });
});
