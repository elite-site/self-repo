import { prisma } from '../../infrastructure/prisma';

export async function findAdminUserForLogin(cleanUsername: string, lowerUsername: string) {
  return prisma.adminUser.findFirst({
    where: {
      OR: [
        { username: cleanUsername },
        { username: { equals: cleanUsername, mode: 'insensitive' } },
        { email: lowerUsername },
        { email: { equals: lowerUsername, mode: 'insensitive' } },
      ],
    },
  });
}

export async function findAdminUserWithRoles(id: string) {
  return prisma.adminUser.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      username: true,
      role: true,
      assignedYear: true,
      assignedSection: true,
      createdAt: true,
      roleAssignments: {
        include: {
          role: {
            include: { permissions: true },
          },
        },
      },
    },
  });
}

export async function findStudentByEmailForAuth(email: string) {
  return prisma.student.findUnique({
    where: { email },
    select: { id: true, rollNo: true, name: true, email: true },
  });
}

export async function findAdminByEmailForSso(email: string) {
  return prisma.adminUser.findFirst({
    where: {
      email: { equals: email.trim().toLowerCase(), mode: 'insensitive' },
    },
    select: {
      id: true,
      email: true,
      username: true,
      role: true,
    },
  });
}
