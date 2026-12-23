import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import { directoryApi } from '@/features/directory/api';
import { StudentSession } from '@/shared/types';
import { safeUrl } from '@/shared/utils/safeUrl';
import { resolveMediaUrl } from '@/shared/api';
import { Navbar } from '@/shared/layout/Navbar';
import { FooterReveal } from '@/shared/layout/FooterReveal';
import { usePublicShell } from '@/shared/layout/PublicShellContext';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { cn } from '@/shared/lib/cn';
import { MOTION_DURATIONS, MOTION_EASINGS, transitionReduced } from '@/shared/lib/motion';
import { BentoCard, MorphActionButton, MorphFilterBar } from '@/shared/motion';

interface PublicResumeViewerProps {
  session?: StudentSession | null;
  onLogout?: () => void;
}

type ZoomLevel = '75' | '100' | '125';

const ZOOM_OPTIONS: ReadonlyArray<{ value: ZoomLevel; label: string }> = [
  { value: '75', label: '75%' },
  { value: '100', label: '100%' },
  { value: '125', label: '125%' },
];

const ZOOM_MAX_WIDTH: Record<ZoomLevel, string> = {
  '75': 'max-w-3xl',
  '100': 'max-w-5xl',
  '125': 'max-w-6xl',
};

interface ResumeRecordShape {
  id?: string;
  fileUrl?: string | null;
  viewUrl?: string | null;
  previewUrl?: string | null;
  driveFileId?: string | null;
}

export const PublicResumeViewerPage: React.FC<PublicResumeViewerProps> = ({
  session,
  onLogout,
}) => {
  const { hasShell } = usePublicShell();
  const shouldReduce = useReducedMotion();
  const { rollNo } = useParams<{ rollNo: string }>();
  const [resumeUrl, setResumeUrl] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [studentName, setStudentName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState<ZoomLevel>('100');
  const [pageNumber, setPageNumber] = useState(1);
  const [canvasReady, setCanvasReady] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<'idle' | 'loading' | 'success'>('idle');
  const isMountedRef = useRef(true);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const downloadTimersRef = useRef<number[]>([]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      fetchAbortRef.current?.abort();
      fetchAbortRef.current = null;
      downloadTimersRef.current.forEach((id) => window.clearTimeout(id));
      downloadTimersRef.current = [];
    };
  }, []);

  // Reset pageNumber and zoom whenever rollNo changes
  useEffect(() => {
    setPageNumber(1);
    setZoom('100');
  }, [rollNo]);

  const loadResume = useCallback(() => {
    if (!rollNo) return;
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    setLoading(true);
    setError(null);
    setCanvasReady(false);

    directoryApi
      .getPublicStudent(rollNo)
      .then((student) => {
        if (!isMountedRef.current || controller.signal.aborted) return;
        if (student) {
          setStudentName(student.name || rollNo);
          if (student.resumes && student.resumes.length > 0) {
            const res = student.resumes[0] as ResumeRecordShape;
            const proxyPath = res.id
              ? `/api/public/media/resume/${encodeURIComponent(res.id)}`
              : null;
            const raw = proxyPath || res.viewUrl || res.fileUrl || null;
            const rawDownload = proxyPath || res.viewUrl || res.fileUrl || null;
            const safeRaw = safeUrl(raw, { allowRelative: true, allowMailto: false });
            const safeRawDownload = safeUrl(rawDownload, {
              allowRelative: true,
              allowMailto: false,
            });
            setResumeUrl(
              safeRaw
                ? safeUrl(resolveMediaUrl(safeRaw), {
                    allowRelative: true,
                    allowMailto: false,
                  }) ?? null
                : null,
            );
            setDownloadUrl(
              safeRawDownload
                ? safeUrl(resolveMediaUrl(safeRawDownload), {
                    allowRelative: true,
                    allowMailto: false,
                  }) ?? null
                : null,
            );
          } else {
            setResumeUrl(null);
            setDownloadUrl(null);
          }
        } else {
          setResumeUrl(null);
          setDownloadUrl(null);
        }
      })
      .catch((err: unknown) => {
        if (!isMountedRef.current || controller.signal.aborted) return;
        const status =
          typeof err === 'object' && err !== null
            ? (err as { status?: number; response?: { status?: number } }).status ??
              (err as { response?: { status?: number } }).response?.status
            : undefined;
        if (status === 404) {
          setResumeUrl(null);
          setDownloadUrl(null);
          setError(null);
        } else {
          setResumeUrl(null);
          setDownloadUrl(null);
          const msg = err instanceof Error ? err.message : undefined;
          setError(msg || 'We could not reach the server to load this resume.');
        }
      })
      .finally(() => {
        if (!isMountedRef.current || controller.signal.aborted) return;
        setLoading(false);
      });
  }, [rollNo]);

  useEffect(() => {
    loadResume();
    return () => {
      fetchAbortRef.current?.abort();
    };
  }, [loadResume]);

  // Safety fallback so lazy canvas reveal never hangs if an embedded viewer suppresses onLoad.
  useEffect(() => {
    if (!resumeUrl || canvasReady) return;
    const timer = window.setTimeout(() => setCanvasReady(true), 1200);
    return () => window.clearTimeout(timer);
  }, [resumeUrl, canvasReady]);

  useEffect(() => {
    if (loading) {
      document.title = 'Loading resume… — ELITE Portal';
    } else if (studentName) {
      document.title = `${studentName}'s Resume — ELITE Portal`;
    } else {
      document.title = 'Resume — ELITE Portal';
    }
  }, [loading, studentName]);

  const isIOS =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as Window & { MSStream?: unknown }).MSStream;

  const safeResumeHref = resumeUrl
    ? safeUrl(resumeUrl, { allowRelative: true, allowMailto: false })
    : undefined;
  const safeDownloadHref = downloadUrl
    ? safeUrl(`${downloadUrl}${downloadUrl.includes('?') ? '&' : '?'}download=1`, {
        allowRelative: true,
        allowMailto: false,
      })
    : undefined;

  const handleDownload = () => {
    if (!safeDownloadHref) return;
    setDownloadStatus('loading');
    window.open(safeDownloadHref, '_blank', 'noopener,noreferrer');
    const t1 = window.setTimeout(() => {
      if (!isMountedRef.current) return;
      setDownloadStatus('success');
      const t2 = window.setTimeout(() => {
        if (isMountedRef.current) setDownloadStatus('idle');
      }, 1500);
      downloadTimersRef.current.push(t2);
    }, 350);
    downloadTimersRef.current.push(t1);
  };

  const stepZoom = (delta: -1 | 1) => {
    const order: ZoomLevel[] = ['75', '100', '125'];
    const idx = order.indexOf(zoom);
    const next = order[Math.max(0, Math.min(order.length - 1, idx + delta))];
    if (next) setZoom(next);
  };

  const isSameOriginApi = (() => {
    if (!safeResumeHref) return true;
    const proxyPrefix = resolveMediaUrl('/api/public/media/');
    if (safeResumeHref.startsWith('/api/public/media/') || safeResumeHref.startsWith(proxyPrefix)) {
      return true;
    }
    if (safeResumeHref.startsWith('/')) return true;
    if (typeof window === 'undefined') return false;
    try {
      return new URL(safeResumeHref, window.location.origin).origin === window.location.origin;
    } catch {
      return false;
    }
  })();

  const isDrivePreview = Boolean(
    safeResumeHref && /drive\.google\.com\/file\/.*\/preview/i.test(safeResumeHref),
  );
  const iframeSrc = safeResumeHref
    ? isDrivePreview
      ? safeResumeHref
      : `${safeResumeHref}#toolbar=0&page=${pageNumber}&zoom=${zoom}`
    : undefined;

  // Keyboard navigation for public PDF viewer (ArrowLeft / ArrowRight for pages).
  useEffect(() => {
    if (!safeResumeHref || isDrivePreview) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPageNumber((p) => Math.max(1, p - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPageNumber((p) => Math.min(10, p + 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [safeResumeHref, isDrivePreview]);

  return (
    <div
      className={cn(
        'flex min-h-[100dvh] flex-col bg-surface-canvas text-ink',
        !hasShell && 'pb-24 md:pb-0',
      )}
    >
      {!hasShell && <Navbar session={session} onLogout={onLogout} />}

      <h1 className="sr-only">{studentName ? `${studentName}'s Resume` : 'Student Resume'}</h1>

      {/* Clean Editorial Viewer Header */}
      <header className="sticky top-0 z-overlay border-b border-edge bg-surface/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-canvas flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to={`/students/${rollNo ? encodeURIComponent(rollNo) : ''}`}
              aria-label="Back to Profile"
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-w-0 items-center justify-center gap-1.5 rounded-xl border border-edge bg-surface-sunken px-3 text-xs font-semibold text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Back to Profile</span>
            </Link>

            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-ink sm:text-base">
                {studentName || rollNo}
              </p>
              <p className="font-mono text-label-xs uppercase tabular-nums text-ink-muted">
                {rollNo} · Verified Resume
              </p>
            </div>
          </div>

          {safeResumeHref && (
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {/* Page Counter & Step Controls (only for direct PDF renderers that support #page=) */}
              {!isDrivePreview && (
                <div
                  className="inline-flex items-center gap-1 rounded-xl border border-edge bg-surface-sunken p-1"
                  role="group"
                  aria-label="Resume page navigation"
                >
                  <button
                    type="button"
                    onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                    disabled={pageNumber <= 1}
                    aria-label="Previous page"
                    className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                  </button>
                  <span className="px-2 font-mono text-xs font-semibold tabular-nums text-ink">
                    PG {String(pageNumber).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPageNumber((p) => Math.min(10, p + 1))}
                    disabled={pageNumber >= 10}
                    aria-label="Next page"
                    className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Morphing Zoom Controls */}
              <div className="hidden items-center gap-1.5 md:flex">
                <button
                  type="button"
                  onClick={() => stepZoom(-1)}
                  disabled={zoom === '75'}
                  aria-label="Zoom out"
                  className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-edge bg-surface-sunken text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ZoomOut size={15} aria-hidden="true" />
                </button>
                <MorphFilterBar
                  items={ZOOM_OPTIONS}
                  value={zoom}
                  onChange={setZoom}
                  layoutId="resume-zoom-pill"
                  ariaLabel="Zoom level"
                  showActiveCheck={false}
                />
                <button
                  type="button"
                  onClick={() => stepZoom(1)}
                  disabled={zoom === '125'}
                  aria-label="Zoom in"
                  className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-edge bg-surface-sunken text-ink-secondary transition-colors hover:border-edge-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ZoomIn size={15} aria-hidden="true" />
                </button>
              </div>

              <a
                href={safeResumeHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open resume in new tab"
                className="btn btn-secondary min-h-[44px] min-w-[44px] rounded-xl px-3.5 text-xs font-semibold"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Open Tab</span>
              </a>

              {safeDownloadHref && (
                <MorphActionButton
                  variant="primary"
                  status={downloadStatus}
                  label="Download PDF"
                  loadingLabel="Opening"
                  successLabel="Opened"
                  icon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={handleDownload}
                  className="rounded-xl px-4 text-xs"
                />
              )}
            </div>
          )}
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center bg-surface-sunken p-3 sm:p-6">
        {loading ? (
          <div className="flex flex-col items-center gap-3 py-16 text-ink-muted">
            <Loader2 className="h-8 w-8 animate-spin text-brand" aria-hidden="true" />
            <p className="text-body-sm font-medium">Retrieving verified resume…</p>
          </div>
        ) : safeResumeHref ? (
          <motion.div
            layout={!shouldReduce}
            transition={
              shouldReduce
                ? transitionReduced
                : { duration: MOTION_DURATIONS.moderate, ease: MOTION_EASINGS.snappy }
            }
            className={cn(
              'relative flex min-h-[75vh] w-full flex-1 flex-col overflow-hidden rounded-2xl border border-edge bg-surface shadow-modal',
              ZOOM_MAX_WIDTH[zoom],
            )}
          >
            {isIOS ? (
              <div className="m-auto flex flex-col items-center justify-center space-y-4 p-8 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-soft text-brand-soft-text">
                  <FileText className="h-8 w-8" aria-hidden="true" />
                </span>
                <p className="max-w-sm text-body-md text-ink-secondary">
                  iOS Safari preview opens natively in the system PDF viewer.
                </p>
                <a
                  href={safeResumeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary min-h-[44px] rounded-xl px-5"
                >
                  Open PDF Viewer
                </a>
              </div>
            ) : (
              <>
                <AnimatePresence>
                  {!canvasReady && (
                    <motion.div
                      initial={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: shouldReduce ? 0 : 0.25 }}
                      className="absolute inset-0 z-10 flex flex-col gap-4 bg-surface p-8"
                      aria-hidden="true"
                    >
                      <Skeleton className="h-8 w-1/3 rounded-lg" />
                      <Skeleton className="h-4 w-2/3 rounded" />
                      <Skeleton className="mt-4 h-full w-full flex-1 rounded-xl" />
                    </motion.div>
                  )}
                </AnimatePresence>

                <motion.div
                  initial={shouldReduce ? { opacity: 1 } : { opacity: 0, y: 8 }}
                  animate={canvasReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
                  transition={
                    shouldReduce
                      ? transitionReduced
                      : { duration: MOTION_DURATIONS.deliberate, ease: MOTION_EASINGS.snappy }
                  }
                  className="flex flex-1 flex-col"
                >
                  <iframe
                    src={iframeSrc}
                    onLoad={() => setCanvasReady(true)}
                    // Chrome blocks its built-in PDF viewer inside ANY sandboxed iframe.
                    // Same-origin API endpoints already enforce strict MIME allowlisting, nosniff, and CSP.
                    sandbox={isSameOriginApi ? undefined : 'allow-scripts allow-same-origin'}
                    referrerPolicy="no-referrer"
                    className="min-h-[75vh] w-full flex-1 border-0"
                    title={`${studentName}'s Resume`}
                  />
                </motion.div>
              </>
            )}
          </motion.div>
        ) : error ? (
          <div className="max-w-md px-6 py-12 text-center">
            <ErrorState title="Unable to load resume" message={error} onRetry={loadResume} />
          </div>
        ) : (
          <BentoCard className="max-w-md p-10 text-center">
            <FileText className="mx-auto mb-3 h-12 w-12 text-ink-muted" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-ink">Resume Not Available</h2>
            <p className="mb-6 mt-1.5 text-body-sm text-ink-muted">
              This student has not uploaded a public resume or it is currently undergoing review.
            </p>
            <Link
              to={`/students/${rollNo ? encodeURIComponent(rollNo) : ''}`}
              className="btn btn-secondary min-h-[44px] rounded-xl px-5"
            >
              Return to Profile
            </Link>
          </BentoCard>
        )}
      </main>

      <FooterReveal />
    </div>
  );
};

export default PublicResumeViewerPage;
