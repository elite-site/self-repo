import { Resend } from 'resend';
import { env } from '../../config/env';
import { logger } from '../../utils/logger';
import { UpstreamError } from '../../utils/appError';

export interface EmailSendInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  from?: string;
  attachments?: Array<{
    content: Buffer | string;
    filename: string;
    contentType?: string;
  }>;
}

export type ResendSendInput = EmailSendInput;

export interface EmailProviderStatus {
  enabled: boolean;
  primary: 'brevo' | 'resend' | null;
  fallback: 'resend' | null;
  from: string;
  ratePerMinute: number;
  retentionDays: number;
  dailyLimit: number;
}

export interface BrevoQuotaResult {
  configured: boolean;
  credits: number | null;
  planType: string | null;
  error: string | null;
}

const EMAIL_FETCH_TIMEOUT_MS = 10_000;
export const BREVO_FREE_DAILY_LIMIT = 300;

export function getEmailProviderStatus(): EmailProviderStatus {
  const hasBrevo = Boolean(env.BREVO_API_KEY);
  const hasResend = Boolean(env.RESEND_API_KEY);
  const from = env.MAIL_FROM || env.EMAIL_FROM_ADDRESS || env.RESEND_FROM || '';
  const enabled = Boolean((hasBrevo || hasResend) && from);

  return {
    enabled,
    primary: hasBrevo ? 'brevo' : hasResend ? 'resend' : null,
    fallback: hasBrevo && hasResend ? 'resend' : null,
    from,
    ratePerMinute: env.MAIL_RATE_PER_MINUTE || 30,
    retentionDays: 60,
    dailyLimit: BREVO_FREE_DAILY_LIMIT,
  };
}

/** Query Brevo's /v3/account endpoint for live remaining transactional email credits. */
export async function getBrevoQuota(): Promise<BrevoQuotaResult> {
  if (!env.BREVO_API_KEY) {
    return { configured: false, credits: null, planType: null, error: null };
  }

  try {
    const response = await fetch('https://api.brevo.com/v3/account', {
      method: 'GET',
      headers: {
        accept: 'application/json',
        'api-key': env.BREVO_API_KEY,
      },
      signal: AbortSignal.timeout(EMAIL_FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        configured: true,
        credits: null,
        planType: null,
        error: `Brevo API (${response.status}): ${errText.slice(0, 120) || 'Unable to fetch quota'}`,
      };
    }

    const data = (await response.json().catch(() => ({}))) as {
      plan?: Array<{ type?: string; creditsType?: string; credits?: number }>;
    };

    const sendPlan =
      data.plan?.find((p) => p.creditsType === 'sendLimit') ||
      data.plan?.find((p) => typeof p.credits === 'number') ||
      data.plan?.[0];

    return {
      configured: true,
      credits: typeof sendPlan?.credits === 'number' ? sendPlan.credits : null,
      planType: sendPlan?.type ?? null,
      error: null,
    };
  } catch (err: unknown) {
    logger.warn('[Brevo] quota check failed', { err: String(err) });
    return {
      configured: true,
      credits: null,
      planType: null,
      error: 'Could not reach Brevo API to check credits.',
    };
  }
}

function parseSender(fromHeader: string): { name: string; email: string } {
  const match = fromHeader.match(/^\s*"?([^"<]*)"?\s*<([^>]+)>\s*$/);
  if (match) {
    return {
      name: match[1].trim() || 'ELITE Portal',
      email: match[2].trim(),
    };
  }
  const trimmed = fromHeader.trim();
  return {
    name: 'ELITE Portal',
    email: trimmed.includes('@') ? trimmed : 'elite@sasi.ac.in',
  };
}

async function sendViaBrevo(input: EmailSendInput): Promise<{ id?: string }> {
  const sender = parseSender(input.from || env.MAIL_FROM || env.EMAIL_FROM_ADDRESS);
  const payload: Record<string, unknown> = {
    sender,
    to: [{ email: input.to }],
    subject: input.subject,
    htmlContent: input.html,
    ...(input.text ? { textContent: input.text } : {}),
  };

  if (input.attachments && input.attachments.length > 0) {
    payload.attachment = input.attachments.map((a) => ({
      name: a.filename,
      content: Buffer.isBuffer(a.content)
        ? a.content.toString('base64')
        : Buffer.from(a.content).toString('base64'),
    }));
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': env.BREVO_API_KEY,
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(EMAIL_FETCH_TIMEOUT_MS),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Brevo HTTP API (${response.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await response.json().catch(() => ({}))) as { messageId?: string };
  return { id: data.messageId };
}

async function sendViaResend(input: EmailSendInput) {
  const resend = new Resend(env.RESEND_API_KEY);
  const from = input.from || env.RESEND_FROM || env.MAIL_FROM || env.EMAIL_FROM_ADDRESS;

  const result = await resend.emails.send({
    from,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
    attachments: input.attachments,
  });

  if (result.error) {
    logger.error('[Resend] send returned error', {
      error: result.error,
      to: input.to,
      subject: input.subject,
    });
    throw new UpstreamError('Failed to send email.', 502);
  }

  return result.data;
}

/** Send one transactional email through Brevo HTTP API or Resend (ARCH-7: single email adapter). */
export async function sendEmail(input: EmailSendInput) {
  const hasBrevo = Boolean(env.BREVO_API_KEY);
  const hasResend = Boolean(env.RESEND_API_KEY);

  if (!hasBrevo && !hasResend) {
    throw new UpstreamError('Email provider is not configured.', 503);
  }

  if (hasBrevo) {
    try {
      return await sendViaBrevo(input);
    } catch (err: unknown) {
      logger.warn('[Brevo] send failed', { err: String(err), to: input.to, subject: input.subject });
      if (!hasResend) {
        throw new UpstreamError('Failed to send email.', 502, String(err));
      }
    }
  }

  try {
    return await sendViaResend(input);
  } catch (err: unknown) {
    if (err instanceof UpstreamError) throw err;
    logger.error('[Resend] send threw', { err, to: input.to, subject: input.subject });
    throw new UpstreamError('Failed to send email.', 502, String(err));
  }
}
