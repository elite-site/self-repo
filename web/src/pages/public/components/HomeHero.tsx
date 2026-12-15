import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  LogIn,
  Search,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Github,
  Linkedin,
  FileText,
  Video,
  Globe,
  Code2,
  FolderGit2,
  Award,
} from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { resolveMediaUrl } from '@/shared/api';
import { safeUrl } from '@/shared/utils/safeUrl';
import { publicProfileApi } from '@/features/public-profile/api';
import type { PublicStudent } from '@/features/public-profile/types';
import { BentoCard, KineticHeading, MorphActionButton, MorphBlob } from '@/shared/motion';
import { SparkMascot } from '@/shared/mascot';
import type { SparkMood } from '@/shared/mascot';
import {
  CodeChefIcon,
  CodeforcesIcon,
  HackerRankIcon,
  LeetCodeIcon,
} from '@/shared/ui/PlatformIcons';

export interface HeroFeaturedStudent {
  id: string;
  name: string;
  rollNo?: string;
  year?: number;
  section?: string;
  skills?: string[];
  profile?: { photoUrl?: string; bio?: string };
}

interface HomeHeroProps {
  onSignIn: () => void;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  onSearch: (e: React.FormEvent) => void;
  featuredStudents?: HeroFeaturedStudent[];
}

interface StudentAccent {
  hex: string;
  soft: string;
}

interface OrbitLinkItem {
  id: string;
  label: string;
  href: string;
  external?: boolean;
  icon: React.ReactNode;
}

const SMOOTH_EASE = [0.22, 1, 0.36, 1] as const;
const SPRING_CONFIG = { stiffness: 120, damping: 24, mass: 0.7 };
const ROTATE_INTERVAL_MS = 5500;

const STUDENT_ACCENTS: readonly StudentAccent[] = [
  { hex: '#F43F5E', soft: 'rgba(244, 63, 94, 0.16)' },
  { hex: '#3B82F6', soft: 'rgba(59, 130, 246, 0.16)' },
  { hex: '#10B981', soft: 'rgba(16, 185, 129, 0.16)' },
  { hex: '#8B5CF6', soft: 'rgba(139, 92, 246, 0.16)' },
  { hex: '#F59E0B', soft: 'rgba(245, 158, 11, 0.16)' },
  { hex: '#06B6D4', soft: 'rgba(6, 182, 212, 0.16)' },
];

// Non-linear orbital perimeter slots around the center student card.
const ORBIT_SLOTS = [
  {
    pos: '-top-3 right-3 sm:right-5',
    driftX: [0, 8, -4, 0],
    driftY: [0, -7, 4, 0],
    duration: 5.2,
  },
  {
    pos: 'top-[26%] -right-3 sm:-right-4',
    driftX: [0, -7, 6, 0],
    driftY: [0, 9, -5, 0],
    duration: 6.1,
  },
  {
    pos: 'bottom-6 -right-2 sm:right-1',
    driftX: [0, 6, -8, 0],
    driftY: [0, -8, 5, 0],
    duration: 4.8,
  },
  {
    pos: 'bottom-3 left-1 sm:left-3',
    driftX: [0, -8, 5, 0],
    driftY: [0, 6, -7, 0],
    duration: 5.6,
  },
  {
    pos: 'bottom-[34%] -left-3 sm:-left-4',
    driftX: [0, 7, -6, 0],
    driftY: [0, -6, 8, 0],
    duration: 6.4,
  },
  {
    pos: '-top-4 left-[42%]',
    driftX: [0, -6, 7, 0],
    driftY: [0, 5, -6, 0],
    duration: 5.0,
  },
] as const;

const FALLBACK_LINK_PILLARS: readonly Omit<OrbitLinkItem, 'href'>[] = [
  { id: 'github', label: 'GitHub', icon: <Github size={13} /> },
  { id: 'linkedin', label: 'LinkedIn', icon: <Linkedin size={13} /> },
  { id: 'resume', label: 'Resume', icon: <FileText size={13} /> },
  { id: 'video', label: '60s Video', icon: <Video size={13} /> },
  { id: 'codechef', label: 'CodeChef', icon: <CodeChefIcon className="h-3.5 w-3.5" /> },
];

function hashKey(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getStudentAccent(student: HeroFeaturedStudent | null): StudentAccent {
  if (!student) return STUDENT_ACCENTS[0];
  const idx = hashKey(student.rollNo || student.id || student.name) % STUDENT_ACCENTS.length;
  return STUDENT_ACCENTS[idx];
}

function buildStudentOrbitLinks(
  student: HeroFeaturedStudent | null,
  detail: PublicStudent | undefined,
): OrbitLinkItem[] {
  if (!student) return [];
  const rollKey = student.rollNo || student.id;
  const profilePath = `/students/${encodeURIComponent(rollKey)}`;
  const links: OrbitLinkItem[] = [];
  const prof = detail?.profile;
  const githubAccount = (detail as (PublicStudent & { githubAccount?: { username?: string } | null }) | undefined)?.githubAccount;

  const githubHref = safeUrl(
    prof?.githubUrl ||
      (githubAccount?.username ? `https://github.com/${githubAccount.username}` : null),
  );
  if (githubHref) {
    links.push({
      id: 'github',
      label: 'GitHub',
      href: githubHref,
      external: true,
      icon: <Github size={13} />,
    });
  }

  const linkedinHref = safeUrl(prof?.linkedinUrl);
  if (linkedinHref) {
    links.push({
      id: 'linkedin',
      label: 'LinkedIn',
      href: linkedinHref,
      external: true,
      icon: <Linkedin size={13} />,
    });
  }

  const firstResume = detail?.resumes?.[0];
  if (firstResume?.viewUrl || firstResume?.fileUrl) {
    links.push({
      id: 'resume',
      label: 'Resume',
      href: `${profilePath}/resume`,
      icon: <FileText size={13} />,
    });
  }

  if (detail?.introVideo?.streamUrl) {
    links.push({
      id: 'video',
      label: '60s Video',
      href: profilePath,
      icon: <Video size={13} />,
    });
  }

  const codechefHref = safeUrl(
    prof?.codechefUrl ||
      (detail?.codechef?.handle
        ? `https://www.codechef.com/users/${detail.codechef.handle}`
        : null),
  );
  if (codechefHref) {
    links.push({
      id: 'codechef',
      label: detail?.codechef?.currentRating
        ? `CodeChef · ${detail.codechef.currentRating}`
        : 'CodeChef',
      href: codechefHref,
      external: true,
      icon: <CodeChefIcon className="h-3.5 w-3.5" />,
    });
  }

  const leetcodeHref = safeUrl(prof?.leetcodeUrl);
  if (leetcodeHref) {
    links.push({
      id: 'leetcode',
      label: 'LeetCode',
      href: leetcodeHref,
      external: true,
      icon: <LeetCodeIcon className="h-3.5 w-3.5" />,
    });
  }

  const portfolioHref = safeUrl(prof?.portfolioUrl);
  if (portfolioHref) {
    links.push({
      id: 'portfolio',
      label: 'Portfolio',
      href: portfolioHref,
      external: true,
      icon: <Globe size={13} />,
    });
  }

  const hackerrankHref = safeUrl(prof?.hackerrankUrl);
  if (hackerrankHref) {
    links.push({
      id: 'hackerrank',
      label: 'HackerRank',
      href: hackerrankHref,
      external: true,
      icon: <HackerRankIcon className="h-3.5 w-3.5" />,
    });
  }

  const codeforcesHref = safeUrl(prof?.codeforcesUrl);
  if (codeforcesHref) {
    links.push({
      id: 'codeforces',
      label: 'Codeforces',
      href: codeforcesHref,
      external: true,
      icon: <CodeforcesIcon className="h-3.5 w-3.5" />,
    });
  }

  // If the student has additional real portfolio sections or skills, include up to 5 total pills.
  const projectCount =
    (detail?.projects?.length ?? 0) + (detail?.githubProjects?.length ?? 0);
  if (links.length < 5 && projectCount > 0) {
    links.push({
      id: 'projects',
      label: 'Projects',
      href: profilePath,
      icon: <FolderGit2 size={13} />,
    });
  }

  if (links.length < 5 && (detail?.certificates?.length ?? 0) > 0) {
    links.push({
      id: 'certificates',
      label: 'Certificates',
      href: profilePath,
      icon: <Award size={13} />,
    });
  }

  if (links.length < 4 && student.skills && student.skills.length > 0) {
    for (const skill of student.skills.slice(0, 4 - links.length)) {
      links.push({
        id: `skill-${skill}`,
        label: skill,
        href: `/students?search=${encodeURIComponent(skill)}`,
        icon: <Code2 size={13} />,
      });
    }
  }

  // Always offer direct portfolio access if a student hasn't added external links yet.
  if (links.length === 0) {
    links.push({
      id: 'profile',
      label: 'Portfolio',
      href: profilePath,
      icon: <ArrowUpRight size={13} />,
    });
  }

  // Seeded order per student so different students surface varied links around the orbit.
  return [...links]
    .sort((a, b) => hashKey(`${rollKey}:${a.id}`) - hashKey(`${rollKey}:${b.id}`))
    .slice(0, ORBIT_SLOTS.length);
}

export const HomeHero: React.FC<HomeHeroProps> = ({
  onSignIn,
  searchQuery,
  setSearchQuery,
  onSearch,
  featuredStudents = [],
}) => {
  const shouldReduce = useReducedMotion();
  const queryClient = useQueryClient();
  const clusterRef = useRef<HTMLDivElement>(null);
  const [heroSparkMood, setHeroSparkMood] = useState<SparkMood | null>(null);
  const [signInStatus, setSignInStatus] = useState<'idle' | 'loading'>('idle');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isClusterPaused, setIsClusterPaused] = useState(false);

  const safeCount = featuredStudents.length;
  const currentIndex = safeCount > 0 ? activeIndex % safeCount : 0;
  const activeStudent = safeCount > 0 ? featuredStudents[currentIndex] : null;
  const activeRollKey = activeStudent?.rollNo || activeStudent?.id || '';

  // Auto-rotate featured students smoothly over time; pauses while interacting.
  useEffect(() => {
    if (shouldReduce || safeCount <= 1 || isClusterPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % safeCount);
    }, ROTATE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [shouldReduce, safeCount, isClusterPaused]);

  // Fetch full public profile for the active student so bio & real links match them.
  const { data: activeProfile } = useQuery({
    queryKey: ['public', 'student', activeRollKey],
    queryFn: () => publicProfileApi.getPublicStudent(activeRollKey),
    enabled: Boolean(activeRollKey),
    staleTime: 60_000,
    retry: false,
  });

  // Prefetch the next student in the rotation for instant transitions.
  useEffect(() => {
    if (safeCount <= 1) return;
    const nextStudent = featuredStudents[(currentIndex + 1) % safeCount];
    const nextRollKey = nextStudent?.rollNo || nextStudent?.id;
    if (!nextRollKey) return;
    void queryClient.prefetchQuery({
      queryKey: ['public', 'student', nextRollKey],
      queryFn: () => publicProfileApi.getPublicStudent(nextRollKey),
      staleTime: 60_000,
    });
  }, [currentIndex, featuredStudents, queryClient, safeCount]);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, SPRING_CONFIG);
  const smoothY = useSpring(pointerY, SPRING_CONFIG);

  const cardShiftX = useTransform(smoothX, [-1, 1], [-8, 8]);
  const cardShiftY = useTransform(smoothY, [-1, 1], [-6, 6]);
  const ringShiftX = useTransform(smoothX, [-1, 1], [5, -5]);
  const ringShiftY = useTransform(smoothY, [-1, 1], [4, -4]);
  const satelliteShiftX = useTransform(smoothX, [-1, 1], [-12, 12]);
  const satelliteShiftY = useTransform(smoothY, [-1, 1], [-9, 9]);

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
    setHeroSparkMood(null);
    setIsClusterPaused(false);
  };

  const activeSparkMood: SparkMood =
    heroSparkMood ?? (searchQuery.trim().length > 0 ? 'curious' : 'greeting');

  const handleSignInClick = () => {
    setSignInStatus('loading');
    onSignIn();
  };

  const handlePrevStudent = () => {
    if (safeCount <= 1) return;
    setActiveIndex((prev) => (prev - 1 + safeCount) % safeCount);
  };

  const handleNextStudent = () => {
    if (safeCount <= 1) return;
    setActiveIndex((prev) => (prev + 1) % safeCount);
  };

  const studentAccent = useMemo(() => getStudentAccent(activeStudent), [activeStudent]);

  const orbitLinks = useMemo(
    () => buildStudentOrbitLinks(activeStudent, activeProfile),
    [activeStudent, activeProfile],
  );

  const resolvedPhotoUrl = activeProfile?.profile?.photoUrl || activeStudent?.profile?.photoUrl;
  const leadPhoto = resolvedPhotoUrl ? resolveMediaUrl(resolvedPhotoUrl) : null;

  const resolvedBio =
    activeProfile?.profile?.biography ||
    activeProfile?.profile?.bio ||
    activeStudent?.profile?.bio ||
    null;

  const resolvedSkills = useMemo(() => {
    const profileSkills = (activeProfile?.profile?.skills || [])
      .map((sk) => (typeof sk === 'string' ? sk : sk.skill?.name || sk.name || ''))
      .filter(Boolean);
    const merged = profileSkills.length > 0 ? profileSkills : activeStudent?.skills || [];
    return merged.slice(0, 3);
  }, [activeProfile, activeStudent]);

  const leadInitials = activeStudent
    ? activeStudent.name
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
      {/* Ambient kinetic MorphBlob aura synced to active student accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-[440px] w-[440px] opacity-85 sm:right-0 sm:h-[540px] sm:w-[540px]"
      >
        <MorphBlob
          tone="brand"
          activeIndex={currentIndex}
          autoCycle={safeCount <= 1}
          accentColor={studentAccent.hex}
          className="h-full w-full"
        />
      </div>

      <div className="relative mx-auto max-w-canvas px-6 pb-14 pt-10 sm:px-10 sm:pb-20 sm:pt-14 lg:pb-24 lg:pt-20">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left column (7 cols): Headline, clean intro, inline directory search, actions */}
          <motion.div
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduce ? 0.2 : 0.6,
              ease: SMOOTH_EASE,
            }}
            className="lg:col-span-7"
          >
            <KineticHeading
              as="h1"
              kicker="SASI IT · STUDENT SHOWCASE"
              className="pb-1 text-[clamp(2.25rem,4.8vw,3.75rem)] leading-[1.06] tracking-[-0.04em]"
            >
              Meet the{' '}
              <span className="italic font-bold text-ink-brand pr-1">IT</span>{' '}
              department, one portfolio at a time.
            </KineticHeading>

            <p className="mt-5 max-w-[54ch] text-body-lg leading-relaxed text-ink-secondary">
              Browse student profiles, explore portfolios, and register for
              department events. Sign in with your{' '}
              <code className="font-mono text-sm text-ink">@sasi.ac.in</code>{' '}
              account to publish your&nbsp;own.
            </p>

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
                >
                  <span>Find</span>
                  <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </form>

            {/* Primary + single secondary action */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <MorphActionButton
                variant="primary"
                status={signInStatus}
                label="Student sign in"
                loadingLabel="Connecting"
                icon={<LogIn size={18} strokeWidth={2} aria-hidden="true" />}
                onClick={handleSignInClick}
                className="min-h-[48px] rounded-xl px-6 py-3 text-base"
              />

              <Link
                to="/students"
                className="btn btn-secondary min-h-[48px] rounded-xl px-6 py-3 text-base"
              >
                <Users size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>Browse directory</span>
              </Link>
            </div>
          </motion.div>

          {/* Right column (5 cols): Rotatable Single-Student Showcase + Orbiting Links + Matched Abstract */}
          <motion.div
            ref={clusterRef}
            onPointerMove={handlePointerMove}
            onPointerEnter={() => setIsClusterPaused(true)}
            onPointerLeave={handlePointerLeave}
            onFocusCapture={() => setIsClusterPaused(true)}
            onBlurCapture={(e) => {
              if (!clusterRef.current?.contains(e.relatedTarget as Node)) {
                setIsClusterPaused(false);
              }
            }}
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{
              delay: shouldReduce ? 0 : 0.1,
              duration: shouldReduce ? 0.2 : 0.65,
              ease: SMOOTH_EASE,
            }}
            className="relative flex min-h-[380px] flex-col items-center justify-center sm:min-h-[430px] lg:col-span-5"
          >
            {/* Matched ambient glow behind center card */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-6 m-auto rounded-full blur-3xl transition-colors duration-700"
              style={{ backgroundColor: studentAccent.soft }}
            />

            <MorphBlob
              tone="subtle"
              activeIndex={currentIndex}
              autoCycle={safeCount <= 1}
              accentColor={studentAccent.hex}
              className="pointer-events-none absolute inset-0 m-auto h-[350px] w-[350px] sm:h-[400px] sm:w-[400px]"
            />

            {/* Gently rotating concentric orbital SVG rings */}
            <motion.svg
              style={shouldReduce ? undefined : { x: ringShiftX, y: ringShiftY }}
              animate={shouldReduce ? undefined : { rotate: 360 }}
              transition={
                shouldReduce
                  ? undefined
                  : { duration: 72, ease: 'linear', repeat: Infinity }
              }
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
                stroke={studentAccent.hex}
                strokeOpacity="0.34"
                strokeWidth="1.25"
                strokeDasharray="18 8 4 8"
                style={{ transition: 'stroke 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
              <circle
                cx="314"
                cy="106"
                r="4.5"
                fill={studentAccent.hex}
                style={{ transition: 'fill 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
              <circle
                cx="98"
                cy="306"
                r="3.5"
                fill={studentAccent.hex}
                fillOpacity="0.7"
                style={{ transition: 'fill 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            </motion.svg>

            {/* Primary center card — ONE student at a time, rotatable */}
            <motion.div
              style={shouldReduce ? undefined : { x: cardShiftX, y: cardShiftY }}
              className="relative z-10 w-full max-w-[332px]"
            >
              <BentoCard interactive className="p-5 shadow-raised">
                {activeStudent ? (
                  <div>
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={activeStudent.id}
                        initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
                        transition={{
                          duration: shouldReduce ? 0.15 : 0.4,
                          ease: SMOOTH_EASE,
                        }}
                      >
                        <Link
                          to={`/students/${activeRollKey}`}
                          className="group block space-y-4 focus-visible:outline-none"
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-edge pb-3">
                            <span className="font-mono text-xs tabular-nums text-ink-muted">
                              {activeStudent.rollNo || 'SASI IT'}
                            </span>
                            <span
                              className="inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold"
                              style={{
                                backgroundColor: studentAccent.soft,
                                color: studentAccent.hex,
                              }}
                            >
                              {activeStudent.year ? `Year ${activeStudent.year}` : 'IT Dept'}
                              {activeStudent.section ? ` · Sec ${activeStudent.section}` : ''}
                            </span>
                          </div>

                          <div className="flex items-center gap-3.5">
                            <div
                              className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-brand-soft font-display text-sm font-bold text-brand-soft-text transition-colors duration-500"
                              style={{ borderColor: studentAccent.hex }}
                            >
                              {leadPhoto ? (
                                <img
                                  src={leadPhoto}
                                  alt={`${activeStudent.name}'s photo`}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <span aria-hidden="true">{leadInitials}</span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-display text-base font-bold text-ink transition-colors group-hover:text-ink-brand">
                                {activeStudent.name}
                              </p>
                              <p className="font-mono text-xs text-ink-muted">
                                Information Technology
                              </p>
                            </div>
                          </div>

                          {resolvedBio ? (
                            <p className="line-clamp-2 min-h-[2.6rem] text-body-xs leading-relaxed text-ink-secondary">
                              {resolvedBio}
                            </p>
                          ) : resolvedSkills.length > 0 ? (
                            <p className="line-clamp-2 min-h-[2.6rem] text-body-xs leading-relaxed text-ink-secondary">
                              Building with {resolvedSkills.join(', ')}.
                            </p>
                          ) : (
                            <p className="line-clamp-2 min-h-[2.6rem] text-body-xs leading-relaxed text-ink-secondary">
                              Student portfolio at SASI Department of Information Technology.
                            </p>
                          )}

                          {resolvedSkills.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {resolvedSkills.map((skill) => (
                                <span
                                  key={skill}
                                  className="rounded-full border border-edge bg-surface-sunken px-2.5 py-0.5 font-mono text-[11px] text-ink-secondary"
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>
                          )}
                        </Link>
                      </motion.div>
                    </AnimatePresence>

                    {/* Footer: Portfolio link + rotation controls */}
                    <div className="mt-4 flex items-center justify-between border-t border-edge pt-3">
                      <Link
                        to={`/students/${activeRollKey}`}
                        className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-ink-brand transition-colors hover:text-brand-hover"
                      >
                        <span>View portfolio</span>
                        <ArrowUpRight size={14} strokeWidth={2} aria-hidden="true" />
                      </Link>

                      {safeCount > 1 && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={handlePrevStudent}
                            aria-label="Previous student"
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-edge bg-surface-sunken text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink"
                          >
                            <ChevronLeft size={14} aria-hidden="true" />
                          </button>
                          <div className="flex items-center gap-1 px-1" aria-hidden="true">
                            {featuredStudents.slice(0, 6).map((s, idx) => {
                              const isActive = idx === currentIndex % Math.min(safeCount, 6);
                              return (
                                <button
                                  key={s.id}
                                  type="button"
                                  tabIndex={-1}
                                  onClick={() => setActiveIndex(idx)}
                                  className="h-1.5 rounded-full transition-all duration-300"
                                  style={{
                                    width: isActive ? 14 : 6,
                                    backgroundColor: isActive ? studentAccent.hex : 'var(--border-strong)',
                                  }}
                                />
                              );
                            })}
                          </div>
                          <button
                            type="button"
                            onClick={handleNextStudent}
                            aria-label="Next student"
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-edge bg-surface-sunken text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink"
                          >
                            <ChevronRight size={14} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-edge pb-3">
                      <span className="font-mono text-xs tabular-nums text-ink-muted">
                        PORTFOLIO STUDIO
                      </span>
                      <span className="badge badge-brand">SASI IT</span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {FALLBACK_LINK_PILLARS.map((pillar) => (
                        <div
                          key={pillar.id}
                          className="inline-flex items-center gap-2 rounded-full border border-edge bg-surface-sunken px-3 py-1.5 text-xs font-semibold text-ink"
                        >
                          <span className="text-ink-brand">{pillar.icon}</span>
                          <span>{pillar.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </BentoCard>
            </motion.div>

            {/* Interactive Hero Spark companion */}
            <motion.button
              type="button"
              onClick={() =>
                setHeroSparkMood((prev) => (prev === 'celebrating' ? 'impressed' : 'celebrating'))
              }
              onMouseEnter={() => setHeroSparkMood('impressed')}
              onMouseLeave={() => setHeroSparkMood(null)}
              aria-label="Greet Spark mascot"
              style={shouldReduce ? undefined : { x: satelliteShiftX, y: ringShiftY }}
              className="absolute -left-1 top-1 z-20 flex min-h-[44px] min-w-[44px] cursor-pointer items-center gap-2 rounded-2xl border border-edge bg-surface-raised/95 p-1.5 pr-3 shadow-raised backdrop-blur-md transition-colors hover:border-brand-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
            >
              <SparkMascot mood={activeSparkMood} stage={0} compact />
              <div className="text-left">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-brand">
                  Spark
                </p>
                <p className="text-[11px] font-semibold text-ink">
                  {activeSparkMood === 'curious'
                    ? 'Searching…'
                    : activeSparkMood === 'celebrating'
                      ? 'Ready to launch!'
                      : 'Portal guide'}
                </p>
              </div>
            </motion.button>

            {/* Orbiting hovering links for the active student (desktop sm+ perimeter) */}
            <motion.div
              style={shouldReduce ? undefined : { x: satelliteShiftX, y: satelliteShiftY }}
              className="pointer-events-none absolute inset-0 z-20 hidden sm:block"
            >
              <AnimatePresence mode="popLayout">
                {orbitLinks.map((item, idx) => {
                  const slot = ORBIT_SLOTS[(idx + currentIndex) % ORBIT_SLOTS.length];
                  const pillContent = (
                    <span className="inline-flex items-center gap-1.5">
                      <span style={{ color: studentAccent.hex }}>{item.icon}</span>
                      <span>{item.label}</span>
                    </span>
                  );

                  return (
                    <motion.div
                      key={`${activeRollKey}-${item.id}`}
                      initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                      animate={
                        shouldReduce
                          ? { opacity: 1 }
                          : {
                              opacity: 1,
                              scale: 1,
                              x: [...slot.driftX],
                              y: [...slot.driftY],
                            }
                      }
                      exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                      transition={
                        shouldReduce
                          ? { duration: 0.15 }
                          : {
                              opacity: { duration: 0.35, delay: idx * 0.04, ease: SMOOTH_EASE },
                              scale: { duration: 0.38, delay: idx * 0.04, ease: SMOOTH_EASE },
                              x: {
                                duration: slot.duration,
                                repeat: Infinity,
                                repeatType: 'mirror',
                                ease: 'easeInOut',
                              },
                              y: {
                                duration: slot.duration * 1.12,
                                repeat: Infinity,
                                repeatType: 'mirror',
                                ease: 'easeInOut',
                              },
                            }
                      }
                      className={`pointer-events-auto absolute ${slot.pos}`}
                    >
                      {item.external ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface-raised/95 px-3 py-1.5 text-xs font-semibold text-ink shadow-md backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-edge-strong hover:shadow-raised"
                        >
                          {pillContent}
                        </a>
                      ) : (
                        <Link
                          to={item.href}
                          className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface-raised/95 px-3 py-1.5 text-xs font-semibold text-ink shadow-md backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-edge-strong hover:shadow-raised"
                        >
                          {pillContent}
                        </Link>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </motion.div>

            {/* Mobile (< sm) wrapping link pills below the card */}
            {orbitLinks.length > 0 && (
              <div className="relative z-10 mt-4 flex flex-wrap justify-center gap-2 sm:hidden">
                {orbitLinks.map((item) =>
                  item.external ? (
                    <a
                      key={`${activeRollKey}-m-${item.id}`}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface-raised px-3 py-1.5 text-xs font-semibold text-ink shadow-xs"
                    >
                      <span style={{ color: studentAccent.hex }}>{item.icon}</span>
                      <span>{item.label}</span>
                    </a>
                  ) : (
                    <Link
                      key={`${activeRollKey}-m-${item.id}`}
                      to={item.href}
                      className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface-raised px-3 py-1.5 text-xs font-semibold text-ink shadow-xs"
                    >
                      <span style={{ color: studentAccent.hex }}>{item.icon}</span>
                      <span>{item.label}</span>
                    </Link>
                  ),
                )}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
};
