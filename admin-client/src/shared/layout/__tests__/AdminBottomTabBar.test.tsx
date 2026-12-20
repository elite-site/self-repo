import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/router/routePrefetch', () => ({
  prefetchAdminRoute: vi.fn(),
  prefetchActiveAdminRoute: vi.fn(),
}));

import { AdminThemeProvider } from '@/context/ThemeContext';
import { AdminBottomTabBar } from '../AdminBottomTabBar';

function renderTabBar(props: Partial<React.ComponentProps<typeof AdminBottomTabBar>> = {}) {
  const onSelectTab = vi.fn();
  const onLogout = vi.fn();

  const view = render(
    <MemoryRouter>
      <AdminThemeProvider>
        <AdminBottomTabBar
          activeTab="dashboard"
          pendingModeration={7}
          userRole="SUPER_ADMIN"
          onSelectTab={onSelectTab}
          onLogout={onLogout}
          {...props}
        />
      </AdminThemeProvider>
    </MemoryRouter>,
  );

  return { ...view, onSelectTab, onLogout };
}

describe('AdminBottomTabBar & AdminMoreSheet', () => {
  it('renders 5 floating tabs including Queue pending badge and navigates on click', async () => {
    const user = userEvent.setup();
    const { onSelectTab } = renderTabBar();

    const nav = screen.getByRole('navigation', { name: /mobile admin navigation/i });
    expect(nav).toBeInTheDocument();
    expect(nav.className).toContain('md:hidden');

    expect(screen.getByRole('button', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Students' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Queue (7 pending)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Events' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'More admin modules' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Queue (7 pending)' }));
    expect(onSelectTab).toHaveBeenCalledWith('moderation');
  });

  it('opens draggable More bottom sheet with remaining admin modules and logout without route search', async () => {
    const user = userEvent.setup();
    const { onSelectTab, onLogout } = renderTabBar();

    await user.click(screen.getByRole('button', { name: 'More admin modules' }));

    const dialog = await screen.findByRole('dialog', { name: /more admin modules/i });
    expect(dialog).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Analytics' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exports' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Audit Logs' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /search all 22 admin routes/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Exports' }));
    expect(onSelectTab).toHaveBeenCalledWith('exports');

    await user.click(screen.getByRole('button', { name: 'More admin modules' }));
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('auto-hides the tab dock when visualViewport shrinks for virtual keyboard', async () => {
    const listeners = new Map<string, Set<() => void>>();
    const mockViewport = {
      height: 844,
      addEventListener: (event: string, fn: () => void) => {
        if (!listeners.has(event)) listeners.set(event, new Set());
        listeners.get(event)?.add(fn);
      },
      removeEventListener: (event: string, fn: () => void) => {
        listeners.get(event)?.delete(fn);
      },
    };

    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: mockViewport });

    renderTabBar();
    expect(screen.getByRole('navigation', { name: /mobile admin navigation/i })).toBeInTheDocument();

    act(() => {
      mockViewport.height = 500;
      listeners.get('resize')?.forEach((fn) => fn());
    });

    await waitFor(() => {
      expect(
        screen.queryByRole('navigation', { name: /mobile admin navigation/i }),
      ).not.toBeInTheDocument();
    });

    // Restore visualViewport
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: undefined });
  });
});
