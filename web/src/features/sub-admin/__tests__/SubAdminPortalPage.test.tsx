import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SubAdminPortalPage } from '../SubAdminPortalPage';

describe('SubAdminPortalPage (/sub-admin in web)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows authorized email login when unauthenticated and blocks SUPER_ADMIN accounts', async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/admin/me')) {
        return new Response(null, { status: 401 });
      }
      if (url.endsWith('/admin/login')) {
        return new Response(
          JSON.stringify({ user: { userId: 'sa-1', email: 'boss@sasi.ac.in', role: 'SUPER_ADMIN' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/admin/logout')) {
        return new Response(null, { status: 200 });
      }
      return new Response(null, { status: 404 });
    });

    render(<SubAdminPortalPage />);

    expect(await screen.findByRole('heading', { name: /sub-admin portal/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/email address/i), 'boss@sasi.ac.in');
    await user.type(screen.getByLabelText(/^password$/i), 'secret');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      await screen.findByText(/only authorized sub-admin email accounts can sign in here/i),
    ).toBeInTheDocument();
  });

  it('renders student-style cockpit and heatmap for an authorized TEACHER account', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/admin/me')) {
        return new Response(
          JSON.stringify({
            authenticated: true,
            user: {
              id: 't-1',
              userId: 't-1',
              username: 'prof.maya',
              email: 'maya@sasi.ac.in',
              role: 'TEACHER',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/admin/api/me/home')) {
        return new Response(
          JSON.stringify({
            role: 'TEACHER',
            identifiers: ['maya@sasi.ac.in'],
            metrics: {
              totalStudents: 120,
              reviewedByMe: 18,
              pendingModeration: 4,
              pendingBreakdown: { videos: 2, resumes: 1, achievements: 1, certificates: 0, projects: 0 },
              openEvents: 0,
              activeCampaigns: 0,
            },
            heatmap: {
              totalActions: 24,
              activeDays: 9,
              currentStreak: 3,
              longestStreak: 5,
              dailyContributions: [{ date: '2026-12-20', count: 4 }],
            },
            recentActivity: [],
            timestamp: '2026-12-20T08:00:00Z',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(null, { status: 404 });
    });

    render(<SubAdminPortalPage />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome back, prof\.maya/i })).toBeInTheDocument();
    });
    expect(screen.getByText('Your Activity Heatmap')).toBeInTheDocument();
    const nav = within(screen.getByRole('navigation', { name: /sub-admin navigation/i }));
    expect(nav.getByRole('button', { name: /overview/i })).toBeInTheDocument();
    expect(nav.getByRole('button', { name: /review/i })).toBeInTheDocument();
    expect(nav.getByRole('button', { name: /voting/i })).toBeInTheDocument();
    expect(nav.getByRole('button', { name: /analytics/i })).toBeInTheDocument();
    expect(nav.getByRole('button', { name: /announcements/i })).toBeInTheDocument();
  });
});
