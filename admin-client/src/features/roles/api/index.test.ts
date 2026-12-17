import { beforeEach, describe, expect, it, vi } from 'vitest';

const client = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
}));

vi.mock('@/shared/api', () => ({ apiClient: client }));

import { rolesApi } from './index';

beforeEach(() => {
  client.get.mockReset();
  client.post.mockReset();
  client.put.mockReset();
});

describe('rolesApi', () => {
  it('lists roles from /admin/api/roles and admins from /admin/api/portal/admins', async () => {
    const roles = [{ id: 'role-1', name: 'ADMIN', isSystem: true, permissions: [], assignments: [] }];
    const admins = [{ id: 'adm-1', username: 'phase3', email: 'p@test.local', role: 'TEACHER', createdAt: '2026-01-01' }];
    client.get.mockImplementation(async (url: string) => {
      if (url === '/admin/api/roles') return { data: roles };
      if (url === '/admin/api/portal/admins') return { data: admins };
      return { data: [] };
    });

    await expect(rolesApi.getRoles()).resolves.toEqual({ roles, admins });
    expect(client.get).toHaveBeenCalledWith('/admin/api/roles');
    expect(client.get).toHaveBeenCalledWith('/admin/api/portal/admins');
  });

  it('creates roles on the portal roles prefix', async () => {
    client.post.mockResolvedValue({ data: { id: 'role-1' } });

    await rolesApi.createRole({ name: 'REVIEWER' });

    expect(client.post).toHaveBeenCalledWith('/admin/api/portal/roles', { name: 'REVIEWER' });
  });

  it('updates roles on the portal roles prefix', async () => {
    client.put.mockResolvedValue({ data: { id: 'role-1' } });

    await rolesApi.updateRole('role-1', { description: 'Reviews submissions' });

    expect(client.put).toHaveBeenCalledWith('/admin/api/portal/roles/role-1', {
      description: 'Reviews submissions',
    });
  });

  it('assigns a role with POST /admin/api/roles/assign and an adminId/roleId body', async () => {
    client.post.mockResolvedValue({ data: { success: true, assignment: {} } });

    await rolesApi.assignRole('admin-1', 'role-2');

    expect(client.post).toHaveBeenCalledWith('/admin/api/roles/assign', {
      adminId: 'admin-1',
      roleId: 'role-2',
    });
  });

  it('creates an admin account on /admin/api/portal/admins', async () => {
    const payload = {
      username: 'prof.kiran',
      email: 'kiran@sasi.ac.in',
      password: 'Password123!',
      role: 'TEACHER' as const,
    };
    client.post.mockResolvedValue({
      data: { id: 'admin-99', username: payload.username, email: payload.email, role: 'TEACHER' },
    });

    await rolesApi.createAdmin(payload);

    expect(client.post).toHaveBeenCalledWith('/admin/api/portal/admins', payload);
  });
});
