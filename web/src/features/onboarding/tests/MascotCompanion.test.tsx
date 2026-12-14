import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { onboardingApi } from '../api';
import type { OnboardingData } from '../types';

vi.mock('gsap', () => ({
  default: { registerPlugin: vi.fn(), to: vi.fn(() => ({ kill: vi.fn() })) },
}));

vi.mock('gsap/MorphSVGPlugin', () => ({ MorphSVGPlugin: {} }));

import { MascotCompanion } from '../components/mascot/MascotCompanion';

function makePayload(): OnboardingData {
  return {
    onboarding: {
      status: 'PENDING',
      currentStep: 2,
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
  };
}

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={<MascotCompanion />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('MascotCompanion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
  });

  it('waits in the corner, then shows progress and a way back into the studio', async () => {
    const user = userEvent.setup();
    vi.spyOn(onboardingApi, 'getOnboarding').mockResolvedValue(makePayload());

    renderAt('/dashboard');

    const trigger = await screen.findByRole('button', {
      name: 'ELITE mascot: finish your showcase',
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByText(/ready, Aarav/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Continue/i })).toHaveAttribute('href', '/onboarding');
  });

  it('does not mount inside the Studio, where the mascot already lives', async () => {
    const getSpy = vi.spyOn(onboardingApi, 'getOnboarding').mockResolvedValue(makePayload());

    renderAt('/onboarding');

    await waitFor(() => expect(getSpy).not.toHaveBeenCalled());
    expect(
      screen.queryByRole('button', { name: 'ELITE mascot: finish your showcase' }),
    ).not.toBeInTheDocument();
  });

  it('can be dismissed for the session', async () => {
    const user = userEvent.setup();
    vi.spyOn(onboardingApi, 'getOnboarding').mockResolvedValue(makePayload());

    renderAt('/dashboard');

    await user.click(
      await screen.findByRole('button', { name: 'ELITE mascot: finish your showcase' }),
    );
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(
      screen.queryByRole('button', { name: 'ELITE mascot: finish your showcase' }),
    ).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem('elite_mascot_companion_dismissed')).toBe('1');
  });
});
