import { prisma } from '../../infrastructure/prisma';
import type { AutomationTrigger, Prisma } from '@prisma/client';

export interface TargetFilter {
  targetAll: boolean;
  targetYear?: number | null;
  targetSection?: string | null;
}

export async function findEmailAutomations() {
  return prisma.emailAutomation.findMany({
    include: {
      template: true,
      history: { take: 5, orderBy: { runAt: 'desc' } },
    },
    orderBy: { createdAt: 'asc' },
  });
}

export async function findActiveAutomationsByTrigger(trigger: AutomationTrigger) {
  return prisma.emailAutomation.findMany({
    where: {
      trigger,
      status: 'ACTIVE',
    },
    include: { template: true },
    orderBy: { createdAt: 'asc' },
  });
}

export async function createEmailTemplateRecord(data: Prisma.EmailTemplateCreateInput) {
  return prisma.emailTemplate.create({ data });
}

export async function findEmailTemplateById(id: string) {
  return prisma.emailTemplate.findUnique({ where: { id } });
}

export async function createEmailAutomationRecord(data: Prisma.EmailAutomationCreateInput) {
  return prisma.emailAutomation.create({
    data,
    include: { template: true },
  });
}

export async function findEmailAutomationById(id: string) {
  return prisma.emailAutomation.findUnique({
    where: { id },
    include: { template: true },
  });
}

export async function updateEmailAutomationRecord(
  id: string,
  data: Prisma.EmailAutomationUpdateInput
) {
  return prisma.emailAutomation.update({
    where: { id },
    data,
    include: { template: true },
  });
}

export async function findTargetStudents(filter: TargetFilter) {
  const where: Prisma.StudentWhereInput = {
    status: 'ACTIVE',
    email: { not: null },
  };

  if (!filter.targetAll) {
    if (filter.targetYear != null) {
      where.year = filter.targetYear;
    }
    if (filter.targetSection) {
      where.section = filter.targetSection;
    }
  }

  return prisma.student.findMany({
    where,
    select: {
      id: true,
      name: true,
      rollNo: true,
      email: true,
      branch: true,
      year: true,
      section: true,
    },
    orderBy: { rollNo: 'asc' },
  });
}

export async function createEmailAutomationRunRecord(data: Prisma.EmailAutomationRunCreateInput) {
  return prisma.emailAutomationRun.create({ data });
}

export async function getEmailHistoryRecords() {
  return Promise.all([
    prisma.emailAutomationRun.findMany({
      take: 50,
      orderBy: { runAt: 'desc' },
      include: { automation: { include: { template: true } } },
    }),
    prisma.emailLog.findMany({
      take: 50,
      orderBy: { sentAt: 'desc' },
      include: { event: { select: { id: true, name: true, slug: true } } },
    }),
  ]);
}

export async function findAllEmailTemplates() {
  return prisma.emailTemplate.findMany({
    orderBy: { createdAt: 'desc' },
  });
}

export async function countEmailsSentSince(since: Date): Promise<{
  automationSent: number;
  logSent: number;
  totalSent: number;
}> {
  const [runsAgg, logSent] = await Promise.all([
    prisma.emailAutomationRun.aggregate({
      where: { runAt: { gte: since } },
      _sum: { sentCount: true },
    }),
    prisma.emailLog.count({
      where: {
        sentAt: { gte: since },
        status: 'sent',
      },
    }),
  ]);
  const automationSent = runsAgg._sum.sentCount ?? 0;
  return {
    automationSent,
    logSent,
    totalSent: automationSent + logSent,
  };
}
