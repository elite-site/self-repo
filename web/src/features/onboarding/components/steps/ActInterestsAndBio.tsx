import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Search,
  Sparkles,
} from 'lucide-react';
import { resolveMediaUrl } from '@/shared/api/client';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { MOTION_SPRINGS } from '@/shared/lib/motion';
import { Avatar } from '@/shared/ui/Avatar';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Chip } from '@/shared/ui/Chip';
import { Input } from '@/shared/ui/Input';
import { PhotoCropModal } from '@/shared/ui/PhotoCropModal';
import { Textarea } from '@/shared/ui/Textarea';
import type {
  LiveCardDraftState,
  OnboardingData,
  ResumeExtractionResult,
} from '../../types';
import { MAX_MANUAL_SKILLS } from '../../utils/deriveDraftMerge';
import { onboardingSfx } from '../../utils/soundEffects';

export interface ActInterestsAndBioProps {
  student: OnboardingData['student'];
  skillCatalog: OnboardingData['skillCatalog'];
  derivedGithubSkills: OnboardingData['profile']['derivedGithubSkills'];
  resumeExtraction: ResumeExtractionResult | null;
  draft: LiveCardDraftState;
  photoPreviewUrl: string | null;
  isUploadingPhoto: boolean;
  isSaving: boolean;
  onToggleSkill: (skillId: string, skillName: string) => { added: boolean; capped: boolean };
  onChangeBio: (bio: string) => void;
  onUploadPhoto: (blob: Blob) => Promise<string | null>;
  onPhotoPreviewChange: (url: string | null) => void;
  onFieldFocus: (field: string | null) => void;
  onTyping: () => void;
  onValidationError: (message: string) => void;
  onBack: () => void;
  onSaveAndContinue: () => Promise<void>;
}

const BIO_MAX_LENGTH = 300;

export const ActInterestsAndBio: React.FC<ActInterestsAndBioProps> = ({
  student,
  skillCatalog,
  derivedGithubSkills,
  resumeExtraction,
  draft,
  photoPreviewUrl,
  isUploadingPhoto,
  isSaving,
  onToggleSkill,
  onChangeBio,
  onUploadPhoto,
  onPhotoPreviewChange,
  onFieldFocus,
  onTyping,
  onValidationError,
  onBack,
  onSaveAndContinue,
}) => {
  const shouldReduce = useReducedMotion();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeDomain, setActiveDomain] = useState<string>('ALL');
  const [cropOpen, setCropOpen] = useState(false);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const githubSkillIdSet = useMemo(
    () => new Set(derivedGithubSkills.map((g) => g.skillId)),
    [derivedGithubSkills],
  );
  const resumeSkillIdSet = useMemo(
    () => new Set((resumeExtraction?.extraction.matchedSkills ?? []).map((s) => s.id)),
    [resumeExtraction],
  );
  const selectedIdSet = useMemo(
    () => new Set(draft.selectedSkillIds),
    [draft.selectedSkillIds],
  );

  const filteredDomains = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return skillCatalog
      .filter((group) => activeDomain === 'ALL' || group.domain === activeDomain)
      .map((group) => ({
        domain: group.domain,
        skills: q
          ? group.skills.filter(
              (s) =>
                s.name.toLowerCase().includes(q) ||
                s.category.toLowerCase().includes(q),
            )
          : group.skills,
      }))
      .filter((group) => group.skills.length > 0);
  }, [skillCatalog, activeDomain, searchQuery]);

  const topStackLabel = useMemo(() => {
    const names = draft.mergedSkills.slice(0, 3).map((s) => s.name);
    if (names.length === 0) return 'modern web & backend systems';
    return names.join(', ');
  }, [draft.mergedSkills]);

  const bioStarters = useMemo(
    () => [
      `Year ${student.year} ${student.branch || 'Engineering'} student building with ${topStackLabel}. Always excited to ship practical software and collaborate on impactful projects.`,
      `Aspiring software engineer in Year ${student.year} (${student.branch || 'Tech'}) focused on ${topStackLabel}, clean architecture, and solving real-world problems.`,
      `Curious builder exploring ${topStackLabel}. Looking for internships, hackathons, and open-source teams where I can learn fast and contribute.`,
    ],
    [student.year, student.branch, topStackLabel],
  );

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onValidationError('Please select a valid image file (PNG, JPG, or WebP).');
      e.target.value = '';
      return;
    }

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;
    setCropSrc(nextUrl);
    setCropOpen(true);
    e.target.value = '';
  };

  const handleCropSave = async (croppedBlob: Blob) => {
    setCropOpen(false);
    const localPreview = URL.createObjectURL(croppedBlob);
    onPhotoPreviewChange(localPreview);
    await onUploadPhoto(croppedBlob);
  };

  const avatarSrc = photoPreviewUrl
    ? photoPreviewUrl
    : student.photoUrl
      ? resolveMediaUrl(student.photoUrl)
      : undefined;

  return (
    <Card className="space-y-6 p-5 sm:p-6">
      <div>
        <h2 className="font-heading text-headline-sm font-bold text-ink">
          Shape your stack, bio &amp; headshot
        </h2>
        <p className="mt-1 font-body text-sm text-ink-secondary">
          Tap the skills you love—every selection lights up your Live Card and helps recruiters discover you.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-edge bg-surface-sunken/50 px-3 py-2">
            <p className="font-ui text-xs font-semibold text-ink">Certificates (what to add)</p>
            <p className="mt-0.5 font-body text-[11px] text-ink-secondary">
              Course/professional certificates (issuer + skill). Add them from your profile/resume builder after onboarding.
            </p>
          </div>
          <div className="rounded-lg border border-edge bg-surface-sunken/50 px-3 py-2">
            <p className="font-ui text-xs font-semibold text-ink">Achievements (what to add)</p>
            <p className="mt-0.5 font-body text-[11px] text-ink-secondary">
              Hackathon wins, awards, leadership, scholarships—include a short impact description.
            </p>
          </div>
        </div>
      </div>

      {/* Netflix-style Categorized Interest Matrix */}
      <section aria-labelledby="skills-matrix-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="skills-matrix-heading" className="font-ui text-sm font-bold text-ink">
            Interest &amp; Skill Matrix
          </h3>
          <span className="rounded-full border border-edge bg-surface-sunken px-3 py-1 font-mono text-xs font-semibold text-ink-secondary">
            {draft.selectedSkillIds.length} / {MAX_MANUAL_SKILLS} selected
            {derivedGithubSkills.length > 0 ? ` · ${derivedGithubSkills.length} GitHub ✓` : ''}
          </span>
        </div>

        <Input
          label="Search skills"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter by React, Python, Docker, TypeScript…"
          icon={<Search className="size-4" />}
          inputClassName="min-h-[44px]"
        />

        {/* Domain Filter Tabs */}
        {skillCatalog.length > 1 && (
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Skill domains">
            <button
              type="button"
              role="tab"
              aria-selected={activeDomain === 'ALL'}
              onClick={() => setActiveDomain('ALL')}
              className={cn(
                'relative min-h-[44px] rounded-full border px-3.5 py-1.5 font-ui text-xs font-semibold transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
                activeDomain === 'ALL'
                  ? 'border-brand text-ink-brand'
                  : 'border-edge bg-surface text-ink-secondary hover:bg-surface-sunken',
              )}
            >
              {activeDomain === 'ALL' && (
                <motion.span
                  layoutId={shouldReduce ? undefined : 'skill-domain-tab'}
                  transition={shouldReduce ? { duration: 0 } : MOTION_SPRINGS.tab}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-brand-soft"
                />
              )}
              <span className="relative z-10">All Domains</span>
            </button>
            {skillCatalog.map((group) => {
              const isTabActive = activeDomain === group.domain;
              return (
                <button
                  key={group.domain}
                  type="button"
                  role="tab"
                  aria-selected={isTabActive}
                  onClick={() => setActiveDomain(group.domain)}
                  className={cn(
                    'relative min-h-[44px] rounded-full border px-3.5 py-1.5 font-ui text-xs font-semibold transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
                    isTabActive
                      ? 'border-brand text-ink-brand'
                      : 'border-edge bg-surface text-ink-secondary hover:bg-surface-sunken',
                  )}
                >
                  {isTabActive && (
                    <motion.span
                      layoutId={shouldReduce ? undefined : 'skill-domain-tab'}
                      transition={shouldReduce ? { duration: 0 } : MOTION_SPRINGS.tab}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-brand-soft"
                    />
                  )}
                  <span className="relative z-10">{group.domain}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Categorized Chip Matrix */}
        {filteredDomains.length > 0 ? (
          <div className="max-h-72 space-y-4 overflow-y-auto rounded-xl border border-edge bg-surface-sunken/40 p-3.5">
            {filteredDomains.map((group) => (
              <div key={group.domain} className="space-y-2">
                <p className="font-ui text-xs font-bold uppercase tracking-wider text-ink-muted">
                  {group.domain}
                </p>
                <div className="flex flex-wrap gap-2">
                  {group.skills.map((skill) => {
                    const isGithub = githubSkillIdSet.has(skill.id);
                    const isResume = resumeSkillIdSet.has(skill.id);
                    const isSelected = selectedIdSet.has(skill.id) || isGithub;
                    const badgeLabel = isGithub
                      ? `${skill.name} ✓`
                      : isResume
                        ? `${skill.name} ✦`
                        : skill.name;

                    return (
                      <Chip
                        key={skill.id}
                        label={badgeLabel}
                        selected={isSelected}
                        disabled={isGithub}
                        title={
                          isGithub
                            ? 'Verified automatically from your GitHub repositories'
                            : isResume
                              ? 'Detected in your Resume PDF'
                              : `Toggle ${skill.name}`
                        }
                        onClick={() => {
                          const outcome = onToggleSkill(skill.id, skill.name);
                          if (outcome.capped) {
                            onboardingSfx.gentleError();
                            onValidationError(
                              `You can select up to ${MAX_MANUAL_SKILLS} manual skills.`,
                            );
                            return;
                          }
                          onboardingSfx.chipTap();
                        }}
                        className="min-h-[44px]"
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-edge bg-surface-sunken/40 p-4 text-center text-xs text-ink-muted">
            No skills match &ldquo;{searchQuery}&rdquo;. Try another keyword or clear the filter.
          </div>
        )}
      </section>

      {/* Bio Editor + 1-Click Notion-Style Starters */}
      <section aria-labelledby="bio-editor-heading" className="space-y-3 border-t border-edge pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="bio-editor-heading" className="font-ui text-sm font-bold text-ink">
            Headline &amp; Short Bio
          </h3>
          <span
            className={cn(
              'font-mono text-xs tabular-nums',
              draft.biography.length >= BIO_MAX_LENGTH ? 'text-danger' : 'text-ink-muted',
            )}
          >
            {draft.biography.length}/{BIO_MAX_LENGTH}
          </span>
        </div>

        <div className="space-y-1.5">
          <p className="inline-flex items-center gap-1.5 font-ui text-xs font-semibold text-ink-muted">
            <Sparkles className="size-3.5 text-ink-brand" aria-hidden="true" />
            <span>1-Click Bio Starters:</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {bioStarters.map((starter, index) => (
              <button
                key={index}
                type="button"
                onClick={() => {
                  onboardingSfx.chipTap();
                  onChangeBio(starter.slice(0, BIO_MAX_LENGTH));
                }}
                className="min-h-[44px] rounded-lg border border-edge bg-surface-sunken/70 px-3 py-2 text-left font-body text-xs text-ink-secondary transition-colors hover:border-brand-ring hover:bg-brand-soft/40 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
              >
                {index === 0 ? 'Builder Focus' : index === 1 ? 'Placement Ready' : 'Open & Curious'}
              </button>
            ))}
          </div>
        </div>

        <Textarea
          label="About you"
          value={draft.biography}
          maxLength={BIO_MAX_LENGTH}
          rows={3}
          placeholder="Tell recruiters what you enjoy building and what you're looking for…"
          onFocus={() => onFieldFocus('biography')}
          onBlur={() => onFieldFocus(null)}
          onChange={(e) => {
            onTyping();
            onChangeBio(e.target.value.slice(0, BIO_MAX_LENGTH));
          }}
        />
      </section>

      {/* Quick Profile Photo Upload & Crop */}
      <section aria-labelledby="photo-quick-heading" className="space-y-3 border-t border-edge pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-edge bg-surface-sunken/50 p-3.5">
          <div className="flex items-center gap-3">
            <Avatar
              name={student.name || student.firstName}
              src={avatarSrc}
              size="lg"
              className="ring-2 ring-brand-ring/30"
            />
            <div>
              <h3 id="photo-quick-heading" className="font-ui text-sm font-bold text-ink">
                Profile Headshot
              </h3>
              <p className="font-body text-xs text-ink-secondary">
                {draft.hasPhoto
                  ? 'Photo looks great on your Live Card!'
                  : 'Add a clear headshot so recruiters recognize you at a glance.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {draft.hasPhoto && (
              <span className="hidden items-center gap-1 rounded-full bg-status-bg-approved px-2.5 py-1 font-ui text-xs font-semibold text-status-approved sm:inline-flex">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                Added
              </span>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoFileChange}
              className="sr-only"
              aria-hidden="true"
              tabIndex={-1}
            />
            <Button
              variant="secondary"
              size="md"
              loading={isUploadingPhoto}
              loadingLabel="Uploading…"
              icon={Camera}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px]"
            >
              {draft.hasPhoto ? 'Change Photo' : 'Upload & Crop'}
            </Button>
          </div>
        </div>
      </section>

      <PhotoCropModal
        isOpen={cropOpen}
        imageSrc={cropSrc}
        isSaving={isUploadingPhoto}
        onClose={() => setCropOpen(false)}
        onChooseDifferent={() => {
          setCropOpen(false);
          fileInputRef.current?.click();
        }}
        onCropSave={handleCropSave}
      />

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

        <Button
          variant="primary"
          size="md"
          loading={isSaving}
          loadingLabel="Saving…"
          icon={ArrowRight}
          iconPosition="end"
          onClick={onSaveAndContinue}
          className="min-h-[44px]"
        >
          Save &amp; Continue
        </Button>
      </div>
    </Card>
  );
};
