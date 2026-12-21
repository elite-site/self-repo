import { prisma } from '../../../infrastructure/prisma';
import type { AdminRole } from '../../../middleware/auth';

const SAFE_ADMIN_SELECT = {
  id: true,
  username: true,
  email: true,
  role: true,
  assignedYear: true,
  assignedSection: true,
  createdAt: true,
} as const;

export async function findAllRoles() {
  return prisma.role.findMany({
    include: {
      permissions: true,
      assignments: { include: { admin: { select: { id: true, username: true, email: true, role: true } } } },
    },
  });
}

export async function findRoleById(id: string) {
  return prisma.role.findUnique({
    where: { id },
    include: {
      permissions: true,
    },
  });
}

export async function findAdminUserById(id: string) {
  return prisma.adminUser.findUnique({
    where: { id },
    select: { id: true },
  });
}

export async function createRoleAssignment(adminId: string, roleId: string) {
  return prisma.roleAssignment.create({
    data: { adminId, roleId },
    select: {
      adminId: true,
      roleId: true,
      assignedAt: true,
      admin: { select: { id: true, username: true, email: true } },
      role: { select: { id: true, name: true } },
    },
  });
}

export async function createRole(name: string, description?: string) {
  return prisma.role.create({
    data: {
      name,
      description,
      isSystem: false,
    },
  });
}

export async function updateRole(id: string, description?: string) {
  return prisma.role.update({
    where: { id },
    data: { description },
  });
}

export async function deleteRole(id: string) {
  return prisma.role.delete({ where: { id } });
}

export async function findRolePermissions(roleId: string) {
  return prisma.rolePermission.findMany({
    where: { roleId },
  });
}

export async function findAllAdminUsers() {
  return prisma.adminUser.findMany({
    select: SAFE_ADMIN_SELECT,
    orderBy: { createdAt: 'desc' },
  });
}

export async function findAdminAccountById(id: string) {
  return prisma.adminUser.findUnique({
    where: { id },
    select: SAFE_ADMIN_SELECT,
  });
}

export async function findAdminByUsernameOrEmail(
  username?: string,
  email?: string,
  excludeId?: string,
) {
  const filters: Array<Record<string, unknown>> = [];
  if (username) {
    filters.push({ username: { equals: username, mode: 'insensitive' } });
  }
  if (email) {
    filters.push({ email: { equals: email, mode: 'insensitive' } });
  }
  if (filters.length === 0) return null;

  return prisma.adminUser.findFirst({
    where: {
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
      OR: filters,
    },
    select: SAFE_ADMIN_SELECT,
  });
}

export async function createAdminUser(data: {
  username: string;
  email: string;
  passwordHash: string;
  role: AdminRole;
  assignedYear?: number | null;
  assignedSection?: string | null;
}) {
  return prisma.adminUser.create({
    data,
    select: SAFE_ADMIN_SELECT,
  });
}

export async function updateAdminUser(
  id: string,
  data: Partial<{
    username: string;
    email: string;
    passwordHash: string;
    role: AdminRole;
    assignedYear: number | null;
    assignedSection: string | null;
  }>,
) {
  return prisma.adminUser.update({
    where: { id },
    data,
    select: SAFE_ADMIN_SELECT,
  });
}

export async function deleteAdminUser(id: string) {
  return prisma.adminUser.delete({
    where: { id },
    select: SAFE_ADMIN_SELECT,
  });
}

export async function countSuperAdmins(): Promise<number> {
  return prisma.adminUser.count({ where: { role: 'SUPER_ADMIN' } });
}
