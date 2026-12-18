import { env } from '../config/env';

export const emailEnabled = Boolean(
  (env.BREVO_API_KEY || env.RESEND_API_KEY) &&
    (env.MAIL_FROM || env.EMAIL_FROM_ADDRESS || env.RESEND_FROM),
);
