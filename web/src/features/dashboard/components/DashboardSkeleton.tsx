import React from 'react';
import { Skeleton } from '@/shared/ui/Skeleton';

export const DashboardSkeleton: React.FC = () => (
  <div className="space-y-8" aria-busy="true">
    <span className="sr-only" role="status">
      Loading your dashboard
    </span>

    <div className="flex flex-col justify-between gap-8 border-b border-edge/70 pb-8 lg:flex-row lg:items-center lg:gap-10">
      <div className="flex flex-1 flex-col gap-6 sm:flex-row sm:items-center sm:gap-7">
        <Skeleton className="size-[108px] shrink-0 rounded-full" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-8 w-72 max-w-full" />
          <Skeleton className="h-4 w-56 max-w-full" />
          <div className="flex flex-wrap gap-3 pt-2">
            <Skeleton className="h-11 w-36 rounded-full" />
            <Skeleton className="h-11 w-40 rounded-full" />
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-3 lg:w-72 lg:border-l lg:border-edge/70 lg:pl-8">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-3.5 w-44" />
      </div>
    </div>

    <div className="flex gap-2 overflow-hidden">
      {[0, 1, 2, 3, 4, 5].map((pill) => (
        <Skeleton key={pill} className="h-11 w-32 shrink-0 rounded-full" />
      ))}
    </div>

    <div className="space-y-6 rounded-3xl border border-edge/80 bg-surface/60 p-6">
      <div className="flex gap-2 border-b border-edge/70 pb-4">
        <Skeleton className="h-10 w-28 rounded-full" />
        <Skeleton className="h-10 w-36 rounded-full" />
        <Skeleton className="h-10 w-36 rounded-full" />
      </div>
      <div className="flex flex-col items-start gap-4 sm:flex-row">
        <Skeleton className="aspect-video w-full shrink-0 rounded-lg sm:w-48" />
        <div className="w-full flex-1 space-y-2.5">
          <Skeleton className="h-5 w-3/4 rounded-md" />
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="mt-3 h-10 w-36 rounded-full" />
        </div>
      </div>
      <div className="space-y-3 border-t border-edge/70 pt-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
      </div>
    </div>
  </div>
);
