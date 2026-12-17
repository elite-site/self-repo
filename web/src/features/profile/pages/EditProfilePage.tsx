import React from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { ArrowLeft, Save, CheckCircle2, Sparkles } from 'lucide-react';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { ErrorState } from '@/shared/ui/ErrorState';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { PhotoCropModal } from '@/shared/ui/PhotoCropModal';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryLayout';
import {
  BentoCard,
  KineticHeading,
  MorphActionButton,
  type MorphButtonStatus,
} from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import type { StudentOutletContext } from '@/shared/layout/AppLayout';
import { useEditProfile } from '../hooks/useEditProfile';
import { PhotoUploadSection, SocialLinksForm } from '../components';

export const EditProfilePage: React.FC = () => {
  const { onPhotoChange } = useOutletContext<StudentOutletContext>() ?? {};
  const shouldReduce = useReducedMotion();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const {
    profile,
    loading,
    loadError,
    refetch,
    isDirty,
    saving,
    uploadingPhoto,
    removingPhoto,
    photoError,
    error,
    success,
    bio,
    setBio,
    specialQualities,
    setSpecialQualities,
    githubUrl,
    setGithubUrl,
    linkedinUrl,
    setLinkedinUrl,
    leetcodeUrl,
    setLeetcodeUrl,
    codechefUrl,
    setCodechefUrl,
    hackerrankUrl,
    setHackerrankUrl,
    codeforcesUrl,
    setCodeforcesUrl,
    portfolioUrl,
    setPortfolioUrl,
    linkErrors,
    fileInputRef,
    isCropModalOpen,
    setIsCropModalOpen,
    cropImageSrc,
    handleSave,
    handlePhotoSelect,
    handleCropComplete,
    handleRemovePhoto,
  } = useEditProfile(onPhotoChange);

  if (loading) {
    return <SkeletonPage label="Loading profile editor" cards={2} rows={4} />;
  }

  if (loadError && !profile) {
    return (
      <div className="mx-auto max-w-3xl py-8">
        <ErrorState
          title="Could not load profile"
          message="We couldn't fetch your current profile data. Please retry before editing so nothing is overwritten."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const handleBackToProfile = async () => {
    if (isDirty && !saving) {
      const ok = await confirm({
        title: 'Discard unsaved changes?',
        description: 'You have unsaved edits to your profile. Leave without saving?',
        confirmLabel: 'Discard changes',
        cancelLabel: 'Keep editing',
        tone: 'danger',
      });
      if (!ok) return;
    }
    navigate('/profile', { viewTransition: true });
  };

  const saveStatus: MorphButtonStatus = saving
    ? 'loading'
    : success
      ? 'success'
      : error
        ? 'error'
        : 'idle';

  return (
    <div className="mx-auto max-w-5xl space-y-6 text-left">
      {/* 1. ASYMMETRICAL TOP BAR WITH VIEW <-> EDIT MORPH */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <BentoCard
            spotlight
            layoutId={shouldReduce ? undefined : 'profile-hero-card'}
            className="space-y-4 p-6 sm:p-8"
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <button
                  type="button"
                  onClick={() => void handleBackToProfile()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-body-sm font-semibold text-ink-secondary transition-colors duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:text-ink cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Profile
                </button>
                <KineticHeading
                  as="h1"
                  indexLabel="03"
                  kicker="Edit Mode"
                  className="text-headline-md sm:text-headline-lg"
                >
                  Edit Student Profile
                </KineticHeading>
                <p className="mt-1 text-body-sm text-ink-secondary">
                  Update your biography, showcase photo, and technical portfolio links.
                </p>
              </div>

              <MorphActionButton
                type="button"
                status={saveStatus}
                label="Save Changes"
                loadingLabel="Saving…"
                successLabel="Saved"
                errorLabel="Fix & Retry"
                icon={<Save className="h-4 w-4" aria-hidden="true" />}
                onClick={() => void handleSave()}
                className="self-start sm:self-center"
              />
            </div>

            {success && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-edge-strong bg-status-bg-approved p-4 text-body-sm text-status-approved"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" /> Profile saved successfully!
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-edge-strong bg-status-bg-rejected p-4 text-body-sm text-status-rejected"
              >
                {error}
              </div>
            )}
          </BentoCard>
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex h-full flex-col justify-between shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-2">
              <h2 className="flex items-center gap-2 font-heading text-headline-sm font-bold text-ink">
                <Sparkles size={16} className="shrink-0 text-brand" aria-hidden="true" />
                <span>Profile Guidelines</span>
              </h2>
              <p className="text-body-xs leading-relaxed text-ink-secondary">
                A clear headshot and complete LinkedIn and GitHub links significantly improve your visibility to recruiters in the public directory.
              </p>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. MASONRY EDITING SECTIONS */}
      <MasonryGrid cols={2}>
        <MasonryItem>
          <div className="space-y-6">
            <PhotoUploadSection
              profile={profile}
              uploadingPhoto={uploadingPhoto}
              removingPhoto={removingPhoto}
              photoError={photoError}
              fileInputRef={fileInputRef}
              onPhotoSelect={handlePhotoSelect}
              onRemovePhoto={handleRemovePhoto}
            />

            <BentoCard spotlight className="space-y-4 p-6 sm:p-8">
              <h2 className="font-heading text-body-md font-bold text-ink">Personal Introduction</h2>
              <div>
                <label htmlFor="bio-input" className="label">About Me (Bio)</label>
                <textarea
                  id="bio-input"
                  rows={4}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Introduce yourself, your academic passions, career goals and tech stack…"
                  className="textarea"
                />
              </div>

              <div>
                <label htmlFor="qualities-input" className="label">Special Qualities & Distinctions</label>
                <textarea
                  id="qualities-input"
                  rows={3}
                  value={specialQualities}
                  onChange={(e) => setSpecialQualities(e.target.value)}
                  placeholder="Leadership experiences, department contributions, hackathon wins, honors…"
                  className="textarea"
                />
              </div>
            </BentoCard>
          </div>
        </MasonryItem>

        <MasonryItem>
          <SocialLinksForm
            githubUrl={githubUrl}
            linkedinUrl={linkedinUrl}
            leetcodeUrl={leetcodeUrl}
            codechefUrl={codechefUrl}
            hackerrankUrl={hackerrankUrl}
            codeforcesUrl={codeforcesUrl}
            portfolioUrl={portfolioUrl}
            errors={linkErrors}
            onGithubChange={setGithubUrl}
            onLinkedinChange={setLinkedinUrl}
            onLeetcodeChange={setLeetcodeUrl}
            onCodechefChange={setCodechefUrl}
            onHackerrankChange={setHackerrankUrl}
            onCodeforcesChange={setCodeforcesUrl}
            onPortfolioChange={setPortfolioUrl}
          />
        </MasonryItem>
      </MasonryGrid>

      <PhotoCropModal
        isOpen={isCropModalOpen}
        imageSrc={cropImageSrc}
        onClose={() => setIsCropModalOpen(false)}
        onCropSave={handleCropComplete}
      />
    </div>
  );
};

export default EditProfilePage;
