import { describe, it, expect, vi, beforeEach } from 'vitest';

const { sendEmailMock, getEmailProviderStatusMock, getBrevoQuotaMock, repoMock } = vi.hoisted(() => ({
  sendEmailMock: vi.fn(),
  getEmailProviderStatusMock: vi.fn(),
  getBrevoQuotaMock: vi.fn(),
  repoMock: {
    findEmailAutomations: vi.fn(),
    findActiveAutomationsByTrigger: vi.fn(),
    createEmailTemplateRecord: vi.fn(),
    findEmailTemplateById: vi.fn(),
    createEmailAutomationRecord: vi.fn(),
    findEmailAutomationById: vi.fn(),
    updateEmailAutomationRecord: vi.fn(),
    findTargetStudents: vi.fn(),
    createEmailAutomationRunRecord: vi.fn(),
    getEmailHistoryRecords: vi.fn(),
    findAllEmailTemplates: vi.fn(),
    countEmailsSentSince: vi.fn(),
  },
}));

vi.mock('../src/modules/email/email.adapter', () => ({
  sendEmail: sendEmailMock,
  getEmailProviderStatus: getEmailProviderStatusMock,
  getBrevoQuota: getBrevoQuotaMock,
}));

vi.mock('../src/modules/email/email.repository', () => repoMock);

import {
  dispatchEmailTrigger,
  getEmailQuota,
  renderEmailTemplate,
  runEmailAutomation,
} from '../src/modules/email/email.service';
import { createEmailAutomationSchema } from '../src/modules/email/email.schemas';

describe('email.service: rendering, automation runs, and triggers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getEmailProviderStatusMock.mockReturnValue({
      enabled: true,
      primary: 'brevo',
      fallback: null,
      from: 'Portal <portal@example.edu>',
      ratePerMinute: 30,
      retentionDays: 60,
      dailyLimit: 300,
    });
    getBrevoQuotaMock.mockResolvedValue({
      configured: true,
      credits: 210,
      planType: 'free',
      error: null,
    });
  });

  it('renders template variables with HTML escaping for HTML body and raw text for plain text', () => {
    const rendered = renderEmailTemplate(
      'Welcome, {{student_name}}!',
      'Hello {{student_name}}\nRoll: {{roll_no}}',
      { student_name: '<script>alert(1)</script>', roll_no: '22TEST001' },
    );

    expect(rendered.subject).toBe('Welcome, <script>alert(1)</script>!');
    expect(rendered.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(rendered.html).not.toContain('<script>');
    expect(rendered.html).toContain('<br />');
    expect(rendered.text).toBe('Hello <script>alert(1)</script>\nRoll: 22TEST001');
  });

  it('throws 503 when running an automation with no email provider configured', async () => {
    repoMock.findEmailAutomationById.mockResolvedValue({
      id: 'auto-1',
      name: 'Welcome',
      targetAll: true,
      targetYear: null,
      targetSection: null,
      template: { name: 'T1', subject: 'Hi', body: 'Hello', fromAddress: null },
    });
    getEmailProviderStatusMock.mockReturnValue({
      enabled: false,
      primary: null,
      fallback: null,
      from: '',
      ratePerMinute: 30,
      retentionDays: 60,
    });

    await expect(runEmailAutomation('auto-1')).rejects.toMatchObject({ status: 503 });
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it('sends real emails and records partial status when some recipients fail', async () => {
    repoMock.findEmailAutomationById.mockResolvedValue({
      id: 'auto-1',
      name: 'Event Pass',
      targetAll: false,
      targetYear: 3,
      targetSection: 'A',
      template: {
        name: 'Pass',
        subject: 'Hi {{student_name}}',
        body: 'Roll {{roll_no}}',
        fromAddress: null,
      },
    });
    repoMock.findTargetStudents.mockResolvedValue([
      { id: 's1', name: 'Synthetic One', rollNo: '22TEST001', email: 's1@example.edu', branch: 'IT', year: 3, section: 'A' },
      { id: 's2', name: 'Synthetic Two', rollNo: '22TEST002', email: 's2@example.edu', branch: 'IT', year: 3, section: 'A' },
    ]);
    sendEmailMock
      .mockResolvedValueOnce({ id: 'msg-1' })
      .mockRejectedValueOnce(new Error('Provider timeout'));
    repoMock.createEmailAutomationRunRecord.mockImplementation(async (data) => ({ id: 'run-1', ...data }));
    repoMock.updateEmailAutomationRecord.mockResolvedValue({});

    const result = await runEmailAutomation('auto-1');

    expect(repoMock.findTargetStudents).toHaveBeenCalledWith({
      targetAll: false,
      targetYear: 3,
      targetSection: 'A',
    });
    expect(sendEmailMock).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({
      studentCount: 2,
      sentCount: 1,
      failedCount: 1,
    });
    expect(repoMock.createEmailAutomationRunRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientCount: 2,
        sentCount: 1,
        failedCount: 1,
        status: 'partial',
      }),
    );
  });

  it('dispatchEmailTrigger filters by target audience and never throws on send error', async () => {
    repoMock.findActiveAutomationsByTrigger.mockResolvedValue([
      {
        id: 'auto-yr2',
        targetAll: false,
        targetYear: 2,
        targetSection: null,
        template: { subject: 'Year 2 only', body: 'Skip me', fromAddress: null },
      },
      {
        id: 'auto-all',
        targetAll: true,
        targetYear: null,
        targetSection: null,
        template: { subject: 'Registered for {{event_name}}', body: 'Hi {{student_name}}', fromAddress: null },
      },
    ]);
    sendEmailMock.mockRejectedValueOnce(new Error('Temporary failure'));
    repoMock.createEmailAutomationRunRecord.mockResolvedValue({});
    repoMock.updateEmailAutomationRecord.mockResolvedValue({});

    await expect(
      dispatchEmailTrigger(
        'EVENT_REGISTERED',
        { id: 's3', name: 'Synthetic Three', rollNo: '22TEST003', email: 's3@example.edu', year: 3, section: 'B' },
        { event_name: 'Code Sprint' },
      ),
    ).resolves.toBeUndefined();

    expect(sendEmailMock).toHaveBeenCalledTimes(1);
    expect(sendEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 's3@example.edu',
        subject: 'Registered for Code Sprint',
      }),
    );
    expect(repoMock.createEmailAutomationRunRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'failed',
        failedCount: 1,
        sentCount: 0,
      }),
    );
  });

  it('validates createEmailAutomationSchema trigger values', () => {
    expect(
      createEmailAutomationSchema.safeParse({
        name: 'Bad Trigger',
        trigger: 'NOT_A_TRIGGER',
        templateId: 'tpl-1',
      }).success,
    ).toBe(false);

    expect(
      createEmailAutomationSchema.safeParse({
        name: 'Valid Rule',
        trigger: 'EVENT_REGISTERED',
        templateId: 'tpl-1',
        targetYear: 3,
      }).success,
    ).toBe(true);
  });

  it('computes daily quota usage alongside live Brevo credits', async () => {
    repoMock.countEmailsSentSince.mockResolvedValue({
      automationSent: 42,
      logSent: 8,
      totalSent: 50,
    });

    const quota = await getEmailQuota();
    expect(quota).toMatchObject({
      dailyLimit: 300,
      sentToday: 50,
      automationSentToday: 42,
      transactionalSentToday: 8,
      remainingEstimate: 250,
      provider: 'brevo',
      brevo: {
        configured: true,
        credits: 210,
        planType: 'free',
        error: null,
      },
    });
  });
});
