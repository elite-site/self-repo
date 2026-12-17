import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'framer-motion';
import { ArrowRight, Download, Home, ShieldCheck, X } from 'lucide-react';
import type { AdminTab } from '@/shared/layout/Sidebar';
import { prefetchAdminRoute } from '@/router/routePrefetch';
import { useOptionalAuth } from '@/context/AuthContext';
import { isTeacherRole } from '@/shared/lib/roles';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_EASINGS, MOTION_SPRINGS } from '@/shared/lib/motion';
import type { AdminRole } from '@/types';

export const ADMIN_SPARK_DISMISS_KEY = 'elite_admin_spark_dismissed';

export type AdminSparkMood = 'operational' | 'attention' | 'focus' | 'analytics';

const SPARK_MOUTH_PATHS: Record<AdminSparkMood, string> = {
  operational: 'M 124 149 Q 140 161 156 149',
  attention: 'M 127 152 Q 140 156 153 147',
  focus: 'M 128 152 Q 140 153 152 152',
  analytics: 'M 125 151 Q 133 147 140 151 T 155 151',
};

const SPARK_AURA_PATHS: Record<AdminSparkMood, string> = {
  operational:
    'M 140 24 C 194 24 244 58 252 114 C 260 170 226 236 168 250 C 110 264 42 232 28 174 C 14 116 56 46 112 28 C 122 25 131 24 140 24 Z',
  attention:
    'M 126 36 Q 140 28 154 36 L 223 76 Q 237 84 237 100 L 237 180 Q 237 196 223 204 L 154 244 Q 140 252 126 244 L 57 204 Q 43 196 43 180 L 43 100 Q 43 84 57 76 Z',
  focus:
    'M 96 36 L 184 36 L 242 94 L 242 162 L 140 250 L 38 162 L 38 94 Z',
  analytics:
    'M 70 34 L 184 34 L 228 78 L 228 228 Q 228 246 210 246 L 70 246 Q 52 246 52 228 L 52 52 Q 52 34 70 34 Z',
};

const PUPIL_SPRING = { stiffness: 180, damping: 18, mass: 0.4 } as const;

function readDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(ADMIN_SPARK_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function resolveMood(activeTab: AdminTab, pendingModeration: number): AdminSparkMood {
  if (pendingModeration > 0 && activeTab !== 'moderation') return 'attention';
  if (activeTab === 'moderation' || activeTab === 'students') return 'focus';
  if (activeTab === 'analytics' || activeTab === 'exports') return 'analytics';
  return 'operational';
}

function buildStatusCopy(
  mood: AdminSparkMood,
  activeTab: AdminTab,
  pendingModeration: number,
): { title: string; message: string } {
  if (pendingModeration > 0) {
    return {
      title: 'Queue Alert',
      message: `${pendingModeration} student submission${pendingModeration === 1 ? '' : 's'} awaiting moderation review.`,
    };
  }
  if (activeTab === 'exports') {
    return {
      title: 'Export Ops',
      message: 'All batch CSV & archive generators are ready.',
    };
  }
  if (mood === 'focus') {
    return {
      title: 'Focus Mode',
      message: 'Review stream active. All queues synced.',
    };
  }
  return {
    title: 'Ops Co-Pilot',
    message: 'All portal queues and services are running smoothly.',
  };
}

export interface AdminSparkCompanionProps {
  pendingModeration?: number;
  activeTab?: AdminTab;
  hidden?: boolean;
  userRole?: AdminRole | string | null;
}

export const AdminSparkCompanion: React.FC<AdminSparkCompanionProps> = ({
  pendingModeration = 0,
  activeTab = 'dashboard',
  hidden = false,
  userRole,
}) => {
  const navigate = useNavigate();
  const shouldReduce = useReducedMotion();
  const auth = useOptionalAuth();
  const effectiveRole = userRole !== undefined ? userRole : (auth?.user?.role ?? null);
  const isTeacher = isTeacherRole({ role: effectiveRole });
  const uid = useId().replace(/:/g, '');
  const [dismissed, setDismissed] = useState(readDismissed);
  const [isOpen, setIsOpen] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const auraRef = useRef<SVGPathElement | null>(null);
  const mouthRef = useRef<SVGPathElement | null>(null);

  const rawPupilX = useMotionValue(0);
  const rawPupilY = useMotionValue(0);
  const pupilX = useSpring(rawPupilX, PUPIL_SPRING);
  const pupilY = useSpring(rawPupilY, PUPIL_SPRING);

  const mood = resolveMood(activeTab, pendingModeration);
  const copy = buildStatusCopy(mood, activeTab, pendingModeration);

  // Close popover on route switch
  useEffect(() => {
    setIsOpen(false);
  }, [activeTab]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!isOpen) return undefined;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Cursor-tracking pupils (disabled on coarse pointers and reduced motion)
  useEffect(() => {
    if (shouldReduce || dismissed || hidden || typeof window === 'undefined') {
      rawPupilX.set(0);
      rawPupilY.set(0);
      return undefined;
    }

    const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    if (isCoarsePointer) {
      rawPupilX.set(0);
      rawPupilY.set(0);
      return undefined;
    }

    let rafId = 0;
    const handlePointerMove = (event: PointerEvent) => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const svg = svgRef.current;
        if (!svg) return;
        const rect = svg.getBoundingClientRect();
        if (rect.width === 0) return;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = event.clientX - cx;
        const dy = event.clientY - cy;
        const angle = Math.atan2(dy, dx);
        const distance = Math.hypot(dx, dy);
        const clamped = Math.min(distance * 0.035, 4.5);
        rawPupilX.set(Math.cos(angle) * clamped);
        rawPupilY.set(Math.sin(angle) * clamped);
      });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [shouldReduce, dismissed, hidden, rawPupilX, rawPupilY]);

  // Natural restrained blinking
  useEffect(() => {
    if (shouldReduce || dismissed || hidden) {
      setIsBlinking(false);
      return undefined;
    }
    let nextTimer: ReturnType<typeof setTimeout> | null = null;
    let openTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleBlink = () => {
      const delay = 3200 + Math.random() * 2800;
      nextTimer = setTimeout(() => {
        setIsBlinking(true);
        openTimer = setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 140);
      }, delay);
    };

    scheduleBlink();
    return () => {
      if (nextTimer) clearTimeout(nextTimer);
      if (openTimer) clearTimeout(openTimer);
    };
  }, [shouldReduce, dismissed, hidden]);

  // Lazy-load GSAP MorphSVG only when mood morphs in a full browser environment
  useEffect(() => {
    const auraEl = auraRef.current;
    const mouthEl = mouthRef.current;
    const targetAura = SPARK_AURA_PATHS[mood];
    const targetMouth = SPARK_MOUTH_PATHS[mood];

    if (!auraEl || !mouthEl) return undefined;

    if (shouldReduce || typeof auraEl.getTotalLength !== 'function') {
      auraEl.setAttribute('d', targetAura);
      mouthEl.setAttribute('d', targetMouth);
      return undefined;
    }

    let cancelled = false;
    let killTweens: (() => void) | null = null;

    void Promise.all([import('gsap'), import('gsap/MorphSVGPlugin')]).then(
      ([gsapMod, morphMod]) => {
        if (cancelled) return;
        const gsapInstance = gsapMod.default;
        gsapInstance.registerPlugin(morphMod.MorphSVGPlugin);
        const auraTween = gsapInstance.to(auraEl, {
          duration: 0.48,
          morphSVG: { shape: targetAura, shapeIndex: 'auto' },
          ease: 'power3.inOut',
          overwrite: 'auto',
        });
        const mouthTween = gsapInstance.to(mouthEl, {
          duration: 0.32,
          morphSVG: { shape: targetMouth, shapeIndex: 'auto' },
          ease: 'power3.inOut',
          overwrite: 'auto',
        });
        killTweens = () => {
          auraTween.kill();
          mouthTween.kill();
        };
      },
    );

    return () => {
      cancelled = true;
      killTweens?.();
    };
  }, [mood, shouldReduce]);

  const handleDismiss = useCallback(() => {
    try {
      window.sessionStorage.setItem(ADMIN_SPARK_DISMISS_KEY, '1');
    } catch {
      // ignore storage failures
    }
    setDismissed(true);
    setIsOpen(false);
  }, []);

  const handleNavigate = useCallback(
    (tab: AdminTab) => {
      setIsOpen(false);
      navigate(`/admin/${tab}`);
    },
    [navigate],
  );

  if (dismissed || hidden) return null;

  const bodyGradId = `admin-spark-body-${uid}`;
  const visorBorderColor =
    pendingModeration > 0 ? 'var(--warning)' : 'var(--brand-ring)';

  return (
    <div
      ref={containerRef}
      className="pointer-events-none fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] right-4 z-sticky flex flex-col items-end gap-2 md:bottom-6 md:right-6"
    >
      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="dialog"
            aria-label="Admin Ops Co-Pilot"
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            transition={
              shouldReduce
                ? { duration: 0.1 }
                : { duration: 0.2, ease: MOTION_EASINGS.snappy }
            }
            className="pointer-events-auto w-72 rounded-2xl border border-edge bg-surface/95 backdrop-blur-xl p-3.5 shadow-raised"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      pendingModeration > 0 ? 'bg-status-pending' : 'bg-status-approved'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    {copy.title}
                  </span>
                </div>
                <p className="mt-1 font-body text-xs leading-relaxed text-ink">
                  {copy.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close Ops Co-Pilot"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-sunken hover:text-ink transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 space-y-1.5">
              <button
                type="button"
                onClick={() => handleNavigate('moderation')}
                onMouseEnter={() => prefetchAdminRoute('moderation')}
                onFocus={() => prefetchAdminRoute('moderation')}
                className="flex min-h-[40px] w-full items-center justify-between rounded-xl bg-brand-soft px-3 py-2 text-xs font-semibold text-brand-soft-text hover:bg-brand hover:text-on-primary transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Moderation Queue</span>
                </span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  {pendingModeration}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>

              {!isTeacher && (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleNavigate('exports')}
                    onMouseEnter={() => prefetchAdminRoute('exports')}
                    onFocus={() => prefetchAdminRoute('exports')}
                    className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-edge bg-surface-sunken px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:border-edge-strong hover:text-ink transition-colors cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Exports</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('dashboard')}
                    onMouseEnter={() => prefetchAdminRoute('dashboard')}
                    onFocus={() => prefetchAdminRoute('dashboard')}
                    className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-edge bg-surface-sunken px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:border-edge-strong hover:text-ink transition-colors cursor-pointer"
                  >
                    <Home className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Dashboard</span>
                  </button>
                </div>
              )}
            </div>

            <div className="mt-2.5 flex justify-end border-t border-edge pt-2">
              <button
                type="button"
                onClick={handleDismiss}
                className="min-h-[32px] rounded-lg px-2 font-ui text-[11px] font-semibold text-ink-muted hover:text-ink transition-colors cursor-pointer"
              >
                Hide for session
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={
          pendingModeration > 0
            ? `Admin Ops Co-Pilot: ${pendingModeration} pending moderation`
            : 'Admin Ops Co-Pilot'
        }
        whileHover={shouldReduce ? undefined : { scale: 1.06 }}
        whileTap={shouldReduce ? undefined : { scale: 0.94 }}
        transition={MOTION_SPRINGS.tab}
        className="pointer-events-auto relative flex h-12 w-12 items-center justify-center rounded-full border border-edge bg-surface/90 backdrop-blur-xl shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface cursor-pointer"
      >
        {pendingModeration > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-brand px-1 font-mono text-[10px] font-bold tabular-nums text-on-primary ring-2 ring-surface"
          >
            {pendingModeration > 99 ? '99+' : pendingModeration}
          </span>
        )}

        <svg
          ref={svgRef}
          viewBox="0 0 280 280"
          aria-hidden="true"
          focusable="false"
          className="h-10 w-10 overflow-visible"
        >
          <defs>
            <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--brand)" />
              <stop offset="100%" stopColor="var(--brand-hover)" />
            </linearGradient>
          </defs>

          <path
            ref={auraRef}
            d={SPARK_AURA_PATHS[mood]}
            fill="var(--brand-soft)"
            stroke="var(--brand-ring)"
            strokeOpacity={0.35}
            strokeWidth={2}
          />

          {/* Antenna */}
          <line
            x1="140"
            y1="74"
            x2="140"
            y2="54"
            stroke="var(--brand-hover)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle
            cx="140"
            cy="46"
            r="8"
            fill={pendingModeration > 0 ? 'var(--warning)' : 'var(--status-approved)'}
          />

          {/* Body squircle */}
          <path
            d="M 96 74 L 184 74 Q 208 74 208 98 L 208 182 Q 208 206 184 206 L 96 206 Q 72 206 72 182 L 72 98 Q 72 74 96 74 Z"
            fill={`url(#${bodyGradId})`}
          />

          {/* Visor */}
          <rect
            x="88"
            y="94"
            width="104"
            height="74"
            rx="22"
            fill="var(--surface-inverse)"
            stroke={visorBorderColor}
            strokeWidth="2"
          />

          {/* Tracking eyes */}
          <motion.g
            animate={{ scaleY: isBlinking ? 0.12 : 1 }}
            transition={{ duration: 0.08 }}
            style={{ transformOrigin: '140px 125px' }}
          >
            <motion.circle
              cx="118"
              cy="125"
              r="7.5"
              fill="var(--text-inverse)"
              style={{ x: pupilX, y: pupilY }}
            />
            <motion.circle
              cx="162"
              cy="125"
              r="7.5"
              fill="var(--text-inverse)"
              style={{ x: pupilX, y: pupilY }}
            />
          </motion.g>

          {/* Morphing mouth */}
          <path
            ref={mouthRef}
            d={SPARK_MOUTH_PATHS[mood]}
            fill="none"
            stroke="var(--text-inverse)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        </svg>
      </motion.button>
    </div>
  );
};
