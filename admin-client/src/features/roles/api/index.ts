import { apiClient } from '@/shared/api';
import {
  RolesResponse,
  RoleItem,
  RoleAssignmentItem,
  AdminAccountItem,
  CreateAdminAccountPayload,
} from '../types';

export const rolesApi = {
  async getRoles(): Promise<RolesResponse> {
    const [rolesRes, adminsRes] = await Promise.all([
      apiClient.get('/admin/api/roles'),
      apiClient.get('/admin/api/portal/admins'),
    ]);
    const rawRoles = rolesRes.data;
    if (rawRoles && !Array.isArray(rawRoles) && Array.isArray(rawRoles.roles)) {
      return {
        roles: rawRoles.roles,
        admins: Array.isArray(rawRoles.admins)
          ? rawRoles.admins
          : Array.isArray(adminsRes?.data)
            ? adminsRes.data
            : [],
      };
    }
    return {
      roles: Array.isArray(rawRoles) ? rawRoles : [],
      admins: Array.isArray(adminsRes?.data) ? adminsRes.data : [],
    };
  },

  async createRole(data: { name: string; description?: string }): Promise<RoleItem> {
    const res = await apiClient.post('/admin/api/portal/roles', data);
    return res.data;
  },

  async updateRole(id: string, data: { description?: string }): Promise<RoleItem> {
    const res = await apiClient.put(`/admin/api/portal/roles/${id}`, data);
    return res.data;
  },

  async assignRole(
    adminId: string,
    roleId: string
  ): Promise<{ success: boolean; assignment: RoleAssignmentItem }> {
    const res = await apiClient.post('/admin/api/roles/assign', { adminId, roleId });
    return res.data;
  },

  async createAdmin(
    data: CreateAdminAccountPayload,
  ): Promise<AdminAccountItem | { success?: boolean; admin: AdminAccountItem }> {
    const res = await apiClient.post('/admin/api/portal/admins', data);
    return res.data;
  },

  async updateAdmin(
    id: string,
    data: { username?: string; email?: string; role?: CreateAdminAccountPayload['role'] },
  ): Promise<AdminAccountItem> {
    const res = await apiClient.put(`/admin/api/portal/admins/${id}`, data);
    return res.data;
  },

  async deleteAdmin(id: string): Promise<{ success: boolean }> {
    const res = await apiClient.delete(`/admin/api/portal/admins/${id}`);
    return res.data;
  },
};
