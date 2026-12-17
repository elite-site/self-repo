import React from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { Sparkles, ExternalLink, Github } from 'lucide-react';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import { KineticHeading } from '@/shared/motion';
import { ProjectsTab, AchievementsTab, CertificatesTab } from '../components';

export const PortfolioPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-6xl space-y-8 text-left">
      {/* 1. ASYMMETRICAL PORTFOLIO SUMMARY HEADER */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <header className="space-y-3">
            <KineticHeading
              as="h1"
              indexLabel="02"
              kicker="Showcase Archive"
              className="text-headline-xl-mobile sm:text-headline-xl"
            >
              Student Portfolio
            </KineticHeading>
            <p className="max-w-2xl text-body-md text-ink-secondary">
              Curate and showcase your top GitHub open-source repositories, verified certifications, and honors for recruiter review.
            </p>
          </header>
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex h-full flex-col justify-between gap-4 shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-mono text-label-xs font-bold uppercase tracking-[0.12em] text-ink-brand">
                  <Sparkles size={14} aria-hidden="true" />
                  Recruiter Showcase
                </span>
                <span className="rounded-full border border-brand/25 bg-surface/80 px-2 py-0.5 font-mono text-label-xs font-semibold tabular-nums text-ink-brand">
                  LIVE
                </span>
              </div>
              <p className="text-body-sm leading-relaxed text-ink-secondary">
                Featured portfolio items appear directly on your public student profile and placement resume.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-brand/20 pt-3">
              <Link
                to="/profile"
                viewTransition
                className="inline-flex min-h-[44px] items-center gap-1.5 font-ui text-label-sm font-semibold text-ink-brand hover:underline"
              >
                <span>View My Profile</span>
                <ExternalLink size={13} aria-hidden="true" />
              </Link>
              <Link
                to="/github"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-edge bg-surface px-3 py-1.5 font-ui text-label-xs font-semibold text-ink hover:border-brand-ring"
              >
                <Github size={13} aria-hidden="true" />
                <span>GitHub Sync</span>
              </Link>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* 2. SECTION CONTENT */}
      <Routes>
        <Route path="/" element={<Navigate to="projects" replace />} />
        <Route path="projects" element={<ProjectsTab />} />
        <Route path="achievements" element={<AchievementsTab />} />
        <Route path="certificates" element={<CertificatesTab />} />
        <Route path="*" element={<Navigate to="projects" replace />} />
      </Routes>
    </div>
  );
};

export default PortfolioPage;
