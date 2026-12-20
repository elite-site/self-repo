import React, { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import type { StudentSession } from '@/shared/types';
import { BottomTabBar } from './BottomTabBar';
import { CategorySubNav } from './CategorySubNav';
import { PageTransition } from './PageTransition';
import { TopBar } from './TopBar';

export interface AppLayoutProps {
  session: StudentSession | null;
  unreadCount: number;
  onLogout: () => void;
  /**
   * Patches the app-level session so a change made inside a portal page (an
   * uploaded profile photo, for example) is reflected immediately in the shell
   * avatars instead of only after the next login.
   */
  onPhotoChange?: (photoUrl: string | null) => void;
}

/** Context exposed to every page rendered inside the portal `<Outlet />`. */
export interface StudentOutletContext {
  onPhotoChange?: (photoUrl: string | null) => void;
}

/**
 * Authenticated Student Portal shell:
 * Full-width canvas with Sybiosme-inspired sticky TopBar (desktop & tablet),
 * BottomTabBar on mobile (`md:hidden`), and smooth route transitions.
 */
export const AppLayout: React.FC<AppLayoutProps> = ({ session, unreadCount, onLogout, onPhotoChange }) => {
  const { pathname, search } = useLocation();

  return (
    <div className="flex min-h-[100dvh] flex-col bg-surface-canvas">
      <a
        href="#portal-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-skip-link focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:font-ui focus:text-label-lg focus:font-semibold focus:text-brand focus:shadow-modal"
      >
        Skip to content
      </a>

      <TopBar session={session} unreadCount={unreadCount} onLogout={onLogout} />

      <main
        id="portal-main"
        data-scroll-blur
        className="safe-area-px flex-1 px-4 pt-6 pb-[calc(6rem+var(--safe-area-bottom))] sm:px-6 sm:pt-8 md:px-8 md:pt-8 md:pb-12"
      >
        <div className="mx-auto w-full max-w-canvas">
          <CategorySubNav unreadCount={unreadCount} />
          <ErrorBoundary
            resetKeys={[pathname, search]}
            fallbackTitle="Unable to load this section"
            fallbackMessage="An error occurred while loading this section of the portal. Please retry."
          >
            <PageTransition>
              <Suspense fallback={<SkeletonPage label="Loading page" />}>
                <Outlet context={{ onPhotoChange } satisfies StudentOutletContext} />
              </Suspense>
            </PageTransition>
          </ErrorBoundary>
        </div>
      </main>

      <BottomTabBar unreadCount={unreadCount} onLogout={onLogout} />
    </div>
  );
};

export default AppLayout;
