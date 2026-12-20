export interface EmailProviderStatus {
  enabled: boolean;
  primary: 'brevo' | 'resend' | null;
  fallback: 'resend' | null;
  from: string;
  ratePerMinute: number;
  retentionDays: number;
  dailyLimit?: number;
}

export interface EmailQuotaInfo {
  dailyLimit: number;
  sentToday: number;
  automationSentToday: number;
  transactionalSentToday: number;
  remainingEstimate: number;
  checkedAt: string;
  provider: 'brevo' | 'resend' | null;
  fallback: 'resend' | null;
  brevo: {
    configured: boolean;
    credits: number | null;
    planType: string | null;
    error: string | null;
  };
}

export interface EmailTemplateItem {
  id: string;
  name: string;
  subject: string;
  body: string;
  variables: string[];
  status: string;
  createdAt: string;
}

export interface EmailAutomationItem {
  id: string;
  name: string;
  trigger: string;
  status: 'ACTIVE' | 'PAUSED';
  description: string | null;
  templateId: string;
  template: EmailTemplateItem;
  targetAll: boolean;
  targetYear?: number | null;
  targetSection?: string | null;
  lastRunAt?: string | null;
  createdAt?: string;
  history?: Array<{
    id: string;
    runAt: string;
    recipientCount: number;
    sentCount: number;
    failedCount: number;
    status: string;
  }>;
}

export interface AutomationRunItem {
  id: string;
  automationId: string;
  automation?: {
    name: string;
    trigger: string;
    template?: { name: string; subject: string };
  };
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  status: string;
  runAt: string;
  errorMessage?: string | null;
}

export interface EmailLogItem {
  id: string;
  eventId: string;
  event?: {
    id: string;
    name: string;
    slug?: string;
  } | null;
  submissionId: string;
  templateType: string;
  status: string;
  resumeJobId?: string | null;
  sentAt: string;
}

export interface EmailHistoryResponse {
  automationRuns: AutomationRunItem[];
  emailLogs: EmailLogItem[];
  provider?: EmailProviderStatus;
}
