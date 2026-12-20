import { useState, useCallback, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { emailAutomationApi } from '../api/index';
import {
  EmailAutomationItem,
  EmailProviderStatus,
  EmailQuotaInfo,
  EmailTemplateItem,
} from '../types';
import { useConfirm } from '@/shared/ui/ConfirmDialog';

export const ADMIN_EMAIL_AUTOMATION_QUERY_KEY = ['admin', 'email-automation'] as const;

interface EmailAutomationQueryData {
  automations: EmailAutomationItem[];
  templates: EmailTemplateItem[];
  provider: EmailProviderStatus | null;
}

export const useEmailAutomation = () => {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [quota, setQuota] = useState<EmailQuotaInfo | null>(null);
  const [checkingQuota, setCheckingQuota] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);

  const handleCheckQuota = useCallback(async () => {
    setCheckingQuota(true);
    setQuotaError(null);
    try {
      const data = await emailAutomationApi.getEmailQuota();
      setQuota(data);
    } catch (err: any) {
      setQuotaError(err?.response?.data?.message || 'Failed to check email quota');
    } finally {
      setCheckingQuota(false);
    }
  }, []);

  const query = useQuery<EmailAutomationQueryData>({
    queryKey: ADMIN_EMAIL_AUTOMATION_QUERY_KEY,
    queryFn: async () => {
      const [autoRes, tempRes] = await Promise.all([
        emailAutomationApi.getEmailAutomations(),
        emailAutomationApi.getEmailTemplates(),
      ]);
      return {
        automations: autoRes.automations || [],
        templates: tempRes.templates || [],
        provider: autoRes.provider ?? null,
      };
    },
  });

  useEffect(() => {
    if (query.isError) {
      setError((query.error as any)?.response?.data?.message || 'Failed to load automations');
    } else if (query.isSuccess) {
      setError(null);
    }
  }, [query.isError, query.isSuccess, query.error]);

  const loadData = useCallback(
    async (_isManual = false) => {
      setError(null);
      await query.refetch();
    },
    [query],
  );

  const handleToggle = async (id: string) => {
    setTogglingId(id);
    setActionSuccess(null);
    try {
      const res = await emailAutomationApi.toggleEmailAutomation(id);
      queryClient.setQueryData<EmailAutomationQueryData>(ADMIN_EMAIL_AUTOMATION_QUERY_KEY, (prev) =>
        prev
          ? {
              ...prev,
              automations: prev.automations.map((a) =>
                a.id === id ? { ...a, status: res.automation.status } : a,
              ),
            }
          : prev,
      );
      setActionSuccess(`Automation status updated to ${res.automation.status}`);
    } catch (err: any) {
      console.error('Failed to toggle automation:', err);
      setError(err?.response?.data?.message || 'Failed to toggle status');
    } finally {
      setTogglingId(null);
    }
  };

  const handleRunNow = async (id: string, name: string) => {
    const confirmed = await confirm({
      title: `Run “${name}” now?`,
      description:
        'This runs the automation immediately and sends real email to every eligible active student with an email address.',
      confirmLabel: 'Run now',
    });
    if (!confirmed) return;
    setRunningId(id);
    setActionSuccess(null);
    try {
      const res = await emailAutomationApi.runEmailAutomation(id);
      const sent = res.run?.sentCount ?? 0;
      const total = res.run?.recipientCount ?? 0;
      const failed = res.run?.failedCount ?? 0;
      setActionSuccess(
        failed > 0
          ? `Dispatched ${sent}/${total} emails (${failed} failed). Check Email History for details.`
          : `Dispatched ${sent}/${total} emails successfully.`,
      );
      await query.refetch();
    } catch (err: any) {
      console.error('Failed to run automation:', err);
      setError(err?.response?.data?.message || 'Failed to dispatch automation');
    } finally {
      setRunningId(null);
    }
  };

  const handleCreate = async (payload: {
    name: string;
    trigger: string;
    templateId: string;
    description?: string;
  }) => {
    setCreating(true);
    setError(null);
    try {
      await emailAutomationApi.createEmailAutomation({
        name: payload.name.trim(),
        trigger: payload.trigger,
        description: payload.description?.trim() || null,
        templateId: payload.templateId,
        targetAll: true,
      });
      setIsModalOpen(false);
      setActionSuccess('Created email automation workflow.');
      await query.refetch();
    } catch (err: any) {
      console.error('Failed to create automation:', err);
      setError(err?.response?.data?.message || 'Failed to create automation');
    } finally {
      setCreating(false);
    }
  };

  return {
    automations: query.data?.automations ?? [],
    templates: query.data?.templates ?? [],
    provider: query.data?.provider ?? null,
    loading: query.isPending,
    refreshing: query.isFetching && !query.isPending,
    error,
    setError,
    actionSuccess,
    setActionSuccess,
    runningId,
    togglingId,
    isModalOpen,
    setIsModalOpen,
    creating,
    quota,
    checkingQuota,
    quotaError,
    handleCheckQuota,
    loadData,
    handleToggle,
    handleRunNow,
    handleCreate,
  };
};
