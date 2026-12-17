import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rolesApiMock = vi.hoisted(() => ({
  getRoles: vi.fn(),
  createRole: vi.fn(),
  updateRole: vi.fn(),
  assignRole: vi.fn(),
  createAdmin: vi.fn(),
}));

vi.mock('../../api/index', () => ({ rolesApi: rolesApiMock }));

import { RolesPermissionsPage } from '../RolesPermissionsPage';
import type { AdminUser } from '@/types';

const superAdminUser: AdminUser = {
  userId: 'sa-1',
  username: 'root.super',
  email: 'super@sasi.ac.in',
  role: 'SUPER_ADMIN',
};

const regularAdminUser: AdminUser = {
  userId: 'adm-1',
  username: 'dept.admin',
  email: 'admin@sasi.ac.in',
  role: 'ADMIN',
};

const mockRolesResponse = {
  roles: [
    {
      id: 'role-sa',
      name: 'SUPER_ADMIN',
      description: 'Full platform control',
      isSystem: true,
      permissions: [],
      assignments: [],
    },
    {
      id: 'role-teacher',
      name: 'TEACHER',
      description: 'Moderation and submission review',
      isSystem: true,
      permissions: [],
      assignments: [],
    },
  ],
  admins: [
    {
      id: 'adm-1',
      username: 'root.super',
      email: 'super@sasi.ac.in',
      role: 'SUPER_ADMIN',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'adm-2',
      username: 'prof.ravi',
      email: 'ravi@sasi.ac.in',
      role: 'TEACHER',
      createdAt: '2026-01-02T00:00:00.000Z',
    },
  ],
};

function renderRolesPage(currentUser: AdminUser | null) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={client}>
      <RolesPermissionsPage currentUser={currentUser} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  rolesApiMock.getRoles.mockReset();
  rolesApiMock.createAdmin.mockReset();
  rolesApiMock.createRole.mockReset();
  rolesApiMock.assignRole.mockReset();
  rolesApiMock.getRoles.mockResolvedValue(mockRolesResponse);
});

describe('RolesPermissionsPage — SUPER_ADMIN account creation', () => {
  it('shows Create Account for SUPER_ADMIN, renders Teacher reviewer badge, and submits TEACHER payload', async () => {
    const user = userEvent.setup();
    rolesApiMock.createAdmin.mockResolvedValue({
      id: 'adm-3',
      username: 'dr.anita',
      email: 'anita@sasi.ac.in',
      role: 'TEACHER',
      createdAt: '2026-03-01T00:00:00.000Z',
    });

    renderRolesPage(superAdminUser);

    const createAccountTrigger = await screen.findByRole('button', { name: /create account/i });
    expect(createAccountTrigger).toBeInTheDocument();
    expect(screen.getByText('Teacher reviewer')).toBeInTheDocument();

    await user.click(createAccountTrigger);
    expect(await screen.findByRole('dialog', { name: /create admin account/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^username$/i), 'dr.anita');
    await user.type(screen.getByLabelText(/^email$/i), 'anita@sasi.ac.in');
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123!');
    await user.selectOptions(screen.getByLabelText(/^role$/i), 'TEACHER');

    const submitButtons = screen.getAllByRole('button', { name: /create account/i });
    await user.click(submitButtons[submitButtons.length - 1]);

    await waitFor(() => {
      expect(rolesApiMock.createAdmin).toHaveBeenCalledWith({
        username: 'dr.anita',
        email: 'anita@sasi.ac.in',
        password: 'StrongPass123!',
        role: 'TEACHER',
      });
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/dr\.anita/i);
  });

  it('hides Create Account and disables role mutation selects for non-SUPER_ADMIN', async () => {
    renderRolesPage(regularAdminUser);

    await screen.findByRole('heading', { name: /roles & permissions matrix/i });

    expect(screen.queryByRole('button', { name: /create account/i })).not.toBeInTheDocument();
    const roleSelect = screen.getByRole('combobox', { name: /assign role for prof\.ravi/i });
    expect(roleSelect).toBeDisabled();
  });
});
