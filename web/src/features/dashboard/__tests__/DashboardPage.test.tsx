import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DashboardPage } from '../pages/DashboardPage';
import * as useDashboardModule from '../hooks/useDashboard';
import * as useLearningHomeModule from '@/features/learning/hooks/useLearningHome';
import { RadialRing } from '@/shared/ui/RadialRing';

vi.mock('../hooks/useDashboard', () => ({
  useDashboard: vi.fn(),
}));

vi.mock('@/features/learning/hooks/useLearningHome', () => ({
  useLearningHomeQuery: vi.fn(),
}));

function buildUseDashboardResult(overrides: Record<string, unknown> = {}) {
  return {
    dashboardData: {
      profile: {
        name: 'Aarav Sharma',
        rollNo: '24IT0001',
        year: 3,
        section: 'A',
        branch: 'IT',
        skills: ['TypeScript'],
      },
      counts: { projects: 1, achievements: 0, certificates: 0 },
      resume: { exists: false },
      events: [],
      registrations: [],
      votingCampaigns: [],
      notifications: [],
      unreadNotificationsCount: 0,
      github: { connected: true, reminderSnoozedUntil: null },
      codechef: null,
    },
    profile: {
      name: 'Aarav Sharma',
      rollNo: '24IT0001',
      year: 3,
      section: 'A',
      branch: 'IT',
      skills: ['TypeScript'],
    },
    upcomingEvents: [],
    registrations: [],
    votingCampaigns: [],
    notifications: [],
    isLoading: false,
    profileError: null,
    eventsError: null,
    votingError: null,
    notifError: null,
    showGithubBanner: false,
    tasks: [],
    completionPercentage: 83,
    courseProgress: {
      value: 3,
      suffix: ' Modules Active',
      subLabel: '3 in progress, 0 completed',
    },
    firstName: 'Aarav',
    contextLine: 'Thursday, November 26 · Year 3',
    quickActions: [],
    refetch: vi.fn(),
    handleNotificationClick: vi.fn(),
    handleClearAllNotifications: vi.fn(),
    clearingNotifs: false,
    handleSnoozeGithub: vi.fn(),
    ...overrides,
  };
}

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('DashboardPage layout and theme consistency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(useLearningHomeModule, 'useLearningHomeQuery').mockReturnValue({
      data: { hero: null, rows: { continueLearning: [], assignedToYou: [], topCourses: [], newCourses: [], categories: [], history: [] } },
      isLoading: false,
      isError: false,
    } as never);
  });

  it('renders an editorial split hero without bento grid wrappers and exposes workspace tabs', async () => {
    vi.spyOn(useDashboardModule, 'useDashboard').mockReturnValue(
      buildUseDashboardResult({
        tasks: [
          {
            id: 'resume',
            title: 'Upload Resume',
            hint: 'Keep your latest PDF ready',
            state: 'todo',
            badge: 'Pending',
            tone: 'badge-draft',
            cta: 'Upload',
            to: '/resume',
            destination: 'Resume',
            icon: () => null,
          },
        ],
      }) as never,
    );

    const { container } = renderWithProviders(<DashboardPage />);

    // No bento grid or masonry wrappers
    expect(container.querySelector('.asym-grid')).not.toBeInTheDocument();
    expect(container.querySelector('.masonry-grid')).not.toBeInTheDocument();

    // Greeting renders immediately with display font
    const heading = screen.getByRole('heading', { name: /Welcome back, Aarav/i });
    expect(heading.className).toContain('font-display');

    // Placement Priority + Course Progress are present in the open hero split
    expect(screen.getByText('Placement Priority')).toBeInTheDocument();
    expect(screen.getByText('Course Progress')).toBeInTheDocument();

    // Morphing focus canvas switches cleanly between Overview and Setup Checklist
    const checklistTab = screen.getByRole('tab', { name: /Setup Checklist/i });
    fireEvent.click(checklistTab);
    expect(checklistTab).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('Upload Resume')).toBeInTheDocument();
  });

  it('displays CodeChef telemetry in the hero anchor only when CodeChef is connected', () => {
    vi.spyOn(useDashboardModule, 'useDashboard').mockReturnValue(
      buildUseDashboardResult() as never,
    );
    const { rerender } = renderWithProviders(<DashboardPage />);

    expect(screen.getByText('Course Progress')).toBeInTheDocument();
    expect(screen.queryByText(/@synth_coder/i)).not.toBeInTheDocument();

    vi.spyOn(useDashboardModule, 'useDashboard').mockReturnValue(
      buildUseDashboardResult({
        dashboardData: {
          ...buildUseDashboardResult().dashboardData,
          codechef: {
            connected: true,
            verified: true,
            handle: 'synth_coder',
            currentRating: 1450,
            stars: 2,
            totalSolved: 75,
          },
        },
      }) as never,
    );

    rerender(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('@synth_coder')).toBeInTheDocument();
    expect(screen.getByText(/1450 rating/i)).toBeInTheDocument();
    expect(screen.getByText(/75 solved/i)).toBeInTheDocument();
  });

  it('uses tokenized stroke-edge track on RadialRing', () => {
    const { container } = render(<RadialRing value={83} />);
    const trackCircle = container.querySelector('circle');
    expect(trackCircle?.getAttribute('class')).toContain('stroke-edge');
    expect(trackCircle?.getAttribute('class')).not.toContain('stroke-border');
  });
});
