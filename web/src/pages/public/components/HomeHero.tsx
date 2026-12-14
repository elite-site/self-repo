import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  LogIn,
  Search,
  ArrowRight,
  Github,
  Video,
  Code2,
  ShieldCheck,
} from 'lucide-react';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/shared/lib/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { resolveMediaUrl } from '@/shared/api';

export interface HeroFeaturedStudent {
  id: string;
  name: string;
  rollNo?: string;
  year?: number;
  section?: string;
  profile?: { photoUrl?: string; bio?: string };
}

interface HomeHeroProps {
  onSignIn: () => void;
  studentTotal: number | null;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  onSearch: (e: React.FormEvent) => void;
  featuredStudents?: HeroFeaturedStudent[];
}

const SPRING_CONFIG = { stiffness: 180, damping: 24, mass: 0.6 };

const PROOF_PILLARS = [
  {
    id: 'github',
    label: 'GitHub Verified',
    detail: 'Live repo telemetry',
    icon: Github,
  },
  {
    id: 'video',
    label: '60s Video',
    detail: 'Faculty-reviewed intro',
    icon: Video,
  },
  {
    id: 'codechef',
    label: 'CodeChef Rating',
    detail: 'Competitive proof',
    icon: Code2,
  },
] as const;

export const HomeHero: React.FC<HomeHeroProps> = ({
  onSignIn,
  studentTotal,
  searchQuery,
  setSearchQuery,
  onSearch,
  featuredStudents = [],
}) => {
  const shouldReduce = useReducedMotion();
  const clusterRef = useRef<HTMLDivElement>(null);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, SPRING_CONFIG);
  const smoothY = useSpring(pointerY, SPRING_CONFIG);

  const cardShiftX = useTransform(smoothX, [-1, 1], [-10, 10]);
  const cardShiftY = useTransform(smoothY, [-1, 1], [-8, 8]);
  const ringShiftX = useTransform(smoothX, [-1, 1], [6, -6]);
  const ringShiftY = useTransform(smoothY, [-1, 1], [5, -5]);
  const satelliteShiftX = useTransform(smoothX, [-1, 1], [-16, 16]);
  const satelliteShiftY = useTransform(smoothY, [-1, 1], [-12, 12]);

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (shouldReduce || !clusterRef.current) return;
    const rect = clusterRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    pointerX.set(Math.max(-1, Math.min(1, nx)));
    pointerY.set(Math.max(-1, Math.min(1, ny)));
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const leadStudent = featuredStudents[0] ?? null;
  const secondaryStudent = featuredStudents[1] ?? null;
  const leadPhoto = leadStudent?.profile?.photoUrl
    ? resolveMediaUrl(leadStudent.profile.photoUrl)
    : null;
  const leadInitials = leadStudent
    ? leadStudent.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join('')
    : 'IT';

  return (
    <section
      className="relative overflow-hidden border-b border-edge bg-surface"
      aria-label="ELITE Student Portal — Department of Information Technology"
    >
      <div className="mx-auto max-w-canvas px-6 pb-14 pt-10 sm:px-10 sm:pb-20 sm:pt-14 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left column (7 cols): Editorial headline, live counter, inline directory search, actions */}
          <motion.div
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduce ? MOTION_DURATIONS.normal : MOTION_DURATIONS.deliberate,
              ease: MOTION_EASINGS.snappy,
            }}
            className="lg:col-span-7"
          >
            <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-ink pb-1 sm:text-5xl lg:text-[3.5rem]">
              Meet the{' '}
              <span className="italic font-bold text-ink-brand pr-1">verified</span>{' '}
              department, one portfolio at a time.
            </h1>

            <p className="mt-5 max-w-[54ch] text-body-lg leading-relaxed text-ink-secondary">
              Browse verified profiles, explore student portfolios, and register for
              department events. Sign in with your{' '}
              <code className="font-mono text-sm text-ink">@sasi.ac.in</code>{' '}
              account to publish your&nbsp;own.
            </p>

            {/* Live proof counter */}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-label-md text-ink-secondary">
              {studentTotal !== null && studentTotal > 0 ? (
                <div className="inline-flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
                  <span>
                    <span className="font-mono tabular-nums font-semibold text-ink">
                      {studentTotal.toLocaleString()}
                    </span>{' '}
                    verified portfolios live
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2">
                  <ShieldCheck size={15} className="text-ink-brand" aria-hidden="true" />
                  <span>Department of Information Technology · SASI</span>
                </div>
              )}
              <span className="hidden h-3.5 w-px bg-edge-strong sm:inline-block" aria-hidden="true" />
              <span className="font-mono text-xs text-ink-muted">
                Google Workspace SSO
              </span>
            </div>

            {/* Inline directory search right inside the hero */}
            <form onSubmit={onSearch} className="mt-7 max-w-xl">
              <label htmlFor="hero-directory-search" className="sr-only">
                Search students
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search
                    size={17}
                    strokeWidth={1.75}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="hero-directory-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Name, roll number, or skill"
                    className="input min-h-[48px] rounded-xl pl-10 text-base shadow-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-secondary min-h-[48px] shrink-0 rounded-xl px-5"
                  aria-label="Search directory"
                >
                  <span>Find</span>
                  <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </form>

            {/* Primary + single secondary action */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onSignIn}
                className="btn btn-primary min-h-[48px] rounded-xl px-6 py-3 text-base shadow-brand"
              >
                <LogIn size={18} strokeWidth={2} aria-hidden="true" />
                <span>Student sign in</span>
              </button>

              <Link
                to="/students"
                className="btn btn-secondary min-h-[48px] rounded-xl px-6 py-3 text-base"
              >
                <Users size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>Browse directory</span>
              </Link>
            </div>
          </motion.div>

          {/* Right column (5 cols): Concentric Proof Telemetry Card Cluster */}
          <motion.div
            ref={clusterRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{
              delay: shouldReduce ? 0 : 0.12,
              duration: shouldReduce ? MOTION_DURATIONS.normal : MOTION_DURATIONS.deliberate,
              ease: MOTION_EASINGS.snappy,
            }}
            className="relative flex min-h-[340px] items-center justify-center sm:min-h-[400px] lg:col-span-5"
          >
            {/* Concentric orbital detector SVG rings */}
            <motion.svg
              style={shouldReduce ? undefined : { x: ringShiftX, y: ringShiftY }}
              viewBox="0 0 420 420"
              className="pointer-events-none absolute inset-0 m-auto h-full w-full max-w-[420px]"
              aria-hidden="true"
            >
              <circle
                cx="210"
                cy="210"
                r="192"
                fill="none"
                stroke="var(--border)"
                strokeWidth="1"
                strokeDasharray="4 6"
              />
              <circle
                cx="210"
                cy="210"
                r="148"
                fill="none"
                stroke="var(--border-strong)"
                strokeWidth="1"
              />
              <circle
                cx="210"
                cy="210"
                r="102"
                fill="none"
                stroke="var(--brand)"
                strokeOpacity="0.28"
                strokeWidth="1.25"
                strokeDasharray="18 8 4 8"
              />
              {/* Crosshair coordinate axes */}
              <line x1="18" y1="210" x2="54" y2="210" stroke="var(--border-strong)" strokeWidth="1" />
              <line x1="366" y1="210" x2="402" y2="210" stroke="var(--border-strong)" strokeWidth="1" />
              <line x1="210" y1="18" x2="210" y2="54" stroke="var(--border-strong)" strokeWidth="1" />
              <line x1="210" y1="366" x2="210" y2="402" stroke="var(--border-strong)" strokeWidth="1" />
              {/* Orbital ELITE Red node */}
              <circle cx="314" cy="106" r="4" fill="var(--brand)" />
              <circle cx="98" cy="306" r="3" fill="var(--brand)" fillOpacity="0.65" />
            </motion.svg>

            {/* Primary center proof card */}
            <motion.div
              style={shouldReduce ? undefined : { x: cardShiftX, y: cardShiftY }}
              className="relative z-10 w-full max-w-[330px] rounded-2xl border border-edge bg-surface p-5 shadow-lg"
            >
              {leadStudent ? (
                <Link
                  to={`/students/${leadStudent.rollNo || leadStudent.id}`}
                  className="group block space-y-4"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-edge pb-3">
                    <span className="font-mono text-xs tabular-nums text-ink-muted">
                      {leadStudent.rollNo || 'VERIFIED'}
                    </span>
                    <span className="badge badge-brand">Live Portfolio</span>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-edge bg-brand-soft font-display text-sm font-bold text-brand-soft-text">
                      {leadPhoto ? (
                        <img
                          src={leadPhoto}
                          alt={`${leadStudent.name}'s photo`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span aria-hidden="true">{leadInitials}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold text-ink group-hover:text-ink-brand transition-colors">
                        {leadStudent.name}
                      </p>
                      <p className="font-mono text-xs tabular-nums text-ink-muted">
                        {leadStudent.year ? `Year ${leadStudent.year}` : 'IT Department'}
                        {leadStudent.section ? ` · Sec ${leadStudent.section}` : ''}
                      </p>
                    </div>
                  </div>

                  {leadStudent.profile?.bio && (
                    <p className="line-clamp-2 text-body-xs leading-relaxed text-ink-secondary">
                      {leadStudent.profile.bio}
                    </p>
                  )}

                  {secondaryStudent && (
                    <div className="flex items-center justify-between rounded-xl border border-edge bg-surface-sunken px-3 py-2 text-xs">
                      <span className="truncate font-semibold text-ink">
                        {secondaryStudent.name}
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-ink-muted">
                        {secondaryStudent.rollNo}
                      </span>
                    </div>
                  )}
                </Link>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-edge pb-3">
                    <span className="font-mono text-xs tabular-nums text-ink-muted">
                      PROOF STUDIO
                    </span>
                    <span className="badge badge-brand">SASI IT</span>
                  </div>

                  <div className="space-y-2.5">
                    {PROOF_PILLARS.map((pillar) => {
                      const Icon = pillar.icon;
                      return (
                        <div
                          key={pillar.id}
                          className="flex items-center gap-3 rounded-xl border border-edge bg-surface-sunken px-3 py-2.5"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-soft-text">
                            <Icon size={15} strokeWidth={2} aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-ink">{pillar.label}</p>
                            <p className="font-mono text-[11px] text-ink-muted">{pillar.detail}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.div>

            {/* Satellite proof badges at opposing orbital depths */}
            <motion.div
              style={shouldReduce ? undefined : { x: satelliteShiftX, y: satelliteShiftY }}
              className="pointer-events-none absolute -top-2 right-2 z-20 hidden sm:flex items-center gap-1.5 rounded-full border border-edge bg-surface-raised px-3 py-1.5 text-xs font-semibold text-ink shadow-md"
              aria-hidden="true"
            >
              <Github size={13} className="text-ink-brand" />
              <span>GitHub Verified</span>
            </motion.div>

            <motion.div
              style={shouldReduce ? undefined : { x: ringShiftX, y: satelliteShiftY }}
              className="pointer-events-none absolute bottom-2 left-0 z-20 hidden sm:flex items-center gap-1.5 rounded-full border border-edge bg-surface-raised px-3 py-1.5 text-xs font-semibold text-ink shadow-md"
              aria-hidden="true"
            >
              <Video size={13} className="text-ink-brand" />
              <span>60s Video</span>
            </motion.div>

            <motion.div
              style={shouldReduce ? undefined : { x: satelliteShiftX, y: cardShiftY }}
              className="pointer-events-none absolute -bottom-1 right-4 z-20 hidden sm:flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand-soft-text shadow-sm"
              aria-hidden="true"
            >
              <Code2 size={13} />
              <span>CodeChef Rating</span>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
