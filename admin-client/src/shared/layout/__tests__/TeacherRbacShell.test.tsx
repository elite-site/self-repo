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
import { Sidebar } from '../Sidebar';
import { AdminBottomTabBar } from '../AdminBottomTabBar';
import { AdminMoreSheet } from '../AdminMoreSheet';
import { AdminHeader } from '../AdminHeader';
import { AdminSparkCompanion } from '@/shared/mascot/AdminSparkCompanion';
import { TeacherRouteGuard } from '@/App';
import type { AdminUser } from '@/types';

const teacherUser: AdminUser = {
  userId: 'teacher-1',
  username: 'prof.maya',
  email: 'maya@sasi.ac.in',
  role: 'TEACHER',
};

describe('TEACHER role navigation & route guard', () => {
  it('filters Sidebar to only Moderation queue and All students for TEACHER', () => {
    render(
      <MemoryRouter>
        <AdminThemeProvider>
          <Sidebar
            activeTab="moderation"
            onSelectTab={vi.fn()}
            onLogout={vi.fn()}
            userRole="TEACHER"
          />
        </AdminThemeProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: 'Moderation queue' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All students' })).toBeInTheDocument();
    expect(screen.getByText('Teacher reviewer')).toBeInTheDocument();

    const blockedLabels = [
      'Dashboard',
      'All events',
      'Voting Management',
      'Email Automation',
      'Email History',
      'Exports',
      'Storage',
      'Roles & Permissions',
      'Settings',
    ];
    for (const label of blockedLabels) {
      expect(screen.queryByRole('button', { name: label })).not.toBeInTheDocument();
    }
  });

  it('filters AdminBottomTabBar and AdminMoreSheet to hide blocked modules for TEACHER', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AdminThemeProvider>
          <AdminBottomTabBar
            activeTab="moderation"
            pendingModeration={3}
            onSelectTab={vi.fn()}
            onLogout={vi.fn()}
            userRole="TEACHER"
          />
        </AdminThemeProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: 'Queue (3 pending)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Students' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Overview' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Events' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'More admin modules' }));
    const dialog = await screen.findByRole('dialog', { name: /more admin modules/i });
    expect(dialog).toBeInTheDocument();

    const blockedSheetItems = [
      'Settings',
      'Roles',
      'Storage',
      'Email Auto',
      'Email History',
      'Exports',
      'Voting',
      'Analytics',
    ];
    for (const label of blockedSheetItems) {
      expect(screen.queryByRole('button', { name: label })).not.toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('hides blocked items when AdminMoreSheet is rendered directly for TEACHER', () => {
    render(
      <MemoryRouter>
        <AdminThemeProvider>
          <AdminMoreSheet
            open
            activeTab="moderation"
            onClose={vi.fn()}
            onSelectTab={vi.fn()}
            onLogout={vi.fn()}
            userRole="TEACHER"
          />
        </AdminThemeProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByRole('button', { name: 'Settings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Roles' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Exports' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Storage' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Voting' })).not.toBeInTheDocument();
  });

  it('renders Teacher reviewer badge and hides Settings dropdown item in AdminHeader', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AdminThemeProvider>
          <AdminHeader user={teacherUser} onLogout={vi.fn()} />
        </AdminThemeProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Teacher reviewer')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /account menu/i }));
    expect(screen.getByRole('menuitem', { name: /moderation queue/i })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /system settings/i })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /sign out/i })).toBeInTheDocument();
  });

  it('routes AdminSparkCompanion shortcuts exclusively to Moderation Queue for TEACHER', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AdminSparkCompanion pendingModeration={2} activeTab="moderation" userRole="TEACHER" />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /admin ops co-pilot/i }));
    expect(screen.getByRole('button', { name: /moderation queue/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /exports/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /dashboard/i })).not.toBeInTheDocument();
  });

  it('redirects TEACHER from /admin/settings and /admin/dashboard to /admin/home', () => {
    const renderGuarded = (initialPath: string) =>
      render(
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route
              path="/admin/*"
              element={
                <TeacherRouteGuard user={teacherUser}>
                  <Routes>
                    <Route path="home" element={<div>Sub-Admin Home</div>} />
                    <Route path="moderation" element={<div>Moderation Destination</div>} />
                    <Route path="students/:studentId" element={<div>Student Detail View</div>} />
                    <Route path="settings" element={<div>Settings Page</div>} />
                    <Route path="dashboard" element={<div>Dashboard Page</div>} />
                  </Routes>
                </TeacherRouteGuard>
              }
            />
          </Routes>
        </MemoryRouter>,
      );

    const settingsView = renderGuarded('/admin/settings');
    expect(screen.getByText('Sub-Admin Home')).toBeInTheDocument();
    expect(screen.queryByText('Settings Page')).not.toBeInTheDocument();
    settingsView.unmount();

    const dashboardView = renderGuarded('/admin/dashboard');
    expect(screen.getByText('Sub-Admin Home')).toBeInTheDocument();
    expect(screen.queryByText('Dashboard Page')).not.toBeInTheDocument();
    dashboardView.unmount();

    renderGuarded('/admin/students/stu-42');
    expect(screen.getByText('Student Detail View')).toBeInTheDocument();
  });
});
