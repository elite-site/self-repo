import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/router/routePrefetch', () => ({
  prefetchAdminRoute: vi.fn(),
  prefetchAdminRouteChunk: vi.fn(),
  prefetchActiveAdminRoute: vi.fn(),
  prefetchHotAdminRouteChunks: vi.fn(),
}));

import { AdminThemeProvider } from '@/context/ThemeContext';
import { SubAdminTopBar } from '../SubAdminTopBar';
import { SubAdminCategorySubNav } from '../SubAdminCategorySubNav';
import { isStudentLikeShellRole } from '@/shared/lib/roles';
import { ProtectedLayout } from '@/App';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import type { AdminStats, AdminUser } from '@/types';

const mockUseAuth = vi.fn();

vi.mock('@/context/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/context/AuthContext')>();
  return {
    ...actual,
    useAuth: () => mockUseAuth(),
    useOptionalAuth: () => mockUseAuth(),
  };
});

vi.mock('@/features/analytics/hooks/usePortalStats', () => ({
  usePortalStats: () => null,
}));

const makeUser = (role: NonNullable<AdminUser['role']>, username = 'alex'): AdminUser => ({
  userId: `${role.toLowerCase()}-1`,
  username,
  email: `${username}@sasi.ac.in`,
  role,
});

const statsWithPending: AdminStats = {
  portal: { pendingModeration: 4 },
} as AdminStats;

describe('Sub-admin student-style top navigation shell', () => {
  it('enables the top-nav shell for all sub-admin roles and leaves SUPER_ADMIN on the sidebar shell', () => {
    expect(isStudentLikeShellRole('ADMIN')).toBe(true);
    expect(isStudentLikeShellRole('EVENT_MANAGER')).toBe(true);
    expect(isStudentLikeShellRole('MODERATOR')).toBe(true);
    expect(isStudentLikeShellRole('TEACHER')).toBe(true);
    expect(isStudentLikeShellRole('SUPER_ADMIN')).toBe(false);
    expect(isStudentLikeShellRole(null)).toBe(false);
  });

  it('renders top nav + category sub-nav for ADMIN without SUPER_ADMIN modules', () => {
    render(
      <MemoryRouter initialEntries={['/admin/students']}>
        <AdminThemeProvider>
          <SubAdminTopBar
            user={makeUser('ADMIN', 'subadmin')}
            portalStats={statsWithPending}
            activeTab="students"
            onLogout={vi.fn()}
          />
          <SubAdminCategorySubNav activeTab="students" userRole="ADMIN" pendingModeration={4} />
        </AdminThemeProvider>
      </MemoryRouter>,
    );

    const primaryNav = screen.getByRole('navigation', { name: 'Primary' });
    expect(primaryNav).toHaveTextContent('Dashboard');
    expect(primaryNav).toHaveTextContent('Students');
    expect(primaryNav).toHaveTextContent('Moderation');
    expect(primaryNav).toHaveTextContent('4');
    expect(primaryNav).toHaveTextContent('Learning');
    expect(primaryNav).toHaveTextContent('Events');
    expect(primaryNav).toHaveTextContent('Voting');
    expect(primaryNav).toHaveTextContent('Comms');
    expect(primaryNav).toHaveTextContent('Data');

    expect(primaryNav).not.toHaveTextContent('Roles');
    expect(primaryNav).not.toHaveTextContent('Storage');
    expect(primaryNav).not.toHaveTextContent('Audit Logs');
    expect(primaryNav).not.toHaveTextContent('Settings');

    const studentsSubNav = screen.getByRole('navigation', { name: 'Students sections' });
    expect(studentsSubNav).toHaveTextContent('All students');
    expect(studentsSubNav).toHaveTextContent('GitHub');
    expect(studentsSubNav).toHaveTextContent('LeetCode');
    expect(studentsSubNav).toHaveTextContent('Resume Jobs');
  });

  it('renders role-scoped top nav links for EVENT_MANAGER and omits Moderation', () => {
    render(
      <MemoryRouter initialEntries={['/admin/events']}>
        <AdminThemeProvider>
          <SubAdminTopBar
            user={makeUser('EVENT_MANAGER', 'events.lead')}
            portalStats={statsWithPending}
            activeTab="events"
            onLogout={vi.fn()}
          />
          <SubAdminCategorySubNav activeTab="events" userRole="EVENT_MANAGER" />
        </AdminThemeProvider>
      </MemoryRouter>,
    );

    const primaryNav = screen.getByRole('navigation', { name: 'Primary' });
    expect(primaryNav).toHaveTextContent('Home');
    expect(primaryNav).toHaveTextContent('Students');
    expect(primaryNav).toHaveTextContent('Events');
    expect(primaryNav).toHaveTextContent('Voting');
    expect(primaryNav).toHaveTextContent('Announcements');
    expect(primaryNav).toHaveTextContent('Data');
    expect(primaryNav).not.toHaveTextContent('Moderation');
    expect(primaryNav).not.toHaveTextContent('Comms');
    expect(primaryNav).not.toHaveTextContent('Learning');

    const eventsSubNav = screen.getByRole('navigation', { name: 'Events sections' });
    expect(eventsSubNav).toHaveTextContent('All events');
    expect(eventsSubNav).toHaveTextContent('Registrations');
    expect(eventsSubNav).toHaveTextContent('Teams');
  });

  it('renders flat top nav with no secondary sub-nav for TEACHER and MODERATOR', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/admin/moderation']}>
        <AdminThemeProvider>
          <SubAdminTopBar
            user={makeUser('TEACHER', 'prof.maya')}
            portalStats={statsWithPending}
            activeTab="moderation"
            onLogout={vi.fn()}
          />
          <SubAdminCategorySubNav activeTab="moderation" userRole="TEACHER" pendingModeration={4} />
        </AdminThemeProvider>
      </MemoryRouter>,
    );

    const primaryNav = screen.getByRole('navigation', { name: 'Primary' });
    expect(primaryNav).toHaveTextContent('Home');
    expect(primaryNav).toHaveTextContent('Students');
    expect(primaryNav).toHaveTextContent('Moderation');
    expect(primaryNav).not.toHaveTextContent('Events');
    expect(primaryNav).not.toHaveTextContent('Dashboard');
    expect(container.querySelectorAll('nav')).toHaveLength(1);
  });

  it('supports account menu sign out and hides Moderation Queue for EVENT_MANAGER', async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();

    render(
      <MemoryRouter>
        <AdminThemeProvider>
          <SubAdminTopBar
            user={makeUser('EVENT_MANAGER', 'events.lead')}
            portalStats={statsWithPending}
            activeTab="home"
            onLogout={onLogout}
          />
        </AdminThemeProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /Account menu for events\.lead/i }));
    expect(screen.queryByRole('menuitem', { name: /Moderation Queue/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: /Sign out/i }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('renders SubAdminTopBar for sub-admins and keeps Sidebar for SUPER_ADMIN in ProtectedLayout', () => {
    const renderLayout = (role: NonNullable<AdminUser['role']>, initialPath: string) => {
      mockUseAuth.mockReturnValue({
        user: makeUser(role),
        authChecking: false,
        authError: null,
        completeLogin: vi.fn(),
        logout: vi.fn(),
        retryAuthCheck: vi.fn(),
      });

      return render(
        <MemoryRouter initialEntries={[initialPath]}>
          <AdminThemeProvider>
            <Routes>
              <Route path="/admin/*" element={<ProtectedLayout />}>
                <Route path="dashboard" element={<div>Dashboard Content</div>} />
                <Route path="home" element={<div>Home Content</div>} />
              </Route>
            </Routes>
          </AdminThemeProvider>
        </MemoryRouter>,
      );
    };

    const adminView = renderLayout('ADMIN', '/admin/dashboard');
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Admin navigation' })).not.toBeInTheDocument();
    adminView.unmount();

    const teacherView = renderLayout('TEACHER', '/admin/home');
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Admin navigation' })).not.toBeInTheDocument();
    teacherView.unmount();

    renderLayout('SUPER_ADMIN', '/admin/dashboard');
    expect(screen.getByRole('navigation', { name: 'Admin navigation' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument();
  });

  it('auto-clears ErrorBoundary when resetKeys change so navigation never stays stuck', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const CrashIf = ({ crash }: { crash: boolean }) => {
      if (crash) throw new Error('Simulated route failure');
      return <div>Recovered page</div>;
    };

    const { rerender } = render(
      <ErrorBoundary resetKeys={['/admin/voting']}>
        <CrashIf crash />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Simulated route failure');

    rerender(
      <ErrorBoundary resetKeys={['/admin/dashboard']}>
        <CrashIf crash={false} />
      </ErrorBoundary>,
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Recovered page')).toBeInTheDocument();
    spy.mockRestore();
  });
});
