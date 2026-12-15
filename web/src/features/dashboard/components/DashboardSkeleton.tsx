import React from 'react';
import { Skeleton } from '@/shared/ui/Skeleton';
import { DashboardTaskBoardSkeleton } from './DashboardTaskBoard';

export const DashboardSkeleton: React.FC = () => (
  <div className="space-y-8" aria-busy="true">
    <span className="sr-only" role="status">
      Loading your dashboard
    </span>

    <div className="flex flex-col justify-between gap-8 border-b border-edge/70 pb-8 lg:flex-row lg:items-center">
      <div className="flex-1 space-y-3">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-8 w-72 max-w-full" />
        <Skeleton className="h-4 w-56 max-w-full" />
        <div className="flex gap-3 pt-2">
          <Skeleton className="h-10 w-36 rounded-full" />
          <Skeleton className="h-10 w-36 rounded-full" />
        </div>
      </div>

      <div className="flex items-center gap-6">
        <Skeleton className="size-24 rounded-full shrink-0" />
        <div className="space-y-2.5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-28" />
        </div>
      </div>
    </div>

    <div className="flex gap-2 overflow-hidden">
      {[0, 1, 2, 3, 4, 5].map((pill) => (
        <Skeleton key={pill} className="h-11 w-32 shrink-0 rounded-full" />
      ))}
    </div>

    <div className="rounded-3xl border border-edge/80 bg-surface/60 p-6 space-y-6">
      <div className="flex gap-2">
        <Skeleton className="h-10 w-28 rounded-full" />
        <Skeleton className="h-10 w-36 rounded-full" />
        <Skeleton className="h-10 w-36 rounded-full" />
      </div>
      <Skeleton className="h-44 w-full rounded-2xl" />
      <DashboardTaskBoardSkeleton />
    </div>
  </div>
);
