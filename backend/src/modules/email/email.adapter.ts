import { Resend } from 'resend';
import { env } from '../../config/env';
import { logger } from '../../utils/logger';
import { UpstreamError } from '../../utils/appError';

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

export interface ResendSendInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    content: Buffer | string;
    filename: string;
    contentType?: string;
  }>;
}

/** Send one transactional email through Resend (ARCH-7: single email adapter). */
export async function sendEmail(input: ResendSendInput) {
  if (!resend) {
    throw new UpstreamError('Email provider is not configured.', 503);
  }

  try {
    const result = await resend.emails.send({
      from: env.EMAIL_FROM_ADDRESS,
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
  } catch (err: unknown) {
    logger.error('[Resend] send threw', { err, to: input.to, subject: input.subject });
    throw new UpstreamError('Failed to send email.', 502, String(err));
  }
}
