import React from 'react';
import { ChevronUp } from 'lucide-react';
import { ErrorState } from '@/shared/ui/ErrorState';
import { PublicProfileProps } from '../types';
import { usePublicStudentProfile } from '../hooks/usePublicStudentProfile';
import {
  PublicProfileNavbar,
  PublicProfileHero,
  PublicProfileAbout,
  PublicProfileSkills,
  PublicProfileProjects,
  PublicProfileEducation,
  PublicProfileContact,
  PublicProfileSkeleton,
  PublicProfileNotFound,
} from '../components';
import { CodeChefPublicSection } from '@/features/codechef';

export const PublicStudentProfilePage: React.FC<PublicProfileProps> = () => {
  const {
    student,
    loading,
    error,
    retry,
    name,
    firstName,
    restOfName,
    initials,
    profile,
    bio,
    specialQualities,
    githubSkills,
    allProjects,
    achievements,
    certificates,
    hasResume,
    introVideo,
    photo,
    resumeDownloadHref,
    imageError,
    setImageError,
    mobileMenuOpen,
    setMobileMenuOpen,
    activeSection,
    showScrollTop,
    department,
    handleShare,
  } = usePublicStudentProfile();

  if (loading) {
    return <PublicProfileSkeleton />;
  }

  if (error && !student) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-surface-canvas p-6 text-ink">
        <ErrorState
          title="Unable to load profile"
          message={error}
          onRetry={retry}
        />
      </div>
    );
  }

  if (!student) {
    return <PublicProfileNotFound />;
  }

  return (
    <div className="min-h-[100dvh] overflow-x-clip scroll-smooth bg-surface-canvas font-sans text-ink antialiased selection:bg-brand selection:text-on-primary print:bg-white print:text-black">
      <style>{`
        @media print {
          *, *::before, *::after {
            color: var(--text) !important;
            background-color: transparent !important;
            box-shadow: none !important;
            text-shadow: none !important;
            border-color: var(--border-strong) !important;
          }
        }
      `}</style>

      {/* Sticky Navbar */}
      <PublicProfileNavbar
        name={name}
        initials={initials}
        activeSection={activeSection}
        hasResume={hasResume}
        resumeDownloadHref={resumeDownloadHref}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        onShare={handleShare}
      />

      <main className="mx-auto max-w-[1200px] space-y-12 px-4 pb-20 sm:space-y-16 sm:px-6 lg:px-8 print:space-y-8 print:p-0">
        <PublicProfileHero
          student={student}
          firstName={firstName}
          restOfName={restOfName}
          name={name}
          initials={initials}
          bio={bio}
          profile={profile}
          hasResume={hasResume}
          resumeDownloadHref={resumeDownloadHref}
          photo={photo}
          imageError={imageError}
          setImageError={setImageError}
          department={department}
          projectsCount={allProjects.length}
          skillsCount={githubSkills.length}
        />

        <PublicProfileAbout
          name={name}
          bio={bio}
          specialQualities={specialQualities}
          introVideo={introVideo}
        />

        <PublicProfileSkills skills={githubSkills} />

        {student?.codechef && (
          <section className="border-t border-edge pt-10 print:break-inside-avoid">
            <CodeChefPublicSection data={student.codechef} />
          </section>
        )}

        <PublicProfileProjects projects={allProjects} />

        <PublicProfileEducation
          student={student}
          achievements={achievements}
          certificates={certificates}
          department={department}
        />

        <PublicProfileContact
          student={student}
          profile={profile}
        />
      </main>

      {/* Compact Footer */}
      <footer className="border-t border-edge py-8 text-xs text-ink-muted print:hidden">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} {name}. All rights reserved.</p>
          <p className="font-mono text-xs text-ink-muted">ELITE Portfolio Studio · SASI IT</p>
        </div>
      </footer>

      {/* Floating Scroll to Top button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-6 right-6 z-40 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-edge bg-surface-raised p-3 text-ink shadow-lg transition-colors duration-fast hover:border-edge-strong hover:bg-surface-sunken print:hidden"
          style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
          aria-label="Scroll to top"
        >
          <ChevronUp size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

export default PublicStudentProfilePage;
