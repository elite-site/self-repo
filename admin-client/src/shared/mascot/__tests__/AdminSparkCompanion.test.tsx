import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/router/routePrefetch', () => ({
  prefetchAdminRoute: vi.fn(),
  prefetchActiveAdminRoute: vi.fn(),
}));

import { AdminSparkCompanion, ADMIN_SPARK_DISMISS_KEY } from '../AdminSparkCompanion';

describe('AdminSparkCompanion', () => {
  it('reflects pending moderation count and opens quick links popover', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AdminSparkCompanion pendingModeration={4} activeTab="dashboard" userRole="SUPER_ADMIN" />
      </MemoryRouter>,
    );

    const trigger = screen.getByRole('button', {
      name: /admin ops co-pilot: 4 pending moderation/i,
    });
    expect(trigger).toBeInTheDocument();

    await user.click(trigger);

    expect(screen.getByRole('dialog', { name: /admin ops co-pilot/i })).toBeInTheDocument();
    expect(screen.getByText(/4 student submissions awaiting moderation review/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /moderation queue/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /exports/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /dashboard/i })).toBeInTheDocument();
  });

  it('dismisses for the session into sessionStorage', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AdminSparkCompanion pendingModeration={0} activeTab="dashboard" />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Admin Ops Co-Pilot' }));
    await user.click(screen.getByRole('button', { name: /hide for session/i }));

    expect(window.sessionStorage.getItem(ADMIN_SPARK_DISMISS_KEY)).toBe('1');
    expect(screen.queryByRole('button', { name: 'Admin Ops Co-Pilot' })).not.toBeInTheDocument();
  });

  it('hides cleanly when hidden prop is true', () => {
    render(
      <MemoryRouter>
        <AdminSparkCompanion pendingModeration={2} activeTab="dashboard" hidden />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('button', { name: /admin ops co-pilot/i })).not.toBeInTheDocument();
  });
});
