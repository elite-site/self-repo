import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import * as adminRepo from '../admin.repository';
import { ConflictError, NotFoundError } from '../../../utils/appError';
import { ActivityService } from './activity.service';
import type { CreateAdminInput, UpdateAdminInput } from '../admin.schemas';
import { ADMIN_ROLES, type AdminJwtPayload, type AdminRole } from '../../../middleware/auth';
import { clearAdminRoleGuardCache } from '../../../middleware/adminRoleGuard';

const BCRYPT_ROUNDS = 12;

function sanitizeAdminUser<T extends Record<string, unknown>>(admin: T): Omit<T, 'passwordHash'> {
  if (admin && typeof admin === 'object' && 'passwordHash' in admin) {
    const { passwordHash: _omitted, ...safe } = admin;
    return safe;
  }
  return admin;
}

function isUniqueConstraintError(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: string }).code === 'P2002');
}

function formatActorLabel(actor?: AdminJwtPayload): string {
  return actor?.username || actor?.email || actor?.userId || 'SUPER_ADMIN';
}

export async function listRoles() {
  return adminRepo.findAllRoles();
}

export async function createRole(name: string, description?: string) {
  return adminRepo.createRole(name, description);
}

export async function updateRole(id: string, description?: string) {
  return adminRepo.updateRole(id, description);
}

export async function deleteRole(id: string) {
  return adminRepo.deleteRole(id);
}

export async function assignRole(adminId: string, roleId: string, actor?: AdminJwtPayload) {
  const [admin, role] = await Promise.all([
    adminRepo.findAdminAccountById(adminId),
    adminRepo.findRoleById(roleId),
  ]);
  if (!admin) {
    throw new NotFoundError('Admin user not found');
  }
  if (!role) {
    throw new NotFoundError('Role not found');
  }

  const isBuiltInRole = (ADMIN_ROLES as readonly string[]).includes(role.name);
  if (actor?.userId && actor.userId === adminId && isBuiltInRole && admin.role !== role.name) {
    throw new ConflictError('You cannot change your own role.');
  }
  if (isBuiltInRole && admin.role === 'SUPER_ADMIN' && role.name !== 'SUPER_ADMIN') {
    const superCount = await adminRepo.countSuperAdmins();
    if (superCount <= 1) {
      throw new ConflictError('Cannot demote the last SUPER_ADMIN account.');
    }
  }

  const assignment = await adminRepo.createRoleAssignment(adminId, roleId);

  if (isBuiltInRole && admin.role !== role.name) {
    await adminRepo.updateAdminUser(adminId, { role: role.name as AdminRole });
    clearAdminRoleGuardCache();
  }

  await ActivityService.log({
    category: 'ROLES',
    action: 'ADMIN_ROLE_ASSIGNED',
    details: `Assigned role "${role.name}" to admin "${admin.username || admin.email || adminId}" by ${formatActorLabel(actor)}`,
    userEmail: actor?.email,
    applicantName: actor?.username,
    status: 'SUCCESS',
  });

  return assignment;
}

export async function listPermissions(roleId?: string) {
  if (roleId) return adminRepo.findRolePermissions(roleId);
  return [];
}

export async function listAdmins() {
  return adminRepo.findAllAdminUsers();
}

function deriveUsernameFromEmail(email: string): string {
  const local = (email.split('@')[0] || 'admin')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  const base = local.length >= 3 ? local : `${local || 'admin'}.sub`;
  return base.slice(0, 64);
}

export async function createAdmin(input: CreateAdminInput, actor?: AdminJwtPayload) {
  const username = input.username?.trim() || deriveUsernameFromEmail(input.email);
  const duplicate = await adminRepo.findAdminByUsernameOrEmail(username, input.email);
  if (duplicate) {
    throw new ConflictError('An admin account with this username or email already exists.');
  }

  // Google-only sub-admin accounts have no user-facing password; store an unusable random hash.
  const rawPassword = input.password && input.password.length > 0
    ? input.password
    : crypto.randomBytes(32).toString('hex');
  const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);

  let created;
  try {
    created = await adminRepo.createAdminUser({
      username,
      email: input.email,
      passwordHash,
      role: input.role,
      assignedYear: input.assignedYear ?? null,
      assignedSection: input.assignedSection ?? null,
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new ConflictError('An admin account with this username or email already exists.');
    }
    throw err;
  }

  await ActivityService.log({
    category: 'ROLES',
    action: 'ADMIN_ACCOUNT_CREATED',
    details: `Created ${input.role} account "${username}" (${input.email}) by ${formatActorLabel(actor)}`,
    userEmail: actor?.email,
    applicantName: actor?.username,
    status: 'SUCCESS',
  });

  return sanitizeAdminUser(created as Record<string, unknown>);
}

export async function updateAdmin(id: string, input: UpdateAdminInput, actor?: AdminJwtPayload) {
  const existing = await adminRepo.findAdminAccountById(id);
  if (!existing) {
    throw new NotFoundError('Admin user not found');
  }

  if (input.username || input.email) {
    const duplicate = await adminRepo.findAdminByUsernameOrEmail(input.username, input.email, id);
    if (duplicate) {
      throw new ConflictError('An admin account with this username or email already exists.');
    }
  }

  const updateData: Partial<{
    username: string;
    email: string;
    passwordHash: string;
    role: AdminRole;
    assignedYear: number | null;
    assignedSection: string | null;
  }> = {};

  if (input.username !== undefined) updateData.username = input.username;
  if (input.email !== undefined) updateData.email = input.email;
  if (input.role !== undefined) updateData.role = input.role;
  if (input.assignedYear !== undefined) updateData.assignedYear = input.assignedYear;
  if (input.assignedSection !== undefined) updateData.assignedSection = input.assignedSection;
  if (input.password !== undefined) {
    updateData.passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  }

  if (actor?.userId && actor.userId === id && input.role !== undefined && input.role !== existing.role) {
    throw new ConflictError('You cannot change your own role.');
  }

  if (input.role !== undefined && existing.role === 'SUPER_ADMIN' && input.role !== 'SUPER_ADMIN') {
    const superCount = await adminRepo.countSuperAdmins();
    if (superCount <= 1) {
      throw new ConflictError('Cannot demote the last SUPER_ADMIN account.');
    }
  }

  let updated;
  try {
    updated = await adminRepo.updateAdminUser(id, updateData);
    clearAdminRoleGuardCache();
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new ConflictError('An admin account with this username or email already exists.');
    }
    throw err;
  }

  await ActivityService.log({
    category: 'ROLES',
    action: 'ADMIN_ACCOUNT_UPDATED',
    details: `Updated admin account ${id} by ${formatActorLabel(actor)}`,
    userEmail: actor?.email,
    applicantName: actor?.username,
    status: 'SUCCESS',
  });

  return sanitizeAdminUser(updated as Record<string, unknown>);
}

export async function deleteAdmin(id: string, actor?: AdminJwtPayload) {
  const existing = await adminRepo.findAdminAccountById(id);
  if (!existing) {
    throw new NotFoundError('Admin user not found');
  }

  if (actor?.userId && actor.userId === id) {
    throw new ConflictError('You cannot delete your own admin account.');
  }

  if (existing.role === 'SUPER_ADMIN') {
    const superCount = await adminRepo.countSuperAdmins();
    if (superCount <= 1) {
      throw new ConflictError('Cannot delete the last SUPER_ADMIN account.');
    }
  }

  const deleted = await adminRepo.deleteAdminUser(id);
  clearAdminRoleGuardCache();

  await ActivityService.log({
    category: 'ROLES',
    action: 'ADMIN_ACCOUNT_DELETED',
    details: `Deleted admin account "${existing.username || id}" by ${formatActorLabel(actor)}`,
    userEmail: actor?.email,
    applicantName: actor?.username,
    status: 'SUCCESS',
  });

  return sanitizeAdminUser(deleted as Record<string, unknown>);
}
