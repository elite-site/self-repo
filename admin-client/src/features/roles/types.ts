export type {
  AdminRole,
  RolePermissionItem,
  RoleItem,
  AdminAccountItem,
  RolesResponse,
} from '@/types';

export interface RoleAssignmentItem {
  adminId: string;
  roleId: string;
}

export interface CreateAdminAccountPayload {
  username?: string;
  email: string;
  password?: string;
  role: 'TEACHER' | 'MODERATOR' | 'EVENT_MANAGER' | 'ADMIN' | 'SUPER_ADMIN';
  assignedYear?: number | null;
  assignedSection?: string | null;
}
