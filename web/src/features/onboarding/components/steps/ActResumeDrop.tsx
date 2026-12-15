import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileSearch,
  FileText,
  Info,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { FileUploadZone, type FileUploader } from '@/shared/ui/FileUploadZone';
import { Skeleton } from '@/shared/ui/Skeleton';
import { normalizeSocialLink, type SocialLinkKind } from '@/shared/utils/socialLinks';
import type {
  LiveCardDraftState,
  OnboardingLinks,
  ResumeExtractionResult,
} from '../../types';
import { onboardingSfx } from '../../utils/soundEffects';

export interface ActResumeDropProps {
  hasExistingResume: boolean;
  existingLinks: OnboardingLinks;
  draft: LiveCardDraftState;
  resumeExtraction: ResumeExtractionResult | null;
  isReadingResume: boolean;
  isApplying: boolean;
  onUploadResume: (
    file: File,
    onProgress?: (pct: number) => void,
    signal?: AbortSignal,
  ) => Promise<ResumeExtractionResult>;
  onApplySelections: (payload: {
    selectedSkillIds: string[];
    linksPatch: Partial<OnboardingLinks>;
    applyDraftBio: boolean;
    ignoredSkillIds: string[];
  }) => Promise<void>;
  onValidationError: (message: string) => void;
  onBack: () => void;
  onSkip: () => void;
  onNext: () => void;
}

const MAX_RESUME_BYTES = 10 * 1024 * 1024;

const DETECTED_LINK_LABELS: ReadonlyArray<{
  field: keyof OnboardingLinks;
  kind: SocialLinkKind;
  label: string;
}> = [
  { field: 'githubUrl', kind: 'github', label: 'GitHub' },
  { field: 'linkedinUrl', kind: 'linkedin', label: 'LinkedIn' },
  { field: 'codechefUrl', kind: 'codechef', label: 'CodeChef' },
  { field: 'leetcodeUrl', kind: 'leetcode', label: 'LeetCode' },
  { field: 'hackerrankUrl', kind: 'hackerrank', label: 'HackerRank' },
  { field: 'codeforcesUrl', kind: 'codeforces', label: 'Codeforces' },
  { field: 'portfolioUrl', kind: 'portfolio', label: 'Portfolio' },
];

export const ActResumeDrop: React.FC<ActResumeDropProps> = ({
  hasExistingResume,
  existingLinks,
  draft,
  resumeExtraction,
  isReadingResume,
  isApplying,
  onUploadResume,
  onApplySelections,
  onValidationError,
  onBack,
  onSkip,
  onNext,
}) => {
  const extraction = resumeExtraction?.extraction ?? null;

  const detectedLinkItems = useMemo(() => {
    if (!extraction?.detectedLinks) return [];
    const items: Array<{
      field: keyof OnboardingLinks;
      label: string;
      url: string;
      alreadySet: boolean;
    }> = [];

    for (const cfg of DETECTED_LINK_LABELS) {
      const raw = extraction.detectedLinks[cfg.field];
      if (!raw || !raw.trim()) continue;
      const normalized = normalizeSocialLink(cfg.kind, raw);
      if (!normalized.ok || !normalized.value) continue;
      const existing = existingLinks[cfg.field]?.trim() ?? '';
      items.push({
        field: cfg.field,
        label: cfg.label,
        url: normalized.value,
        alreadySet: existing.length > 0,
      });
    }
    return items;
  }, [extraction, existingLinks]);

  const [checkedLinkFields, setCheckedLinkFields] = useState<Record<string, boolean>>({});
  const [checkedSkillIds, setCheckedSkillIds] = useState<Record<string, boolean>>({});
  const [applyDraftBio, setApplyDraftBio] = useState<boolean>(false);
  const [appliedOnce, setAppliedOnce] = useState(false);

  // Initialize checklist defaults whenever a new extraction arrives
  useEffect(() => {
    if (!extraction) return;

    const linkDefaults: Record<string, boolean> = {};
    for (const item of detectedLinkItems) {
      linkDefaults[item.field] = !item.alreadySet;
    }
    setCheckedLinkFields(linkDefaults);

    const skillDefaults: Record<string, boolean> = {};
    for (const skill of extraction.matchedSkills) {
      skillDefaults[skill.id] = true;
    }
    setCheckedSkillIds(skillDefaults);

    // Non-destructive: pre-checked only when existing biography is empty
    setApplyDraftBio(!draft.bioLocked && Boolean(extraction.draftBio?.trim()));
    setAppliedOnce(false);
  }, [extraction, detectedLinkItems, draft.bioLocked]);

  const handleUpload: FileUploader = async (file, { onProgress, signal }) => {
    await onUploadResume(
      file,
      (pct) => onProgress({ pct, loaded: Math.round((file.size * pct) / 100), total: file.size }),
      signal,
    );
  };

  const handleToggleLink = (field: string) => {
    onboardingSfx.chipTap();
    setCheckedLinkFields((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const handleToggleSkill = (id: string) => {
    onboardingSfx.chipTap();
    setCheckedSkillIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleApplyChecklist = async () => {
    if (!extraction) return;
    const linksPatch: Partial<OnboardingLinks> = {};
    for (const item of detectedLinkItems) {
      if (checkedLinkFields[item.field]) {
        linksPatch[item.field] = item.url;
      }
    }

    const acceptedSkillIds = extraction.matchedSkills
      .filter((s) => checkedSkillIds[s.id])
      .map((s) => s.id);
    const ignoredSkillIds = extraction.matchedSkills
      .filter((s) => !checkedSkillIds[s.id])
      .map((s) => s.id);

    await onApplySelections({
      selectedSkillIds: acceptedSkillIds,
      linksPatch,
      applyDraftBio,
      ignoredSkillIds,
    });
    setAppliedOnce(true);
  };

  const isEmptyOrScanned =
    extraction?.status === 'SCANNED_OR_EMPTY' || extraction?.status === 'EXTRACTED_EMPTY';
  const hasExtractedItems =
    extraction?.status === 'EXTRACTED' &&
    (extraction.matchedSkills.length > 0 ||
      detectedLinkItems.length > 0 ||
      Boolean(extraction.draftBio?.trim()));

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div>
        <h2 className="font-heading text-headline-sm font-bold text-ink">
          Drop your Resume PDF to auto-fill skills &amp; links
        </h2>
        <p className="mt-1 font-body text-sm text-ink-secondary">
          We scan your PDF securely in memory to match canonical skills and coding links—nothing overwrites your existing bio without permission.
        </p>
        <p className="mt-2 font-body text-xs text-ink-muted">
          Tip: after this, connect GitHub in the previous step to auto-derive project details (README/description) for confirmation. You can edit project descriptions later in Resume Builder.
        </p>
      </div>

      {hasExistingResume && !resumeExtraction && (
        <div className="flex items-center gap-2.5 rounded-xl border border-status-approved/40 bg-status-bg-approved px-4 py-3 text-sm font-medium text-status-approved">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>Resume already on file. Upload a newer PDF anytime, or continue to Act 4.</span>
        </div>
      )}

      <FileUploadZone
        accept=".pdf"
        maxBytes={MAX_RESUME_BYTES}
        acceptLabel="PDF"
        title={
          <>
            Drag &amp; drop your Resume PDF, or <span className="text-ink-brand underline">browse</span>
          </>
        }
        description="PDF up to 10 MB · Parsed securely in-memory"
        icon={FileText}
        size="md"
        upload={handleUpload}
        onError={(msg) => onValidationError(msg)}
      />

      {/* Animated Reading State */}
      {isReadingResume && (
        <div
          aria-busy="true"
          className="rounded-xl border border-brand-ring bg-brand-soft/60 p-4"
        >
          <div className="flex items-center gap-2.5 text-ink-brand">
            <FileSearch className="size-5 animate-pulse" aria-hidden="true" />
            <p className="font-ui text-sm font-semibold">
              Reading your resume for skills, links, and summary…
            </p>
          </div>
          <div className="mt-3 space-y-2" aria-hidden="true">
            <Skeleton className="h-3.5 w-3/4" />
            <Skeleton className="h-3.5 w-1/2" />
          </div>
        </div>
      )}

      {/* Graceful SCANNED_OR_EMPTY notice */}
      {!isReadingResume && isEmptyOrScanned && (
        <div className="flex items-start gap-3 rounded-xl border border-edge bg-surface-sunken p-4">
          <Info className="mt-0.5 size-5 shrink-0 text-ink-brand" aria-hidden="true" />
          <div>
            <p className="font-ui text-sm font-bold text-ink">
              Resume uploaded! Looks like a scanned or image-only PDF
            </p>
            <p className="mt-0.5 font-body text-xs text-ink-secondary">
              Your PDF is saved safely on your profile. Since selectable text wasn&apos;t found, you can pick your skills directly in the next step.
            </p>
          </div>
        </div>
      )}

      {/* Non-Destructive "Found in your Resume" Checklist Card */}
      {!isReadingResume && hasExtractedItems && extraction && (
        <div className="space-y-4 rounded-xl border border-brand-ring bg-surface-sunken/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-ink-brand" aria-hidden="true" />
              <h3 className="font-ui text-sm font-bold text-ink">
                Found in your Resume
              </h3>
            </div>
            {appliedOnce && (
              <span className="inline-flex items-center gap-1 rounded-full bg-status-bg-approved px-2.5 py-0.5 font-ui text-xs font-semibold text-status-approved">
                <CheckCircle2 className="size-3" aria-hidden="true" />
                Applied to Card
              </span>
            )}
          </div>

          {/* Detected Links */}
          {detectedLinkItems.length > 0 && (
            <div>
              <p className="mb-2 font-ui text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Detected Links
              </p>
              <div className="space-y-1.5">
                {detectedLinkItems.map((item) => (
                  <label
                    key={item.field}
                    className={cn(
                      'flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs transition-colors',
                      checkedLinkFields[item.field]
                        ? 'border-brand-ring bg-surface'
                        : 'border-edge bg-surface/60',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedLinkFields[item.field])}
                        onChange={() => handleToggleLink(item.field)}
                        className="size-4 accent-brand"
                      />
                      <span className="font-ui font-semibold text-ink">{item.label}:</span>
                      <span className="truncate font-mono text-ink-secondary">{item.url}</span>
                    </span>
                    {item.alreadySet && (
                      <span className="shrink-0 rounded-full bg-surface-sunken px-2 py-0.5 font-ui text-[11px] text-ink-muted">
                        Already set
                      </span>
                    )}
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Matched Skills */}
          {extraction.matchedSkills.length > 0 && (
            <div>
              <p className="mb-2 font-ui text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Matched Skills ({extraction.matchedSkills.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {extraction.matchedSkills.map((skill) => {
                  const checked = Boolean(checkedSkillIds[skill.id]);
                  return (
                    <label
                      key={skill.id}
                      className={cn(
                        'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 font-ui text-xs font-medium transition-colors',
                        checked
                          ? 'border-brand-ring bg-brand-soft text-ink-brand'
                          : 'border-edge bg-surface text-ink-muted',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleSkill(skill.id)}
                        className="size-4 accent-brand"
                      />
                      <span>✦ {skill.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional Draft Bio Toggle */}
          {extraction.draftBio && (
            <div>
              <p className="mb-2 font-ui text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Summary Draft
              </p>
              <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-lg border border-edge bg-surface p-3 text-xs">
                <input
                  type="checkbox"
                  checked={applyDraftBio}
                  onChange={(e) => {
                    onboardingSfx.chipTap();
                    setApplyDraftBio(e.target.checked);
                  }}
                  className="mt-0.5 size-4 accent-brand"
                />
                <span className="space-y-1">
                  <span className="block font-ui font-semibold text-ink">
                    {draft.bioLocked
                      ? 'Replace my existing bio with this Resume summary'
                      : 'Pre-fill my bio with this Resume summary'}
                  </span>
                  <span className="block font-body leading-relaxed text-ink-secondary">
                    &ldquo;{extraction.draftBio}&rdquo;
                  </span>
                </span>
              </label>
            </div>
          )}

          <div className="flex justify-end">
            <Button
              variant="primary"
              size="md"
              loading={isApplying}
              loadingLabel="Applying…"
              icon={CheckCircle2}
              onClick={handleApplyChecklist}
              className="min-h-[44px]"
            >
              Apply Selected to Card
            </Button>
          </div>
        </div>
      )}

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-4">
        <Button
          variant="ghost"
          size="md"
          icon={ArrowLeft}
          onClick={onBack}
          className="min-h-[44px]"
        >
          Back
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {!hasExistingResume && !resumeExtraction && (
            <Button
              variant="secondary"
              size="md"
              onClick={onSkip}
              disabled={isReadingResume || isApplying}
              className="min-h-[44px]"
            >
              Skip for now
            </Button>
          )}
          <Button
            variant="primary"
            size="md"
            icon={ArrowRight}
            iconPosition="end"
            disabled={isReadingResume || isApplying}
            onClick={onNext}
            className="min-h-[44px]"
          >
            Continue
          </Button>
        </div>
      </div>
    </Card>
  );
};
