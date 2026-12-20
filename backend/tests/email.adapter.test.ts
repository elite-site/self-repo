import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const resendSendMock = vi.fn();

vi.mock('resend', () => ({
  Resend: class MockResend {
    emails = {
      send: resendSendMock,
    };
  },
}));

import { env } from '../src/config/env';
import {
  getBrevoQuota,
  getEmailProviderStatus,
  sendEmail,
} from '../src/modules/email/email.adapter';

describe('email.adapter: Brevo + Resend dispatch', () => {
  const originalEnv = {
    BREVO_API_KEY: env.BREVO_API_KEY,
    RESEND_API_KEY: env.RESEND_API_KEY,
    RESEND_FROM: env.RESEND_FROM,
    MAIL_FROM: env.MAIL_FROM,
    EMAIL_FROM_ADDRESS: env.EMAIL_FROM_ADDRESS,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    env.BREVO_API_KEY = '';
    env.RESEND_API_KEY = '';
    env.RESEND_FROM = '';
    env.MAIL_FROM = 'Self Introduction <elite@sasi.ac.in>';
    env.EMAIL_FROM_ADDRESS = 'Self Introduction <elite@sasi.ac.in>';
  });

  afterEach(() => {
    Object.assign(env, originalEnv);
    vi.unstubAllGlobals();
  });

  it('throws 503 UpstreamError when neither Brevo nor Resend is configured', async () => {
    await expect(
      sendEmail({ to: 'student@sasi.ac.in', subject: 'Hi', html: '<p>Hi</p>' }),
    ).rejects.toMatchObject({ status: 503 });
  });

  it('dispatches via Brevo HTTP API when BREVO_API_KEY is set', async () => {
    env.BREVO_API_KEY = 'xkeysib-test-key';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messageId: 'brevo-msg-1' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await sendEmail({
      to: 'student@sasi.ac.in',
      subject: 'Welcome',
      html: '<p>Hello</p>',
      attachments: [{ filename: 'resume.pdf', content: Buffer.from('%PDF-1.4') }],
    });

    expect(res).toEqual({ id: 'brevo-msg-1' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.brevo.com/v3/smtp/email',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'api-key': 'xkeysib-test-key' }),
      }),
    );
    expect(resendSendMock).not.toHaveBeenCalled();
  });

  it('falls back to Resend when Brevo fails and RESEND_API_KEY is configured', async () => {
    env.BREVO_API_KEY = 'xkeysib-test-key';
    env.RESEND_API_KEY = 're_test_key';
    env.RESEND_FROM = 'onboarding@resend.dev';

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => 'unauthorized',
      }),
    );
    resendSendMock.mockResolvedValue({ data: { id: 'resend-msg-2' }, error: null });

    const res = await sendEmail({
      to: 'student@sasi.ac.in',
      subject: 'Fallback',
      html: '<p>Hello</p>',
    });

    expect(res).toEqual({ id: 'resend-msg-2' });
    expect(resendSendMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'onboarding@resend.dev',
        to: 'student@sasi.ac.in',
      }),
    );
  });

  it('passes an AbortSignal timeout and custom from header to Brevo', async () => {
    env.BREVO_API_KEY = 'xkeysib-test-key';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messageId: 'brevo-msg-2' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await sendEmail({
      to: 'student@sasi.ac.in',
      subject: 'Custom Sender',
      html: '<p>Hi</p>',
      from: 'Custom Dept <dept@sasi.ac.in>',
    });

    const callInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(callInit.signal).toBeDefined();
    expect(JSON.parse(callInit.body as string).sender).toEqual({
      name: 'Custom Dept',
      email: 'dept@sasi.ac.in',
    });
  });

  it('reports provider status accurately for Brevo, Resend, and unconfigured states', () => {
    expect(getEmailProviderStatus()).toMatchObject({
      enabled: false,
      primary: null,
      fallback: null,
      retentionDays: 60,
    });

    env.BREVO_API_KEY = 'xkeysib-test';
    env.RESEND_API_KEY = 're_test';
    expect(getEmailProviderStatus()).toMatchObject({
      enabled: true,
      primary: 'brevo',
      fallback: 'resend',
    });

    env.BREVO_API_KEY = '';
    expect(getEmailProviderStatus()).toMatchObject({
      enabled: true,
      primary: 'resend',
      fallback: null,
      dailyLimit: 300,
    });
  });

  it('fetches live Brevo remaining credits from /v3/account', async () => {
    env.BREVO_API_KEY = 'xkeysib-test-key';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        plan: [{ type: 'free', creditsType: 'sendLimit', credits: 247 }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const quota = await getBrevoQuota();
    expect(quota).toEqual({
      configured: true,
      credits: 247,
      planType: 'free',
      error: null,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.brevo.com/v3/account',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ 'api-key': 'xkeysib-test-key' }),
      }),
    );
  });

  it('handles unconfigured Brevo key cleanly in getBrevoQuota', async () => {
    const quota = await getBrevoQuota();
    expect(quota).toEqual({
      configured: false,
      credits: null,
      planType: null,
      error: null,
    });
  });
});
