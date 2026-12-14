import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Skeleton, SkeletonText } from '@/shared/ui/Skeleton';

export const PublicProfileSkeleton: React.FC = () => {
  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-clip bg-surface-canvas text-ink antialiased">
      <nav className="sticky top-0 z-50 w-full border-b border-edge bg-surface-canvas/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              to="/students"
              className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface-raised hover:text-ink"
              title="Return to Student Directory"
            >
              <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
              <span className="hidden sm:inline">Directory</span>
            </Link>
            <div className="hidden h-4 w-px bg-edge-strong sm:block" aria-hidden="true" />
            <div className="flex min-h-[44px] items-center gap-2.5">
              <Skeleton className="size-8 rounded-lg" />
              <Skeleton className="hidden h-4 w-28 rounded md:inline-block" />
            </div>
          </div>

          <div className="hidden items-center gap-1 rounded-full border border-edge bg-surface p-1 lg:flex">
            <Skeleton className="h-6 w-14 rounded-full" />
            <Skeleton className="h-6 w-14 rounded-full" />
            <Skeleton className="h-6 w-14 rounded-full" />
            <Skeleton className="h-6 w-14 rounded-full" />
            <Skeleton className="h-6 w-14 rounded-full" />
            <Skeleton className="h-6 w-14 rounded-full" />
          </div>

          <div className="flex items-center gap-2">
            <Skeleton className="hidden h-9 w-24 rounded-lg sm:block" />
            <Skeleton className="hidden h-9 w-20 rounded-lg sm:block" />
            <Skeleton className="h-9 w-9 rounded-lg lg:hidden" />
          </div>
        </div>
      </nav>

      <main className="mx-auto w-full max-w-[1200px] space-y-12 px-4 pb-20 pt-6 sm:space-y-16 sm:px-6 sm:pt-12 lg:px-8 lg:pt-14">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-4 lg:col-span-5">
            <Skeleton className="h-12 w-64 max-w-full rounded-lg" />
            <Skeleton className="h-5 w-48" />
            <SkeletonText lines={3} />
          </div>
          <div className="flex justify-center lg:col-span-4">
            <Skeleton className="size-44 rounded-full" />
          </div>
          <div className="lg:col-span-3">
            <Skeleton className="h-52 w-full rounded-2xl" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-8 border-t border-edge pt-10 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </main>
    </div>
  );
};
