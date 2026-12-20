import React, { lazy, Suspense, useMemo } from 'react';
import { Outlet } from 'react-router-dom';
import type { StudentSession } from '@/shared/types';
import { PublicThemeProvider } from '@/context/ThemeContext';
import { Navbar } from './Navbar';
import { PublicBottomTabBar } from './PublicBottomTabBar';
import { PageTransition } from './PageTransition';
import { PublicShellProvider } from './PublicShellContext';

const PublicSparkCompanion = lazy(() => import('@/shared/mascot/PublicSparkCompanion'));

export interface PublicLayoutProps {
  session?: StudentSession | null;
  onLogout?: () => void;
  /** Set false on routes like `/students/:rollNo` that mount a dedicated profile navbar. */
  showNavbar?: boolean;
  children?: React.ReactNode;
}

/**
 * Isolated Public Web shell (`PublicThemeProvider`, scroll-morph `Navbar`,
 * `PageTransition`, floating iPhone `PublicBottomTabBar`, and lazy `PublicSparkCompanion`).
 * Zero imports from authenticated portal chunks.
 */
export const PublicLayout: React.FC<PublicLayoutProps> = ({
  session = null,
  onLogout,
  showNavbar = true,
  children,
}) => {
  const contextValue = useMemo(
    () => ({
      hasShell: true,
    }),
    [],
  );

  return (
    <PublicThemeProvider>
      <PublicShellProvider value={contextValue}>
        <div className="flex min-h-[100dvh] flex-col bg-surface-canvas text-ink">
          <a
            href="#public-main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-skip-link focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:font-ui focus:text-label-lg focus:font-semibold focus:text-brand focus:shadow-modal"
          >
            Skip to content
          </a>

          {showNavbar ? <Navbar session={session} onLogout={onLogout} /> : null}

          <div
            id="public-main"
            data-scroll-blur
            className="safe-area-px flex-1 pb-[calc(6rem+var(--safe-area-bottom))] md:pb-0 print:pb-0"
          >
            <PageTransition>{children ?? <Outlet />}</PageTransition>
          </div>

          <PublicBottomTabBar session={session} />

          <Suspense fallback={null}>
            <PublicSparkCompanion />
          </Suspense>
        </div>
      </PublicShellProvider>
    </PublicThemeProvider>
  );
};

export default PublicLayout;
