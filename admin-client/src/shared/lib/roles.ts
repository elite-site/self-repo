import type { AdminTab } from '@/shared/layout/Sidebar';
import type { AdminRole, AdminUser } from '@/types';

export const TEACHER_ALLOWED_TABS = new Set<AdminTab>(['moderation', 'submissions', 'students']);

export const TEACHER_ALLOWED_PATHS = [
  '/admin/moderation',
  '/admin/submissions',
  '/admin/students',
] as const;

export function isTeacherRole(user?: Pick<AdminUser, 'role'> | { role?: AdminRole | string | null } | null): boolean {
  return user?.role === 'TEACHER';
}

export function isSuperAdmin(user?: Pick<AdminUser, 'role'> | { role?: AdminRole | string | null } | null): boolean {
  return user?.role === 'SUPER_ADMIN';
}

export function isTeacherAllowedPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return (
    normalized === '/admin/moderation' ||
    normalized.startsWith('/admin/moderation/') ||
    normalized === '/admin/submissions' ||
    normalized.startsWith('/admin/submissions/') ||
    normalized === '/admin/students' ||
    normalized.startsWith('/admin/students/')
  );
}

export function isTabAllowedForRole(tab: AdminTab, role?: AdminRole | string | null): boolean {
  if (role === 'TEACHER') {
    return TEACHER_ALLOWED_TABS.has(tab);
  }
  return true;
}

export function getAdminRoleLabel(role?: AdminRole | string | null): string {
  switch (role) {
    case 'TEACHER':
      return 'Teacher reviewer';
    case 'SUPER_ADMIN':
      return 'Super admin';
    case 'EVENT_MANAGER':
      return 'Event manager';
    case 'MODERATOR':
      return 'Moderator';
    case 'ADMIN':
    default:
      return 'Administrator';
  }
}
