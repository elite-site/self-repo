import React from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Printer, Share2, FileText, Menu, X } from 'lucide-react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { useScrollCompact } from '@/shared/hooks/useScrollCompact';
import { cn } from '@/shared/lib/cn';
import { MOTION_EASINGS, transitionReduced } from '@/shared/lib/motion';

export interface NavLinkItem {
  id: string;
  label: string;
}

export const NAV_LINKS: NavLinkItem[] = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'education', label: 'Education' },
  { id: 'contact', label: 'Contact' },
];

interface PublicProfileNavbarProps {
  name: string;
  initials: string;
  activeSection: string;
  hasResume: boolean;
  resumeDownloadHref: string | null;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  onShare: () => void;
}

const PILL_SPRING = { type: 'spring', stiffness: 420, damping: 32 } as const;

export const PublicProfileNavbar: React.FC<PublicProfileNavbarProps> = ({
  name,
  initials,
  activeSection,
  hasResume,
  resumeDownloadHref,
  mobileMenuOpen,
  setMobileMenuOpen,
  onShare,
}) => {
  const { scrolled } = useScrollCompact(24);
  const shouldReduce = useReducedMotion();

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full safe-area-pt transition-[padding] duration-moderate print:hidden',
        scrolled ? 'px-3 pt-2 sm:px-6' : '',
      )}
    >
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="profile-mobile-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={
              shouldReduce
                ? transitionReduced
                : { duration: 0.2, ease: MOTION_EASINGS.out }
            }
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
            className="fixed inset-0 z-0 bg-scrim lg:hidden"
          />
        )}
      </AnimatePresence>

      <nav
        aria-label="Profile navigation"
        className={cn(
          'relative z-10 mx-auto transition-[max-width,border-radius,border-color,background-color,box-shadow] duration-moderate',
          scrolled
            ? 'max-w-[1160px] rounded-2xl border border-edge-strong/70 bg-surface/90 shadow-raised backdrop-blur-2xl'
            : 'max-w-full border-b border-edge bg-surface-canvas/90 backdrop-blur-xl',
        )}
      >
        <div
          className={cn(
            'relative z-10 mx-auto flex max-w-[1200px] items-center justify-between px-4 transition-[height] duration-moderate sm:px-6 lg:px-8',
            scrolled ? 'h-14' : 'h-16',
          )}
        >
          {/* Left: Directory Link + Personal Logo Mark */}
          <div className="flex items-center gap-3">
            <Link
              to="/students"
              className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface-raised hover:text-ink"
              title="Return to Student Directory"
            >
              <ArrowLeft
                size={14}
                className="transition-transform group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              <span>Directory</span>
            </Link>

            <div className="hidden h-4 w-px bg-edge-strong sm:block" aria-hidden="true" />

            <a href="#home" className="flex min-h-[44px] items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-brand font-display text-xs font-bold text-on-primary shadow-xs">
                {initials}
              </span>
              <span className="hidden font-display text-sm font-bold tracking-tight text-ink md:inline">
                {name}
              </span>
            </a>
          </div>

          {/* Center: Desktop Navigation Links with layoutId magnetic capsule */}
          <div className="hidden items-center gap-1 rounded-full border border-edge bg-surface p-1 lg:flex">
            {NAV_LINKS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className={cn(
                    'relative inline-flex min-h-[36px] items-center rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-fast',
                    isActive
                      ? 'text-brand-soft-text'
                      : 'text-ink-muted hover:text-ink',
                  )}
                >
                  {isActive ? (
                    shouldReduce ? (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-full bg-brand-soft"
                      />
                    ) : (
                      <motion.span
                        layoutId="public-profile-nav-pill"
                        aria-hidden="true"
                        transition={PILL_SPRING}
                        className="pointer-events-none absolute inset-0 rounded-full bg-brand-soft"
                      />
                    )
                  ) : null}
                  <span className="relative z-10">{item.label}</span>
                </a>
              );
            })}
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-edge bg-surface p-2 text-xs font-semibold text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink sm:px-3 sm:py-2"
              title="Save PDF / Print"
              aria-label="Save PDF or Print"
            >
              <Printer size={15} aria-hidden="true" />
              <span className="hidden sm:inline">Save PDF</span>
            </button>

            <button
              type="button"
              onClick={onShare}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-edge bg-surface p-2 text-xs font-semibold text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink sm:px-3 sm:py-2"
              title="Share portfolio"
              aria-label="Share portfolio"
            >
              <Share2 size={15} aria-hidden="true" />
              <span className="hidden sm:inline">Share</span>
            </button>

            {hasResume && resumeDownloadHref && (
              <a
                href={resumeDownloadHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary hidden min-h-[44px] rounded-lg px-3 py-2 text-xs sm:inline-flex"
              >
                <FileText size={14} aria-hidden="true" />
                <span>Resume</span>
              </a>
            )}

            {/* Mobile menu button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg p-2 text-ink-secondary hover:bg-surface-raised hover:text-ink lg:hidden"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-menu"
            >
              {mobileMenuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown menu */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              key="profile-mobile-menu"
              id="mobile-nav-menu"
              initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
              animate={
                shouldReduce
                  ? { opacity: 1, transition: transitionReduced }
                  : { opacity: 1, y: 0, transition: { duration: 0.22, ease: MOTION_EASINGS.snappy } }
              }
              exit={
                shouldReduce
                  ? { opacity: 0, transition: transitionReduced }
                  : { opacity: 0, y: -8, transition: { duration: 0.16, ease: MOTION_EASINGS.in } }
              }
              className={cn(
                'absolute inset-x-0 top-full z-10 bg-surface px-4 py-4 will-change-transform lg:hidden',
                scrolled
                  ? 'mt-2 rounded-2xl border border-edge shadow-modal'
                  : 'border-t border-edge shadow-raised',
              )}
            >
              <div className="space-y-1">
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      'flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-semibold transition-colors',
                      activeSection === item.id
                        ? 'bg-brand-soft text-brand-soft-text'
                        : 'text-ink-secondary hover:bg-surface-sunken hover:text-ink',
                    )}
                  >
                    {item.label}
                  </a>
                ))}
                {hasResume && resumeDownloadHref && (
                  <div className="border-t border-edge pt-2">
                    <a
                      href={resumeDownloadHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary min-h-[44px] w-full rounded-xl py-2.5 text-xs"
                    >
                      <FileText size={15} aria-hidden="true" />
                      <span>Download Resume PDF</span>
                    </a>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </header>
  );
};
