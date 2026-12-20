import type { AutomationTrigger } from '@prisma/client';
import { emailEnabled } from '../../infrastructure/email';
import { NotFoundError, UpstreamError } from '../../utils/appError';
import { logger } from '../../utils/logger';
import { getBrevoQuota, getEmailProviderStatus, sendEmail } from './email.adapter';
import * as repo from './email.repository';
import type { CreateEmailAutomationInput } from './email.types';

export { emailEnabled };

export interface StudentEmailTarget {
  id: string;
  name: string;
  rollNo: string;
  email: string | null;
  branch?: string | null;
  year?: number | null;
  section?: string | null;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function interpolate(
  template: string,
  vars: Record<string, string>,
  escapeValues: boolean,
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, rawKey: string) => {
    const key = rawKey.toLowerCase();
    const val = vars[key] ?? '';
    return escapeValues ? escapeHtml(val) : val;
  });
}

export function renderEmailTemplate(
  subjectTemplate: string,
  bodyTemplate: string,
  vars: Record<string, string>,
): { subject: string; html: string; text: string } {
  const subject = interpolate(subjectTemplate, vars, false).trim();
  const isHtmlBody = /<[a-z][\s\S]*>/i.test(bodyTemplate);

  const text = isHtmlBody
    ? interpolate(bodyTemplate, vars, false)
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/p>/gi, '\n\n')
        .replace(/<[^>]+>/g, '')
        .trim()
    : interpolate(bodyTemplate, vars, false);

  const htmlInner = isHtmlBody
    ? interpolate(bodyTemplate, vars, true)
    : interpolate(bodyTemplate, vars, true).replace(/\r?\n/g, '<br />');

  const html = /<html[\s>]/i.test(htmlInner)
    ? htmlInner
    : `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:14px;line-height:1.6;color:#111827;max-width:600px;margin:0 auto;padding:24px">${htmlInner}</div>`;

  return { subject, html, text };
}

function buildStudentVars(
  student: StudentEmailTarget,
  extra?: Record<string, string | undefined>,
): Record<string, string> {
  const vars: Record<string, string> = {
    student_name: student.name || 'Student',
    roll_no: student.rollNo || '',
    department: student.branch || 'IT',
    year: student.year != null ? String(student.year) : '',
    section: student.section || '',
  };
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined) {
        vars[key.toLowerCase()] = value;
      }
    }
  }
  return vars;
}

function matchesTarget(
  automation: { targetAll: boolean; targetYear: number | null; targetSection: string | null },
  student: StudentEmailTarget,
): boolean {
  if (automation.targetAll) return true;
  if (automation.targetYear != null && student.year !== automation.targetYear) return false;
  if (
    automation.targetSection &&
    (student.section || '').toLowerCase() !== automation.targetSection.toLowerCase()
  ) {
    return false;
  }
  return true;
}

export function getEmailStatus() {
  return getEmailProviderStatus();
}

export async function getEmailQuota() {
  const provider = getEmailProviderStatus();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [usage, brevo] = await Promise.all([
    repo.countEmailsSentSince(startOfDay),
    getBrevoQuota(),
  ]);

  return {
    dailyLimit: provider.dailyLimit,
    sentToday: usage.totalSent,
    automationSentToday: usage.automationSent,
    transactionalSentToday: usage.logSent,
    remainingEstimate: Math.max(0, provider.dailyLimit - usage.totalSent),
    checkedAt: new Date().toISOString(),
    provider: provider.primary,
    fallback: provider.fallback,
    brevo,
  };
}

export async function getEmailAutomations() {
  let automations = await repo.findEmailAutomations();

  if (automations.length === 0) {
    const t1 = await repo.createEmailTemplateRecord({
      name: 'Welcome & Profile Setup Confirmation',
      subject: 'Welcome to ELITE Student Portal, {{student_name}}!',
      body: 'Dear {{student_name}},\n\nYour ELITE profile has been created. Please complete your skills, projects, and achievements.\n\nDept of IT, SASI.',
      variables: ['{{student_name}}', '{{roll_no}}', '{{department}}'],
      status: 'ACTIVE',
    });
    const t2 = await repo.createEmailTemplateRecord({
      name: 'Event Registration Confirmed',
      subject: 'Your registration for {{event_name}} is confirmed!',
      body: 'Hello {{student_name}},\n\nYou are confirmed for {{event_name}}. Venue and timings will be broadcasted prior to kickoff.\n\nBest of luck,\nELITE Committee.',
      variables: ['{{student_name}}', '{{event_name}}'],
      status: 'ACTIVE',
    });
    const t3 = await repo.createEmailTemplateRecord({
      name: 'Content Approval Notice',
      subject: 'Your submission has been approved',
      body: 'Hello {{student_name}},\n\nYour recent submission has passed faculty review and is now live on your profile.',
      variables: ['{{student_name}}'],
      status: 'ACTIVE',
    });

    await repo.createEmailAutomationRecord({
      name: 'New Student Onboarding Dispatch',
      trigger: 'STUDENT_REGISTERED',
      description: 'Dispatches instant welcome guidelines on first SSO login',
      status: 'ACTIVE',
      template: { connect: { id: t1.id } },
      targetAll: true,
    });
    await repo.createEmailAutomationRecord({
      name: 'Event Participation Pass',
      trigger: 'EVENT_REGISTERED',
      description: 'Sends confirmed team/solo ticket upon registration confirmation',
      status: 'ACTIVE',
      template: { connect: { id: t2.id } },
      targetAll: true,
    });
    await repo.createEmailAutomationRecord({
      name: 'Portfolio Verification Alert',
      trigger: 'CONTENT_APPROVED',
      description: 'Notifies student when project or achievement passes moderation',
      status: 'ACTIVE',
      template: { connect: { id: t3.id } },
      targetAll: true,
    });

    automations = await repo.findEmailAutomations();
  }

  return { automations, provider: getEmailProviderStatus() };
}

export async function createEmailAutomation(input: CreateEmailAutomationInput) {
  const { name, trigger, description, templateId, targetYear, targetSection, targetAll } = input;
  const template = await repo.findEmailTemplateById(templateId);
  if (!template) {
    throw new NotFoundError('Email template not found');
  }

  const parsedYear =
    targetYear === null || targetYear === undefined || targetYear === ''
      ? null
      : parseInt(String(targetYear), 10);

  return repo.createEmailAutomationRecord({
    name,
    trigger: trigger as AutomationTrigger,
    description: description ?? null,
    template: { connect: { id: templateId } },
    targetYear: parsedYear != null && Number.isFinite(parsedYear) ? parsedYear : null,
    targetSection: targetSection || null,
    targetAll: targetAll !== undefined ? Boolean(targetAll) : true,
    status: 'ACTIVE',
  });
}

export async function toggleEmailAutomation(id: string) {
  const current = await repo.findEmailAutomationById(id);
  if (!current) {
    return { notFound: true as const };
  }
  const nextStatus = current.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
  const updated = await repo.updateEmailAutomationRecord(id, {
    status: nextStatus,
  });
  return { updated };
}

const BATCH_CONCURRENCY = 5;

export async function runEmailAutomation(id: string) {
  const auto = await repo.findEmailAutomationById(id);
  if (!auto) {
    return { notFound: true as const };
  }

  const provider = getEmailProviderStatus();
  if (!provider.enabled) {
    throw new UpstreamError('Email provider is not configured.', 503);
  }

  const recipients = await repo.findTargetStudents({
    targetAll: auto.targetAll,
    targetYear: auto.targetYear,
    targetSection: auto.targetSection,
  });

  let sentCount = 0;
  let failedCount = 0;
  let firstError: string | null = null;

  for (let i = 0; i < recipients.length; i += BATCH_CONCURRENCY) {
    const chunk = recipients.slice(i, i + BATCH_CONCURRENCY);
    const results = await Promise.allSettled(
      chunk.map(async (student) => {
        if (!student.email) {
          throw new Error('Missing student email');
        }
        const rendered = renderEmailTemplate(
          auto.template.subject,
          auto.template.body,
          buildStudentVars(student),
        );
        await sendEmail({
          to: student.email,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
          ...(auto.template.fromAddress ? { from: auto.template.fromAddress } : {}),
        });
      }),
    );

    for (const outcome of results) {
      if (outcome.status === 'fulfilled') {
        sentCount += 1;
      } else {
        failedCount += 1;
        if (!firstError) {
          firstError = String(outcome.reason).slice(0, 300);
        }
        logger.warn('[EmailAutomation] recipient send failed', {
          automationId: auto.id,
          err: String(outcome.reason),
        });
      }
    }
  }

  const recipientCount = recipients.length;
  const status =
    recipientCount === 0
      ? 'success'
      : failedCount === 0
        ? 'success'
        : sentCount > 0
          ? 'partial'
          : 'failed';

  const errorMessage =
    recipientCount === 0
      ? 'No eligible recipients with an email address.'
      : firstError;

  const run = await repo.createEmailAutomationRunRecord({
    automation: { connect: { id: auto.id } },
    recipientCount,
    sentCount,
    failedCount,
    status,
    errorMessage,
  });

  await repo.updateEmailAutomationRecord(auto.id, {
    lastRunAt: new Date(),
  });

  return {
    auto,
    studentCount: recipientCount,
    sentCount,
    failedCount,
    run,
  };
}

/**
 * Non-fatal event-driven dispatcher for active EmailAutomation rules.
 * Logs warnings instead of throwing so primary user/admin actions never fail on email errors.
 */
export async function dispatchEmailTrigger(
  trigger: AutomationTrigger,
  student: StudentEmailTarget,
  extraVars?: Record<string, string | undefined>,
): Promise<void> {
  try {
    if (!student.email || !getEmailProviderStatus().enabled) {
      return;
    }

    const automations = await repo.findActiveAutomationsByTrigger(trigger);
    if (automations.length === 0) {
      return;
    }

    for (const auto of automations) {
      if (!matchesTarget(auto, student)) {
        continue;
      }

      const rendered = renderEmailTemplate(
        auto.template.subject,
        auto.template.body,
        buildStudentVars(student, extraVars),
      );

      let sentCount = 0;
      let failedCount = 0;
      let errorMessage: string | null = null;

      try {
        await sendEmail({
          to: student.email,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
          ...(auto.template.fromAddress ? { from: auto.template.fromAddress } : {}),
        });
        sentCount = 1;
      } catch (err: unknown) {
        failedCount = 1;
        errorMessage = String(err).slice(0, 300);
        logger.warn('[EmailAutomation] trigger dispatch failed', {
          trigger,
          automationId: auto.id,
          studentId: student.id,
          err: errorMessage,
        });
      }

      await repo.createEmailAutomationRunRecord({
        automation: { connect: { id: auto.id } },
        recipientCount: 1,
        sentCount,
        failedCount,
        status: failedCount === 0 ? 'success' : 'failed',
        errorMessage,
      });

      await repo.updateEmailAutomationRecord(auto.id, {
        lastRunAt: new Date(),
      });
    }
  } catch (err: unknown) {
    logger.warn('[EmailAutomation] dispatchEmailTrigger error', {
      trigger,
      studentId: student.id,
      err: String(err),
    });
  }
}

export async function getEmailHistory() {
  const [automationRuns, emailLogs] = await repo.getEmailHistoryRecords();
  return {
    automationRuns,
    emailLogs,
    provider: getEmailProviderStatus(),
  };
}

export async function getEmailTemplates() {
  const templates = await repo.findAllEmailTemplates();
  return { templates };
}
