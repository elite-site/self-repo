import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Trophy, Trash2, Calendar, Pencil, FileText, Eye, ExternalLink } from 'lucide-react';
import { invalidateApiCache } from '@/shared/api';
import { portfolioApi } from '../api';
import { Achievement } from '@/shared/types';
import { useToast } from '@/shared/ui/Toast';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { Modal } from '@/shared/ui/Modal';
import { EmptyState } from '@/shared/ui/EmptyState';
import { ErrorState } from '@/shared/ui/ErrorState';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryLayout';
import { FileField } from '@/shared/ui/FileField';
import { safeUrl } from '@/shared/utils/safeUrl';
import {
  BentoCard,
  CountUpNumber,
  KineticHeading,
  MorphActionButton,
  MorphFilterBar,
  type MorphButtonStatus,
} from '@/shared/motion';
import { PortfolioPreviewModal } from './PortfolioPreviewModal';

const statusBadge = (status: string) => {
  switch (status) {
    case 'APPROVED':
      return <span className="badge badge-approved">Approved</span>;
    case 'CHANGES_REQUESTED':
      return <span className="badge badge-changes">Changes requested</span>;
    case 'REJECTED':
      return <span className="badge badge-rejected">Rejected</span>;
    case 'PENDING':
    case 'SUBMITTED':
      return <span className="badge badge-pending">Under review</span>;
    case 'DRAFT':
      return <span className="badge badge-draft">Draft</span>;
    default:
      return <span className="badge badge-draft">{status}</span>;
  }
};

function extractApiMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const resp = (err as { response?: { data?: { message?: string } } }).response;
    if (resp?.data?.message) return resp.data.message;
  }
  return fallback;
}

const FormSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <fieldset className="space-y-3">
    <legend className="text-label-sm uppercase tracking-wider text-ink-muted">{title}</legend>
    {children}
  </fieldset>
);

type AchievementFilter = 'all' | 'APPROVED' | 'PENDING' | 'CHANGES_REQUESTED';

export const AchievementsTab: React.FC = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<AchievementFilter>('all');
  const [previewItem, setPreviewItem] = useState<Achievement | null>(null);

  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAchievement, setEditingAchievement] = useState<Achievement | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [organization, setOrganization] = useState('');
  const [date, setDate] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [proofUrl, setProofUrl] = useState('');
  const [removedExistingProof, setRemovedExistingProof] = useState(false);

  const firstInputRef = useRef<HTMLInputElement>(null);
  const loadControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  const loadAchievements = async () => {
    loadControllerRef.current?.abort();
    const controller = new AbortController();
    loadControllerRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const data = await portfolioApi.getAchievements(controller.signal);
      if (controller.signal.aborted || !isMountedRef.current) return;
      if (Array.isArray(data)) setAchievements(data);
    } catch {
      if (controller.signal.aborted || !isMountedRef.current) return;
      setError('We could not load your achievements. Check your connection and try again.');
    } finally {
      if (!controller.signal.aborted && isMountedRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    void loadAchievements();
    return () => {
      isMountedRef.current = false;
      loadControllerRef.current?.abort();
      loadControllerRef.current = null;
    };
  }, []);

  const handleOpenCreateModal = () => {
    setEditingAchievement(null);
    setTitle('');
    setDescription('');
    setOrganization('');
    setDate(new Date().toISOString().split('T')[0]);
    setSelectedFile(null);
    setProofUrl('');
    setRemovedExistingProof(false);
    setModalError(null);
    setTitleError(null);
    setSaveSuccess(false);
    setModalOpen(true);
  };

  const handleOpenEditModal = (a: Achievement) => {
    setEditingAchievement(a);
    setTitle(a.title || '');
    setDescription(a.description || '');
    setOrganization(a.organization || '');
    setDate(a.date ? new Date(a.date).toISOString().split('T')[0] : '');
    setSelectedFile(null);
    setProofUrl(a.proofUrl || '');
    setRemovedExistingProof(false);
    setModalError(null);
    setTitleError(null);
    setSaveSuccess(false);
    setModalOpen(true);
  };

  const handleSaveAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setTitleError('Give this achievement a title.');
      return;
    }

    const trimmedProof = proofUrl.trim();
    if (!removedExistingProof && trimmedProof && !safeUrl(trimmedProof, { allowRelative: false, allowMailto: false })) {
      setModalError('Proof link must start with http:// or https://.');
      return;
    }

    setSaving(true);
    setSaveSuccess(false);
    setModalError(null);

    try {
      if (editingAchievement && !selectedFile) {
        const payload = {
          title: title.trim(),
          description: description.trim(),
          organization: organization.trim(),
          date: date || new Date().toISOString(),
          proofUrl: removedExistingProof ? undefined : proofUrl.trim() || undefined,
        };
        await portfolioApi.updateAchievement(editingAchievement.id, payload);
        showToast('Achievement updated.');
      } else {
        const formData = new FormData();
        if (selectedFile) formData.append('file', selectedFile);
        formData.append('title', title.trim());
        formData.append('description', description.trim());
        formData.append('organization', organization.trim());
        formData.append('date', date || new Date().toISOString());
        if (!removedExistingProof && proofUrl.trim()) formData.append('proofUrl', proofUrl.trim());
        await portfolioApi.createAchievement(formData);
        if (editingAchievement) {
          await portfolioApi.deleteAchievement(editingAchievement.id);
          showToast('Achievement and proof file updated.');
        } else {
          showToast('Achievement added.');
        }
      }
      setSaveSuccess(true);
      setModalOpen(false);
      invalidateApiCache();
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void loadAchievements();
    } catch (err: unknown) {
      setModalError(
        extractApiMessage(
          err,
          'We could not save this achievement. Your changes are still here — try again.',
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (achievement: Achievement) => {
    const confirmed = await confirm({
      title: 'Delete this achievement?',
      description: `“${achievement.title}” will be removed from your portfolio. This cannot be undone.`,
      confirmLabel: 'Delete achievement',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await portfolioApi.deleteAchievement(achievement.id);
      showToast('Achievement deleted.');
      invalidateApiCache();
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void loadAchievements();
    } catch {
      showToast('We could not delete that achievement. Try again.', 'error');
    }
  };

  const approvedCount = useMemo(
    () => achievements.filter((a) => a.status === 'APPROVED').length,
    [achievements],
  );
  const pendingCount = useMemo(
    () => achievements.filter((a) => a.status === 'PENDING' || a.status === 'DRAFT').length,
    [achievements],
  );
  const changesCount = useMemo(
    () => achievements.filter((a) => a.status === 'CHANGES_REQUESTED').length,
    [achievements],
  );

  const filteredAchievements = useMemo(() => {
    if (statusFilter === 'all') return achievements;
    if (statusFilter === 'PENDING') {
      return achievements.filter((a) => a.status === 'PENDING' || a.status === 'DRAFT');
    }
    return achievements.filter((a) => a.status === statusFilter);
  }, [achievements, statusFilter]);

  const filterItems = [
    { value: 'all' as const, label: 'All', count: achievements.length },
    { value: 'APPROVED' as const, label: 'Approved', count: approvedCount },
    { value: 'PENDING' as const, label: 'Under Review', count: pendingCount },
    ...(changesCount > 0
      ? [{ value: 'CHANGES_REQUESTED' as const, label: 'Needs Changes', count: changesCount }]
      : []),
  ];

  const submitStatus: MorphButtonStatus = saving
    ? 'loading'
    : saveSuccess
      ? 'success'
      : modalError
        ? 'error'
        : 'idle';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <KineticHeading as="h2" kicker="Honors & Milestones" className="font-heading text-headline-sm text-ink">
            Achievements{' '}
            <CountUpNumber
              value={achievements.length}
              className="text-body-sm font-normal text-ink-muted"
            />
          </KineticHeading>
          <p className="mt-0.5 text-body-sm text-ink-secondary">
            Hackathon results, competition ranks and academic distinctions.
          </p>
        </div>
        {achievements.length > 0 && (
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="btn btn-primary min-h-[44px] shrink-0 self-start sm:self-auto"
          >
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            <span>Add achievement</span>
          </button>
        )}
      </div>

      {achievements.length > 0 && (
        <MorphFilterBar
          items={filterItems}
          value={statusFilter}
          onChange={setStatusFilter}
          layoutId="achievements-status-filter"
          ariaLabel="Filter achievements by status"
        />
      )}

      {error && <ErrorState message={error} onRetry={loadAchievements} />}

      {loading ? (
        <>
          <span className="sr-only" role="status">
            Loading your achievements
          </span>
          <ul className="surface divide-y divide-edge" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <li key={i} className="space-y-2 p-4">
                <div className="skeleton h-4 w-1/3" />
                <div className="skeleton h-4 w-2/3" />
              </li>
            ))}
          </ul>
        </>
      ) : achievements.length === 0 && !error ? (
        <EmptyState
          icon={Trophy}
          title="No achievements recorded yet"
          description="Add contest wins, hackathon results, coding ranks or academic honours so they appear on your public profile."
          action={
            <button type="button" onClick={handleOpenCreateModal} className="btn btn-primary min-h-[44px]">
              <Plus size={16} strokeWidth={2} aria-hidden="true" />
              <span>Add achievement</span>
            </button>
          }
        />
      ) : filteredAchievements.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="No achievements in this category"
          description="Try switching filters to view all of your recorded achievements."
        />
      ) : (
        <MasonryGrid cols={2}>
          {filteredAchievements.map((a) => {
            const proofLink = safeUrl(a.viewUrl || a.proofUrl);
            return (
              <MasonryItem key={a.id}>
                <BentoCard interactive spotlight className="p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-label-lg font-semibold text-ink">{a.title}</h3>
                        {statusBadge(a.status || 'PENDING')}
                      </div>
                      {a.description && (
                        <p className="mt-1.5 text-body-sm text-ink-secondary">{a.description}</p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-label-xs text-ink-muted">
                        {a.organization && <span>{a.organization}</span>}
                        {a.organization && a.date && <span aria-hidden="true">·</span>}
                        <span className="flex items-center gap-1 tabular-nums">
                          <Calendar size={12} strokeWidth={2} aria-hidden="true" />
                          {a.date ? new Date(a.date).toLocaleDateString() : 'No date set'}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewItem(a)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-edge bg-surface-sunken px-3 py-1.5 font-ui text-label-xs font-semibold text-ink transition-colors hover:border-brand-ring hover:text-ink-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Preview</span>
                        </button>
                        {proofLink && (
                          <a
                            href={proofLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-edge bg-surface px-3 py-1.5 font-ui text-label-xs font-medium text-ink transition-colors hover:border-brand hover:text-ink-brand"
                          >
                            <FileText size={13} aria-hidden="true" />
                            <span>View proof</span>
                          </a>
                        )}
                      </div>

                      {a.status === 'CHANGES_REQUESTED' && (
                        <div className="mt-3 rounded-lg border border-status-changes bg-status-bg-changes px-3 py-2 text-body-sm text-status-changes">
                          <strong className="font-semibold">Faculty revision note: </strong>
                          <span>
                            {a.reviewNote ||
                              'Changes were requested on this achievement. Edit it to update and re-submit.'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1 self-start">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(a)}
                        className="btn btn-ghost min-h-[44px] min-w-[44px] px-2"
                        aria-label={`Edit ${a.title}`}
                      >
                        <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(a)}
                        className="btn btn-ghost min-h-[44px] min-w-[44px] px-2 text-ink-muted hover:text-status-rejected"
                        aria-label={`Delete ${a.title}`}
                      >
                        <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </BentoCard>
              </MasonryItem>
            );
          })}
        </MasonryGrid>
      )}

      <PortfolioPreviewModal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.title ?? ''}
        subtitle={previewItem?.organization || undefined}
        badge={previewItem ? statusBadge(previewItem.status || 'PENDING') : null}
        footer={
          previewItem ? (
            <>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="btn btn-secondary min-h-[44px]"
              >
                Close
              </button>
              {(() => {
                const safePreviewProof = safeUrl(previewItem.viewUrl || previewItem.proofUrl);
                return safePreviewProof ? (
                  <a
                    href={safePreviewProof}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary inline-flex min-h-[44px] items-center gap-1.5"
                  >
                    <span>Open Proof</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                ) : null;
              })()}
            </>
          ) : null
        }
      >
        {previewItem && (
          <div className="space-y-4">
            <p className="text-body-sm leading-relaxed text-ink-secondary">
              {previewItem.description || 'No description provided.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-edge bg-surface-sunken/60 p-3.5 font-mono text-label-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={13} aria-hidden="true" />
                {previewItem.date ? new Date(previewItem.date).toLocaleDateString() : 'No date set'}
              </span>
              {previewItem.organization && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{previewItem.organization}</span>
                </>
              )}
            </div>
          </div>
        )}
      </PortfolioPreviewModal>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingAchievement ? 'Edit achievement' : 'Add achievement'}
        description="Only the title is required."
        initialFocusRef={firstInputRef}
      >
        <form onSubmit={handleSaveAchievement} className="space-y-5" noValidate>
          {modalError && <ErrorState bare message={modalError} />}

          <FormSection title="The achievement">
            <div>
              <label htmlFor="achievement-title" className="label">
                Title <span className="text-status-rejected">*</span>
              </label>
              <input
                id="achievement-title"
                ref={firstInputRef}
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setTitleError(null);
                }}
                placeholder="1st place — Smart India Hackathon"
                className="input min-h-[44px]"
                aria-required="true"
                aria-invalid={Boolean(titleError)}
                aria-describedby={titleError ? 'achievement-title-error' : undefined}
              />
              {titleError && (
                <p id="achievement-title-error" className="error-text" role="alert">
                  {titleError}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="achievement-description" className="label">
                Description
              </label>
              <textarea
                id="achievement-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="The award, your contribution, and the result."
                className="textarea"
              />
            </div>
          </FormSection>

          <FormSection title="When and where">
            <div>
              <label htmlFor="achievement-organization" className="label">
                Awarding organisation
              </label>
              <input
                id="achievement-organization"
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="Ministry of Education"
                className="input min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="achievement-date" className="label">
                Date received
              </label>
              <input
                id="achievement-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input min-h-[44px]"
              />
            </div>
          </FormSection>

          <FormSection title="Verification & proof">
            <FileField
              id="achievement-file"
              label="Certificate or proof document"
              accept=".pdf,image/png,image/jpeg,image/webp"
              hint="PDF, JPG, PNG or WebP, up to 15 MB"
              selectedFile={selectedFile}
              onFileSelect={(file) => setSelectedFile(file)}
              existingFileUrl={
                editingAchievement && !removedExistingProof
                  ? editingAchievement.viewUrl || editingAchievement.proofUrl
                  : null
              }
              onRemoveExisting={() => {
                setProofUrl('');
                setRemovedExistingProof(true);
              }}
              disabled={saving}
            />
            <div>
              <label htmlFor="achievement-proof-url" className="label">
                Credential or verification URL <span className="font-normal text-ink-muted">(optional)</span>
              </label>
              <input
                id="achievement-proof-url"
                type="url"
                value={proofUrl}
                onChange={(e) => setProofUrl(e.target.value)}
                placeholder="https://..."
                className="input min-h-[44px]"
              />
            </div>
          </FormSection>

          <div className="flex flex-wrap justify-end gap-3 border-t border-edge pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn btn-secondary min-h-[44px]">
              Cancel
            </button>
            <MorphActionButton
              type="submit"
              status={submitStatus}
              label="Save achievement"
              loadingLabel="Saving…"
              successLabel="Saved"
              errorLabel="Retry save"
              disabled={saving}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AchievementsTab;
