import type { AdminTab } from '@/shared/layout/Sidebar';
import type { AdminRole, AdminUser } from '@/types';

export const ALL_ADMIN_ROLES: readonly AdminRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'EVENT_MANAGER',
  'MODERATOR',
  'TEACHER',
];

export const TEACHER_ALLOWED_TABS = new Set<AdminTab>(['home', 'moderation', 'submissions', 'students']);

export const TEACHER_ALLOWED_PATHS = [
  '/admin/home',
  '/admin/moderation',
  '/admin/submissions',
  '/admin/students',
] as const;

/**
 * Single source of truth for which admin tabs each role can see and navigate to.
 * Unknown/missing roles fail closed.
 */
export const ROLE_ALLOWED_TABS: Record<AdminRole, ReadonlySet<AdminTab>> = {
  SUPER_ADMIN: new Set<AdminTab>([
    'dashboard',
    'moderation',
    'submissions',
    'students',
    'github',
    'codechef',
    'leetcode',
    'learning',
    'resources',
    'events',
    'event-registrations',
    'teams',
    'voting',
    'voting-results',
    'communications',
    'email-automation',
    'email-history',
    'analytics',
    'exports',
    'resume-jobs',
    'storage',
    'roles',
    'audit-logs',
    'settings',
  ]),
  ADMIN: new Set<AdminTab>([
    'dashboard',
    'moderation',
    'submissions',
    'students',
    'github',
    'codechef',
    'leetcode',
    'learning',
    'resources',
    'events',
    'event-registrations',
    'teams',
    'voting',
    'voting-results',
    'communications',
    'email-automation',
    'email-history',
    'analytics',
    'exports',
    'resume-jobs',
  ]),
  EVENT_MANAGER: new Set<AdminTab>([
    'home',
    'students',
    'events',
    'event-registrations',
    'teams',
    'voting',
    'voting-results',
    'communications',
    'analytics',
    'exports',
  ]),
  MODERATOR: new Set<AdminTab>([
    'home',
    'moderation',
    'submissions',
    'students',
  ]),
  TEACHER: TEACHER_ALLOWED_TABS,
};

export const ROLE_DEFAULT_PATH: Record<AdminRole, string> = {
  SUPER_ADMIN: '/admin/dashboard',
  ADMIN: '/admin/dashboard',
  EVENT_MANAGER: '/admin/home',
  MODERATOR: '/admin/home',
  TEACHER: '/admin/home',
};

const STUDENT_LIKE_SHELL_ROLES = new Set<AdminRole>([
  'ADMIN',
  'TEACHER',
  'MODERATOR',
  'EVENT_MANAGER',
]);

const KNOWN_PATH_TABS: readonly AdminTab[] = [
  'home',
  'dashboard',
  'submissions',
  'students',
  'github',
  'codechef',
  'leetcode',
  'moderation',
  'learning',
  'events',
  'event-registrations',
  'teams',
  'voting',
  'voting-results',
  'communications',
  'email-automation',
  'email-history',
  'analytics',
  'exports',
  'storage',
  'resources',
  'roles',
  'audit-logs',
  'resume-jobs',
  'settings',
];

export function isKnownAdminRole(role?: AdminRole | string | null): role is AdminRole {
  return Boolean(role && role in ROLE_ALLOWED_TABS);
}

export function isTeacherRole(user?: Pick<AdminUser, 'role'> | { role?: AdminRole | string | null } | null): boolean {
  return user?.role === 'TEACHER';
}

export function isSuperAdmin(user?: Pick<AdminUser, 'role'> | { role?: AdminRole | string | null } | null): boolean {
  return user?.role === 'SUPER_ADMIN';
}

/**
 * All sub-admin roles (`ADMIN`, `EVENT_MANAGER`, `MODERATOR`, `TEACHER`) use
 * the student-portal-style top navigation shell showing only the options they
 * are permitted to use. `SUPER_ADMIN` keeps the control-studio sidebar shell.
 */
export function isStudentLikeShellRole(
  userOrRole?: Pick<AdminUser, 'role'> | { role?: AdminRole | string | null } | AdminRole | string | null,
): boolean {
  const role = typeof userOrRole === 'string' ? userOrRole : userOrRole?.role;
  return isKnownAdminRole(role) && STUDENT_LIKE_SHELL_ROLES.has(role);
}

export function canExportRoster(role?: AdminRole | string | null): boolean {
  return role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'EVENT_MANAGER';
}

export function getDefaultPathForRole(role?: AdminRole | string | null): string {
  if (isKnownAdminRole(role)) {
    return ROLE_DEFAULT_PATH[role];
  }
  return '/admin/home';
}

export function isTeacherAllowedPath(pathname: string): boolean {
  return isPathAllowedForRole(pathname, 'TEACHER');
}

export function isPathAllowedForRole(pathname: string, role?: AdminRole | string | null): boolean {
  if (!isKnownAdminRole(role)) return false;

  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/admin' || normalized === '/') {
    return true;
  }

  // Legacy route aliases
  if (normalized === '/admin/activity' || normalized.startsWith('/admin/activity/')) {
    return ROLE_ALLOWED_TABS[role].has('audit-logs');
  }
  if (normalized === '/admin/submissions' || normalized.startsWith('/admin/submissions/')) {
    return ROLE_ALLOWED_TABS[role].has('moderation');
  }

  const matchedTab = KNOWN_PATH_TABS.find(
    (tab) => normalized === `/admin/${tab}` || normalized.startsWith(`/admin/${tab}/`),
  );

  if (!matchedTab) return false;
  return ROLE_ALLOWED_TABS[role].has(matchedTab);
}

export function isTabAllowedForRole(tab: AdminTab, role?: AdminRole | string | null): boolean {
  if (!isKnownAdminRole(role)) return false;
  return ROLE_ALLOWED_TABS[role].has(tab);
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
