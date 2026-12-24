import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, FileText, Trash2, ExternalLink, Globe, EyeOff, Eye } from 'lucide-react';
import { portfolioApi } from '../api';
import { invalidateApiCache, resolveMediaUrl } from '@/shared/api';
import { safeUrl } from '@/shared/utils/safeUrl';
import { Certificate } from '@/shared/types';
import { useToast } from '@/shared/ui/Toast';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { Modal } from '@/shared/ui/Modal';
import { EmptyState } from '@/shared/ui/EmptyState';
import { ErrorState } from '@/shared/ui/ErrorState';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryLayout';
import { FileField } from '@/shared/ui/FileField';
import { celebrate } from '@/shared/lib/celebrate';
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

function safeCertificateMediaUrl(url: string | null | undefined): string | undefined {
  const preSanitized = safeUrl(url, { allowRelative: true, allowMailto: false });
  if (!preSanitized) return undefined;
  return safeUrl(resolveMediaUrl(preSanitized), { allowRelative: true, allowMailto: false });
}

const FormSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <fieldset className="space-y-3">
    <legend className="text-label-sm uppercase tracking-wider text-ink-muted">{title}</legend>
    {children}
  </fieldset>
);

type CertificateFilter = 'all' | 'public' | 'APPROVED' | 'PENDING';

export const CertificatesTab: React.FC = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<CertificateFilter>('all');
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);

  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [issuer, setIssuer] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const firstInputRef = useRef<HTMLInputElement>(null);
  const loadControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  const loadCertificates = async () => {
    loadControllerRef.current?.abort();
    const controller = new AbortController();
    loadControllerRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const data = await portfolioApi.getCertificates(controller.signal);
      if (controller.signal.aborted || !isMountedRef.current) return;
      if (Array.isArray(data)) setCertificates(data);
    } catch {
      if (controller.signal.aborted || !isMountedRef.current) return;
      setError('We could not load your certificates. Check your connection and try again.');
    } finally {
      if (!controller.signal.aborted && isMountedRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    void loadCertificates();
    return () => {
      isMountedRef.current = false;
      loadControllerRef.current?.abort();
      loadControllerRef.current = null;
    };
  }, []);

  const handleOpenModal = () => {
    setTitle('');
    setIssuer('');
    setIssueDate(new Date().toISOString().split('T')[0]);
    setSelectedFile(null);
    setModalError(null);
    setTitleError(null);
    setUploadSuccess(false);
    setModalOpen(true);
  };

  const handleUploadCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setTitleError('Give this certificate a name.');
      return;
    }
    if (!selectedFile) {
      setModalError('Please select a certificate document to upload.');
      return;
    }
    setUploading(true);
    setUploadSuccess(false);
    setModalError(null);

    const formData = new FormData();
    if (selectedFile) formData.append('file', selectedFile);
    formData.append('title', title.trim());
    formData.append('issuer', issuer.trim());
    formData.append('issueDate', issueDate || new Date().toISOString());

    try {
      await portfolioApi.uploadCertificate(formData);
      setUploadSuccess(true);
      setModalOpen(false);
      showToast(`${title.trim()} added.`);
      void celebrate('success');
      invalidateApiCache();
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void loadCertificates();
    } catch (err: unknown) {
      setModalError(
        extractApiMessage(
          err,
          'We could not upload this certificate. Your details are still here — try again.',
        ),
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (certificate: Certificate) => {
    const confirmed = await confirm({
      title: 'Delete this certificate?',
      description: `“${certificate.title}” will be removed from your portfolio. This cannot be undone.`,
      confirmLabel: 'Delete certificate',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await portfolioApi.deleteCertificate(certificate.id);
      showToast('Certificate deleted.');
      invalidateApiCache();
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void loadCertificates();
    } catch {
      showToast('We could not delete that certificate. Try again.', 'error');
    }
  };

  const handleTogglePublic = async (id: string, newIsPublic: boolean) => {
    setCertificates((prev) =>
      prev.map((c) => (c.id === id ? { ...c, isPublic: newIsPublic } : c)),
    );
    setTogglingId(id);

    try {
      await portfolioApi.setCertificatePublic(id, newIsPublic);
      invalidateApiCache();
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
    } catch (err: unknown) {
      setCertificates((prev) =>
        prev.map((c) => (c.id === id ? { ...c, isPublic: !newIsPublic } : c)),
      );
      showToast(
        extractApiMessage(err, 'We could not update the visibility of that certificate.'),
        'error',
      );
    } finally {
      setTogglingId(null);
    }
  };

  const publicCount = useMemo(() => certificates.filter((c) => c.isPublic).length, [certificates]);
  const approvedCount = useMemo(
    () => certificates.filter((c) => c.status === 'APPROVED').length,
    [certificates],
  );
  const pendingCount = useMemo(
    () => certificates.filter((c) => c.status === 'PENDING').length,
    [certificates],
  );

  const filteredCertificates = useMemo(() => {
    if (filter === 'public') return certificates.filter((c) => c.isPublic);
    if (filter === 'APPROVED') return certificates.filter((c) => c.status === 'APPROVED');
    if (filter === 'PENDING') {
      return certificates.filter((c) => c.status === 'PENDING');
    }
    return certificates;
  }, [certificates, filter]);

  const filterItems = [
    { value: 'all' as const, label: 'All', count: certificates.length },
    { value: 'public' as const, label: 'Public', count: publicCount },
    { value: 'APPROVED' as const, label: 'Approved', count: approvedCount },
    { value: 'PENDING' as const, label: 'Under Review', count: pendingCount },
  ];

  const submitStatus: MorphButtonStatus = uploading
    ? 'loading'
    : uploadSuccess
      ? 'success'
      : modalError
        ? 'error'
        : 'idle';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <KineticHeading as="h2" kicker="Verified Credentials" className="font-heading text-headline-sm text-ink">
            Certificates{' '}
            <CountUpNumber
              value={certificates.length}
              className="text-body-sm font-normal text-ink-muted"
            />
          </KineticHeading>
          <p className="mt-0.5 text-body-sm text-ink-secondary">
            Course completions, professional licenses, and workshop credentials.
          </p>
        </div>
        {certificates.length > 0 && (
          <button
            type="button"
            onClick={handleOpenModal}
            className="btn btn-primary min-h-[44px] shrink-0 self-start sm:self-auto"
          >
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            <span>Add certificate</span>
          </button>
        )}
      </div>

      {certificates.length > 0 && (
        <MorphFilterBar
          items={filterItems}
          value={filter}
          onChange={setFilter}
          layoutId="certificates-filter"
          ariaLabel="Filter certificates"
        />
      )}

      {error && <ErrorState message={error} onRetry={loadCertificates} />}

      {loading ? (
        <div aria-busy="true">
          <span className="sr-only" role="status">
            Loading your certificates
          </span>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="surface space-y-3 p-4">
                <div className="skeleton h-28 w-full" />
                <div className="skeleton h-4 w-2/3" />
                <div className="skeleton h-4 w-1/3" />
              </div>
            ))}
          </div>
        </div>
      ) : certificates.length === 0 && !error ? (
        <EmptyState
          icon={FileText}
          title="No certificates uploaded yet"
          description="Add course completions, professional licenses, and exam scorecards. A PDF or image document is required; issuer is optional."
          action={
            <button type="button" onClick={handleOpenModal} className="btn btn-primary min-h-[44px]">
              <Plus size={16} strokeWidth={2} aria-hidden="true" />
              <span>Add certificate</span>
            </button>
          }
        />
      ) : filteredCertificates.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No certificates match this filter"
          description="Switch filters to see all uploaded certificates."
        />
      ) : (
        <MasonryGrid cols={3}>
          {filteredCertificates.map((c) => (
            <MasonryItem key={c.id}>
              <BentoCard interactive spotlight className="flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  {statusBadge(c.status || 'PENDING')}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPreviewCert(c)}
                      className="btn btn-ghost min-h-[44px] min-w-[44px] px-2 text-ink-muted hover:text-ink"
                      aria-label={`Preview ${c.title}`}
                    >
                      <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(c)}
                      className="btn btn-ghost min-h-[44px] min-w-[44px] px-2 text-ink-muted hover:text-status-rejected"
                      aria-label={`Delete ${c.title}`}
                    >
                      <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {c.thumbnailUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewCert(c)}
                    className="mt-3 block h-28 w-full cursor-pointer overflow-hidden rounded-lg border border-edge bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                    aria-label={`Preview ${c.title} thumbnail`}
                  >
                    <img
                      src={resolveMediaUrl(c.thumbnailUrl)}
                      alt={`Preview of ${c.title}`}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </button>
                )}

                <div className="mt-3 min-w-0 flex-1">
                  <h3 className="font-heading text-label-lg font-semibold text-ink" title={c.title}>
                    {c.title}
                  </h3>
                  <p className="mt-0.5 text-body-sm text-ink-muted">{c.issuer || 'Issuing body'}</p>
                  {c.status === 'CHANGES_REQUESTED' && (
                    <p className="mt-2 rounded-lg border border-status-changes bg-status-bg-changes px-3 py-2 text-body-sm text-status-changes">
                      <strong className="font-semibold">Faculty revision note: </strong>
                      <span>{c.reviewNote || 'Changes were requested on this certificate.'}</span>
                    </p>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 border-t border-edge pt-3">
                  <div className="flex min-w-0 items-center gap-1.5">
                    {c.isPublic ? (
                      <Globe size={14} strokeWidth={2} className="shrink-0 text-status-approved" aria-hidden="true" />
                    ) : (
                      <EyeOff size={14} strokeWidth={2} className="shrink-0 text-ink-muted" aria-hidden="true" />
                    )}
                    <span className="truncate text-label-md text-ink-secondary">
                      {c.isPublic ? 'Public on profile' : 'Hidden from profile'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleTogglePublic(c.id, !c.isPublic)}
                    disabled={togglingId === c.id || c.status !== 'APPROVED'}
                    aria-label={
                      c.status === 'APPROVED'
                        ? c.isPublic
                          ? 'Hide from public profile'
                          : 'Show on public profile'
                        : 'Requires faculty approval to display publicly'
                    }
                    aria-pressed={c.isPublic}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-base ease-standard disabled:cursor-not-allowed disabled:opacity-40 before:absolute before:-inset-2.5 before:content-[''] ${
                      c.isPublic ? 'bg-status-approved' : 'bg-edge'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-surface ring-0 transition-transform duration-base ease-standard ${
                        c.isPublic ? 'translate-x-5' : 'translate-x-0'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  {(() => {
                    const safeHref = safeCertificateMediaUrl(c.viewUrl || c.fileUrl);
                    return safeHref ? (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-1 text-label-md font-semibold text-ink-brand hover:text-brand-hover"
                      >
                        <span>View file</span>
                        <ExternalLink size={12} strokeWidth={2} aria-hidden="true" />
                      </a>
                    ) : null;
                  })()}
                </div>
              </BentoCard>
            </MasonryItem>
          ))}
        </MasonryGrid>
      )}

      <PortfolioPreviewModal
        open={Boolean(previewCert)}
        onClose={() => setPreviewCert(null)}
        title={previewCert?.title ?? ''}
        subtitle={previewCert?.issuer || 'Issuing body'}
        badge={previewCert ? statusBadge(previewCert.status || 'PENDING') : null}
        footer={
          previewCert ? (
            <>
              <button
                type="button"
                onClick={() => setPreviewCert(null)}
                className="btn btn-secondary min-h-[44px]"
              >
                Close
              </button>
              {(() => {
                const safePreviewHref = safeCertificateMediaUrl(
                  previewCert.viewUrl || previewCert.fileUrl,
                );
                return safePreviewHref ? (
                  <a
                    href={safePreviewHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary inline-flex min-h-[44px] items-center gap-1.5"
                  >
                    <span>Open Certificate</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                ) : null;
              })()}
            </>
          ) : null
        }
      >
        {previewCert && (
          <div className="space-y-4">
            {(() => {
              const safeThumbUrl = safeCertificateMediaUrl(previewCert.thumbnailUrl);
              return safeThumbUrl ? (
                <div className="overflow-hidden rounded-xl border border-edge bg-surface-sunken">
                  <img
                    src={safeThumbUrl}
                    alt={`Preview of ${previewCert.title}`}
                    className="max-h-72 w-full object-contain" loading="lazy" decoding="async"
                  />
                </div>
              ) : null;
            })()}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-edge bg-surface-sunken/60 p-3.5 text-label-xs text-ink-secondary">
              <span className="font-mono">
                {previewCert.issueDate || previewCert.date
                  ? `Issued ${new Date((previewCert.issueDate || previewCert.date)!).toLocaleDateString()}`
                  : 'Certificate record'}
              </span>
              <span className="inline-flex items-center gap-1.5 font-ui font-semibold">
                {previewCert.isPublic ? (
                  <>
                    <Globe size={13} className="text-status-approved" aria-hidden="true" />
                    Public on profile
                  </>
                ) : (
                  <>
                    <EyeOff size={13} className="text-ink-muted" aria-hidden="true" />
                    Hidden from profile
                  </>
                )}
              </span>
            </div>
          </div>
        )}
      </PortfolioPreviewModal>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add certificate"
        description="A title and document are required. The issuer is optional."
        initialFocusRef={firstInputRef}
      >
        <form onSubmit={handleUploadCertificate} className="space-y-5" noValidate>
          {modalError && <ErrorState bare message={modalError} />}

          <FormSection title="Certificate">
            <div>
              <label htmlFor="certificate-title" className="label">
                Certificate name <span className="text-status-rejected">*</span>
              </label>
              <input
                id="certificate-title"
                ref={firstInputRef}
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setTitleError(null);
                }}
                placeholder="AWS Certified Cloud Practitioner"
                className="input min-h-[44px]"
                aria-required="true"
                aria-invalid={Boolean(titleError)}
                aria-describedby={titleError ? 'certificate-title-error' : undefined}
              />
              {titleError && (
                <p id="certificate-title-error" className="error-text" role="alert">
                  {titleError}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="certificate-issuer" className="label">
                Issuing authority
              </label>
              <input
                id="certificate-issuer"
                type="text"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                placeholder="Amazon Web Services"
                className="input min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="certificate-date" className="label">
                Issue date
              </label>
              <input
                id="certificate-date"
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="input min-h-[44px]"
              />
            </div>
          </FormSection>

          <FormSection title="Document">
            <FileField
              id="certificate-file"
              label="Document"
              required
              accept=".pdf,image/jpeg,image/png,image/webp"
              hint="PDF, JPG, PNG or WebP, up to 10 MB"
              selectedFile={selectedFile}
              onFileSelect={(file) => {
                setSelectedFile(file);
                setModalError(null);
              }}
              disabled={uploading}
            />
          </FormSection>

          <div className="flex flex-wrap justify-end gap-3 border-t border-edge pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn btn-secondary min-h-[44px]">
              Cancel
            </button>
            <MorphActionButton
              type="submit"
              status={submitStatus}
              label="Save certificate"
              loadingLabel="Saving…"
              successLabel="Saved"
              errorLabel="Retry upload"
              disabled={uploading}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CertificatesTab;
