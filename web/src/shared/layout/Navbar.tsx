import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X, LogOut, ChevronDown, ArrowRight, LayoutDashboard, Search } from 'lucide-react';
import { StudentSession } from '@/shared/types';
import { getStudentOAuthAuthorizeUrl, resolveMediaUrl } from '@/shared/api';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { MOTION_EASINGS, MOTION_SPRINGS, transitionReduced } from '@/shared/lib/motion';
import { getPhotoStyle } from '@/shared/utils/photoStyle';
import { prefetchRoute } from '@/shared/utils/prefetch';
import { useConfirm } from '@/shared/ui/ConfirmDialog';

interface NavbarProps {
  session?: StudentSession | null;
  onLogout?: () => void;
}

/**
 * The public header. Three links, one search entry point and one sign-in
 * action — the old bar carried a second brand block (the SASI logo repeated
 * the institution name next to "ELITE STUDENT PORTAL") and a single nav item,
 * so the two thirds of it that mattered were pushed to the edges.
 */
export const Navbar: React.FC<NavbarProps> = ({ session, onLogout }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const chipRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const confirm = useConfirm();
  const shouldReduce = useReducedMotion();

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const navLinks = [
    { label: 'Students', to: '/students' },
    { label: 'Events', to: '/events' },
  ];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (chipRef.current && !chipRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Navigating with the drawer open left it hanging over the new page, and the
  // page behind it kept scrolling under the visitor's finger.
  useEffect(() => {
    setMobileMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const initials = session
    ? session.student.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join('')
    : '';

  const handleLogout = async () => {
    setProfileOpen(false);
    setMobileMenuOpen(false);
    const ok = await confirm({
      title: 'Sign out?',
      description:
        'You will be signed out of the portal and returned to the home page. This cannot be undone.',
      confirmLabel: 'Sign out',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!ok) return;
    if (onLogout) onLogout();
  };

  const handleSignIn = () => {
    window.location.href = getStudentOAuthAuthorizeUrl();
  };

  return (
    <header className="sticky top-0 z-sticky w-full safe-area-pt border-b border-edge bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-canvas items-center gap-3 px-4 sm:px-8">
        <Link
          to="/"
          className="flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          aria-label="ELITE home"
        >
          <picture className="flex items-center">
            <source srcSet="/elite-logo.webp" type="image/webp" />
            <img
              src="/elite-logo.png"
              alt=""
              width="32"
              height="32"
              decoding="async"
              className="h-8 w-auto object-contain"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </picture>
          <span className="font-heading text-label-lg font-extrabold tracking-tight text-ink-brand">
            ELITE
          </span>
        </Link>

        <nav className="ml-2 hidden items-center gap-1 md:flex" aria-label="Public sections">
          {navLinks.map((link) => {
            const active = isActive(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                onMouseEnter={() => prefetchRoute(link.to)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-[44px] items-center rounded-lg px-3.5 py-2 font-ui text-label-lg transition-colors duration-quick',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                  active
                    ? 'font-semibold text-ink'
                    : 'text-ink-secondary hover:bg-surface-sunken hover:text-ink',
                )}
              >
                <span>{link.label}</span>
                {active ? (
                  shouldReduce ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 bottom-1 h-0.5 rounded-full bg-brand"
                    />
                  ) : (
                    <motion.span
                      layoutId="public-nav-active"
                      aria-hidden="true"
                      transition={MOTION_SPRINGS.tab}
                      className="absolute inset-x-3 bottom-1 h-0.5 rounded-full bg-brand"
                    />
                  )
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link
            to="/students"
            onMouseEnter={() => prefetchRoute('/students')}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-ink-secondary transition-colors duration-quick hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            aria-label="Search students"
          >
            <Search size={18} strokeWidth={1.75} aria-hidden="true" />
          </Link>

          {session ? (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                to="/dashboard"
                onMouseEnter={() => prefetchRoute('/dashboard')}
                className={cn(
                  'btn btn-primary min-h-[44px] rounded-full px-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                  !shouldReduce && 'active:scale-[0.985]',
                )}
              >
                <LayoutDashboard size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Dashboard</span>
              </Link>

              <div className="relative" ref={chipRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen((open) => !open)}
                  className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-edge px-1.5 py-1 transition-colors duration-quick hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                  aria-label="Your account"
                  aria-expanded={profileOpen}
                >
                  {session.student.photoUrl ? (
                    <span className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border border-edge bg-surface">
                      <img
                        src={resolveMediaUrl(session.student.photoUrl)}
                        alt=""
                        style={getPhotoStyle(session.student)}
                        className="h-full w-full object-cover"
                      />
                    </span>
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft font-heading text-label-md font-bold text-brand-soft-text">
                      {initials}
                    </span>
                  )}
                  <ChevronDown
                    size={14}
                    strokeWidth={2}
                    className={cn(
                      'mr-1 text-ink-muted transition-transform duration-quick',
                      profileOpen && 'rotate-180',
                    )}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                      transition={
                        shouldReduce
                          ? transitionReduced
                          : { duration: 0.16, ease: MOTION_EASINGS.snappy }
                      }
                      className="absolute right-0 z-50 mt-2 w-56 origin-top-right rounded-xl border border-edge bg-surface p-1.5 shadow-modal"
                    >
                      <div className="border-b border-edge px-3 py-2">
                        <p className="truncate font-ui text-label-md font-semibold text-ink">
                          {session.student.name}
                        </p>
                        <p className="font-mono text-label-sm tabular-nums text-ink-muted">
                          {session.student.rollNo}
                        </p>
                      </div>
                      <Link
                        to="/dashboard"
                        onClick={() => setProfileOpen(false)}
                        className="mt-1 flex min-h-[44px] items-center rounded-lg px-3 py-2 text-label-lg text-ink-secondary transition-colors duration-quick hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                      >
                        Go to dashboard
                      </Link>
                      <Link
                        to="/profile"
                        onClick={() => setProfileOpen(false)}
                        className="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-label-lg text-ink-secondary transition-colors duration-quick hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                      >
                        My profile
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-1 flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-lg border-t border-edge px-3 py-2 text-label-lg font-semibold text-status-rejected transition-colors duration-quick hover:bg-status-bg-rejected focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                      >
                        <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
                        <span>Sign out</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className={cn(
                'btn btn-primary hidden min-h-[44px] rounded-full px-5 md:inline-flex',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                !shouldReduce && 'active:scale-[0.985]',
              )}
            >
              <span>Student Sign In</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl text-ink-secondary transition-colors duration-quick hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface md:hidden"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} strokeWidth={1.75} /> : <Menu size={22} strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={
              shouldReduce
                ? transitionReduced
                : { duration: 0.18, ease: MOTION_EASINGS.snappy }
            }
            className="space-y-1 border-t border-edge bg-surface px-4 py-4 md:hidden"
          >
            {session && (
              <div className="mb-3 flex items-center gap-3 border-b border-edge pb-3">
                {session.student.photoUrl ? (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-edge bg-surface">
                    <img
                      src={resolveMediaUrl(session.student.photoUrl)}
                      alt=""
                      style={getPhotoStyle(session.student)}
                      className="h-full w-full object-cover"
                    />
                  </span>
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft font-heading text-label-md font-bold text-brand-soft-text">
                    {initials}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-ui text-label-lg font-semibold text-ink">
                    {session.student.name}
                  </p>
                  <p className="font-mono text-label-md tabular-nums text-ink-muted">
                    {session.student.rollNo}
                  </p>
                </div>
              </div>
            )}

            {navLinks.map((link) => {
              const active = isActive(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[44px] items-center rounded-xl px-3 font-ui text-label-lg transition-colors duration-quick',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
                    active
                      ? 'bg-brand-soft font-semibold text-brand-soft-text'
                      : 'text-ink-secondary hover:bg-surface-sunken hover:text-ink',
                  )}
                >
                  {link.label}
                </Link>
              );
            })}

            {session ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl px-3 font-ui text-label-lg text-ink-secondary hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                >
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-left font-ui text-label-lg font-semibold text-status-rejected hover:bg-status-bg-rejected focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                >
                  <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleSignIn();
                }}
                className={cn(
                  'btn btn-primary mt-2 min-h-[44px] w-full rounded-full',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                  !shouldReduce && 'active:scale-[0.985]',
                )}
              >
                <span>Student Sign In</span>
                <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Navbar;
