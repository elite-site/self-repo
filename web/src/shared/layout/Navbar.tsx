import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, ChevronDown, ArrowRight, LayoutDashboard } from 'lucide-react';
import { StudentSession } from '@/shared/types';
import { getStudentOAuthAuthorizeUrl, resolveMediaUrl } from '@/shared/api';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { useScrollCompact } from '@/shared/hooks/useScrollCompact';
import { cn } from '@/shared/lib/cn';
import { BrandLogo } from '@/shared/ui/BrandLogo';
import { MOTION_EASINGS, transitionFast, transitionReduced } from '@/shared/lib/motion';
import { getPhotoStyle } from '@/shared/utils/photoStyle';
import { prefetchRoute } from '@/shared/utils/prefetch';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { ThemeToggle } from './ThemeToggle';

export interface NavbarProps {
  session?: StudentSession | null;
  onLogout?: () => void;
}

const NAV_PILL_SPRING = { type: 'spring', stiffness: 420, damping: 32 } as const;

/**
 * The public header. Morphs smoothly into a detached liquid-glass floating pill
 * on scroll, uses a `layoutId="public-nav-pill"` magnetic capsule behind the
 * active section, and animates Hamburger <-> X SVG paths on mobile.
 */
export const Navbar: React.FC<NavbarProps> = ({ session, onLogout }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const chipRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const confirm = useConfirm();
  const shouldReduce = useReducedMotion();
  const { scrolled } = useScrollCompact(24);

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
    <header
      className={cn(
        'sticky top-0 w-full safe-area-pt transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
        mobileMenuOpen ? 'z-modal' : 'z-sticky',
        scrolled ? 'md:px-4 md:pt-2.5' : 'md:px-0 md:pt-0',
      )}
    >
      <div
        className={cn(
          'relative z-10 mx-auto w-full border bg-surface/90 backdrop-blur-xl transition-[max-width,border-radius,border-color,background-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          scrolled
            ? 'max-w-[1240px] border-transparent border-b-edge md:rounded-full md:border-edge-strong/70 md:bg-surface/85 md:shadow-raised'
            : 'max-w-none rounded-none border-transparent border-b-edge',
        )}
      >
        <div
          className={cn(
            'mx-auto flex items-center gap-3 transition-[height,padding,max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            scrolled ? 'h-16 max-w-[1240px] px-4 sm:px-6 md:h-14 md:px-5' : 'h-16 max-w-canvas px-6 sm:px-10',
          )}
        >
        <Link
          to="/"
          className="flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-full px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          aria-label="ELITE home"
        >
          <BrandLogo alt="" size={32} className="h-8 w-auto object-contain" hideOnError />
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
                  'relative flex min-h-[44px] items-center rounded-full px-4 py-2 font-ui text-label-lg transition-colors duration-quick',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                  active
                    ? 'font-semibold text-brand-soft-text'
                    : 'text-ink-secondary hover:text-ink',
                )}
              >
                {active ? (
                  shouldReduce ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full border border-brand/20 bg-brand-soft"
                    />
                  ) : (
                    <motion.span
                      layoutId="public-nav-pill"
                      aria-hidden="true"
                      transition={NAV_PILL_SPRING}
                      className="pointer-events-none absolute inset-0 rounded-full border border-brand/20 bg-brand-soft"
                    />
                  )
                ) : null}
                <span className="relative z-10">{link.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle className="hidden sm:flex" />

          <AnimatePresence mode="wait" initial={false}>
            {session ? (
              <motion.div
                key="auth-chip"
                initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                transition={shouldReduce ? transitionReduced : transitionFast}
                className="hidden items-center gap-2 md:flex"
              >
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
              </motion.div>
            ) : (
              <motion.button
                key="auth-signin"
                type="button"
                onClick={handleSignIn}
                initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                transition={shouldReduce ? transitionReduced : transitionFast}
                className={cn(
                  'btn btn-primary hidden min-h-[44px] rounded-full px-5 md:inline-flex',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                  !shouldReduce && 'active:scale-[0.985]',
                )}
              >
                <span>Student Sign In</span>
              </motion.button>
            )}
          </AnimatePresence>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors duration-quick hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface md:hidden"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <motion.line
                x1="4"
                x2="20"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                animate={
                  mobileMenuOpen
                    ? { y1: 12, y2: 12, rotate: 45 }
                    : { y1: 7.5, y2: 7.5, rotate: 0 }
                }
                transition={shouldReduce ? transitionReduced : NAV_PILL_SPRING}
                style={{ transformOrigin: '12px 12px' }}
              />
              <motion.line
                x1="4"
                x2="20"
                y1="12"
                y2="12"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                animate={mobileMenuOpen ? { opacity: 0, scaleX: 0 } : { opacity: 1, scaleX: 1 }}
                transition={shouldReduce ? transitionReduced : transitionFast}
                style={{ transformOrigin: '12px 12px' }}
              />
              <motion.line
                x1="4"
                x2="20"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                animate={
                  mobileMenuOpen
                    ? { y1: 12, y2: 12, rotate: -45 }
                    : { y1: 16.5, y2: 16.5, rotate: 0 }
                }
                transition={shouldReduce ? transitionReduced : NAV_PILL_SPRING}
                style={{ transformOrigin: '12px 12px' }}
              />
            </svg>
          </button>
        </div>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="navbar-mobile-backdrop"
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
            className="fixed inset-0 z-0 bg-scrim md:hidden"
          />
        )}
        {mobileMenuOpen && (
          <motion.div
            key="navbar-mobile-menu"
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
            className="absolute inset-x-0 top-full z-10 space-y-1 border-t border-edge bg-surface px-4 py-4 shadow-raised will-change-transform md:hidden"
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
                <div className="min-w-0 flex-1">
                  <p className="truncate font-ui text-label-lg font-semibold text-ink">
                    {session.student.name}
                  </p>
                  <p className="font-mono text-label-md tabular-nums text-ink-muted">
                    {session.student.rollNo}
                  </p>
                </div>
                <ThemeToggle />
              </div>
            )}

            {!session && (
              <div className="mb-2 flex items-center justify-between px-3 py-1">
                <span className="font-ui text-label-sm font-medium text-ink-muted">Appearance</span>
                <ThemeToggle />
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
