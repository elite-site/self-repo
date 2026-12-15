import React from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, ChevronUp, Code2, FileText, Github, Video } from 'lucide-react';
import { ErrorState } from '@/shared/ui/ErrorState';
import { useKeyboardOpen } from '@/shared/hooks/useKeyboardOpen';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { usePublicShell } from '@/shared/layout/PublicShellContext';
import { cn } from '@/shared/lib/cn';
import { transitionFast, transitionReduced } from '@/shared/lib/motion';
import { BentoCard, CountUpNumber } from '@/shared/motion';
import { safeUrl } from '@/shared/utils/safeUrl';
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
  const { hasShell } = usePublicShell();
  const keyboardOpen = useKeyboardOpen();
  const shouldReduce = useReducedMotion();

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
        <ErrorState title="Unable to load profile" message={error} onRetry={retry} />
      </div>
    );
  }

  if (!student) {
    return <PublicProfileNotFound />;
  }

  const githubRepoCount = allProjects.filter((p) => p.source === 'GITHUB').length;
  const githubHref = safeUrl(profile.githubUrl);
  const codechefHref = safeUrl(profile.codechefUrl);
  const codechefRating = student.codechef?.currentRating ?? null;
  const hasIntroVideo = Boolean(introVideo?.streamUrl);

  return (
    <div
      className={cn(
        'min-h-[100dvh] overflow-x-clip scroll-smooth bg-surface-canvas font-sans text-ink antialiased selection:bg-brand selection:text-on-primary print:bg-white print:text-black',
        !hasShell && 'pb-24 md:pb-0',
      )}
    >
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

      {/* Scroll-Reactive Sticky Navbar */}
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

      <main className="mx-auto max-w-[1200px] space-y-12 px-4 pb-16 sm:space-y-16 sm:px-6 lg:px-8 print:space-y-8 print:p-0">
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

        {/* Proof-First Bento Telemetry Strip */}
        <section aria-label="Portfolio summary" className="print:hidden">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* GitHub Proof Tile */}
            <BentoCard interactive className="flex flex-col justify-between p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand-soft-text">
                  <Github size={17} aria-hidden="true" />
                </span>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  GitHub
                </span>
              </div>
              <div className="mt-4">
                <p className="font-display text-2xl font-bold text-ink">
                  <CountUpNumber value={githubRepoCount || githubSkills.length} />
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {githubRepoCount > 0
                    ? 'Showcased repositories'
                    : githubSkills.length > 0
                      ? 'Detected languages'
                      : 'Connect pending'}
                </p>
              </div>
              <div className="mt-4 border-t border-edge pt-3">
                {githubHref ? (
                  <a
                    href={githubHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-ink-brand hover:underline"
                  >
                    <span>Open GitHub</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                ) : (
                  <a
                    href="#projects"
                    className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-ink-secondary hover:text-ink"
                  >
                    <span>View projects</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                )}
              </div>
            </BentoCard>

            {/* CodeChef Proof Tile */}
            <BentoCard interactive className="flex flex-col justify-between p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand-soft-text">
                  <Code2 size={17} aria-hidden="true" />
                </span>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  CodeChef
                </span>
              </div>
              <div className="mt-4">
                <p className="font-display text-2xl font-bold text-ink">
                  {codechefRating !== null ? (
                    <CountUpNumber value={codechefRating} />
                  ) : (
                    <span className="font-mono text-base text-ink-muted">—</span>
                  )}
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {student.codechef?.handle
                    ? `@${student.codechef.handle}${student.codechef.stars ? ` · ${student.codechef.stars}★` : ''}`
                    : 'Competitive profile'}
                </p>
              </div>
              <div className="mt-4 border-t border-edge pt-3">
                {codechefHref ? (
                  <a
                    href={codechefHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-ink-brand hover:underline"
                  >
                    <span>View CodeChef</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                ) : (
                  <a
                    href="#skills"
                    className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-ink-secondary hover:text-ink"
                  >
                    <span>Explore stack</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                )}
              </div>
            </BentoCard>

            {/* Intro Video Proof Tile */}
            <BentoCard interactive className="flex flex-col justify-between p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand-soft-text">
                  <Video size={17} aria-hidden="true" />
                </span>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Intro Video
                </span>
              </div>
              <div className="mt-4">
                <p className="font-display text-xl font-bold text-ink">
                  {hasIntroVideo ? 'Published' : 'Not Published'}
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {hasIntroVideo ? '60s recorded pitch' : 'Awaiting video upload'}
                </p>
              </div>
              <div className="mt-4 border-t border-edge pt-3">
                <a
                  href="#about"
                  className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-ink-brand hover:underline"
                >
                  <span>{hasIntroVideo ? 'Watch introduction' : 'About student'}</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </div>
            </BentoCard>

            {/* Resume Proof Tile */}
            <BentoCard interactive className="flex flex-col justify-between p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand-soft-text">
                  <FileText size={17} aria-hidden="true" />
                </span>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Resume
                </span>
              </div>
              <div className="mt-4">
                <p className="font-display text-xl font-bold text-ink">
                  {hasResume ? 'PDF Available' : 'No Resume'}
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {hasResume ? 'Ready for recruiter preview' : 'Not uploaded yet'}
                </p>
              </div>
              <div className="mt-4 border-t border-edge pt-3">
                {hasResume && student.rollNo ? (
                  <Link
                    to={`/students/${student.rollNo}/resume`}
                    className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-ink-brand hover:underline"
                  >
                    <span>Open Resume Viewer</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                ) : (
                  <a
                    href="#education"
                    className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-ink-secondary hover:text-ink"
                  >
                    <span>View credentials</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                )}
              </div>
            </BentoCard>
          </div>
        </section>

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

        <PublicProfileContact student={student} profile={profile} />
      </main>

      {/* Compact Footer */}
      <footer className="border-t border-edge py-8 text-xs text-ink-muted print:hidden">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <p>
            © {new Date().getFullYear()} {name}. All rights reserved.
          </p>
          <p className="font-mono text-xs text-ink-muted">ELITE Portfolio Studio · SASI IT</p>
        </div>
      </footer>

      {/* Harmonized Scroll-to-Top button (clears PublicBottomTabBar + Spark on iPhone) */}
      <AnimatePresence>
        {showScrollTop && !keyboardOpen && (
          <motion.button
            type="button"
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.85, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.85, y: 10 }}
            transition={shouldReduce ? transitionReduced : transitionFast}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="fixed bottom-[calc(5.5rem+var(--safe-area-bottom))] left-4 z-40 flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-edge bg-surface-raised/95 p-3 text-ink shadow-raised backdrop-blur-md transition-colors duration-fast hover:border-edge-strong hover:bg-surface-sunken md:bottom-6 md:left-6 print:hidden"
            aria-label="Scroll to top"
          >
            <ChevronUp size={18} aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PublicStudentProfilePage;
