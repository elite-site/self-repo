import React, { useState, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Check, CheckCircle2, CircleDashed, Clock, type LucideIcon } from 'lucide-react';
import { Skeleton } from '@/shared/ui/Skeleton';
import { CountUpNumber } from '@/shared/motion';
import { cn } from '@/shared/lib/cn';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import type { DashboardTask, DashboardTaskState } from '../types';

const COLUMNS: ReadonlyArray<{ id: DashboardTaskState; title: string; empty: string }> = [
  { id: 'todo', title: 'To Do', empty: 'All setup tasks complete.' },
  { id: 'progress', title: 'In Progress', empty: 'Nothing is waiting on review' },
  { id: 'done', title: 'Done', empty: 'Finished sections land here' },
];

const TILE: Record<DashboardTaskState, string> = {
  todo: 'bg-surface-inset text-ink-secondary',
  progress: 'bg-status-bg-pending text-status-pending',
  done: 'bg-status-bg-approved text-status-approved',
};

const STATE_ICON: Record<DashboardTaskState, LucideIcon> = {
  todo: CircleDashed,
  progress: Clock,
  done: CheckCircle2,
};

const STATE_ICON_TONE: Record<DashboardTaskState, string> = {
  todo: 'text-ink-muted',
  progress: 'text-status-pending',
  done: 'text-status-approved',
};

const EASE_IN_OUT = { duration: 0.28, ease: [0.4, 0, 0.2, 1] } as const;

const TaskRow: React.FC<{ task: DashboardTask }> = ({ task }) => {
  const StateIcon = STATE_ICON[task.state];
  const Icon = task.icon;
  const isDone = task.state === 'done';
  const action = task.state === 'todo' ? task.cta : task.state === 'progress' ? 'Check status' : 'View';

  return (
    <Link
      to={task.to}
      className="group flex cursor-pointer flex-col justify-between gap-3 rounded-2xl px-3 py-3.5 transition-colors duration-normal ease-in-out hover:bg-surface-sunken/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring sm:flex-row sm:items-center sm:gap-4"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
        <span
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-full transition-colors duration-quick ease-in-out',
            TILE[task.state],
          )}
        >
          <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-heading text-label-lg font-bold text-ink leading-snug">
              {task.title}
              <span className="sr-only">{` — opens ${task.destination}`}</span>
            </h4>
            <span className={cn('badge text-xs', task.tone)}>{task.badge}</span>
            {task.dateChip && (
              <span className="inline-flex items-center rounded-full bg-surface-inset px-2 py-0.5 font-mono text-label-xs text-ink-secondary">
                {task.dateChip}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-body-xs sm:text-body-sm text-ink-secondary line-clamp-1">
            {task.hint}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 pl-12 sm:justify-end sm:pl-0">
        {isDone ? (
          <span
            aria-hidden="true"
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-status-bg-approved text-status-approved"
          >
            <Check size={13} strokeWidth={2.5} />
          </span>
        ) : (
          <StateIcon
            size={16}
            strokeWidth={2}
            aria-hidden="true"
            className={cn('shrink-0', STATE_ICON_TONE[task.state])}
          />
        )}

        <span
          aria-hidden="true"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-quick ease-in-out',
            task.state === 'todo'
              ? 'bg-brand text-on-primary group-hover:bg-brand-hover'
              : 'border border-edge bg-surface-sunken/70 text-ink-secondary group-hover:border-edge-strong group-hover:text-ink',
          )}
        >
          <span>{action}</span>
          <ArrowRight size={12} aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
};

export interface DashboardTaskBoardProps {
  tasks: DashboardTask[];
}

export const DashboardTaskBoard: React.FC<DashboardTaskBoardProps> = ({ tasks }) => {
  const [selectedFilter, setSelectedFilter] = useState<'all' | DashboardTaskState>('all');
  const shouldReduce = useReducedMotion();
  const tabLayoutId = useId();
  const filterTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const doneCount = tasks.filter((task) => task.state === 'done').length;

  const visibleColumns = selectedFilter === 'all'
    ? COLUMNS
    : COLUMNS.filter((col) => col.id === selectedFilter);

  const filterTabs: Array<{ id: 'all' | DashboardTaskState; label: string; count: number }> = [
    { id: 'all', label: 'All', count: tasks.length },
    ...COLUMNS.map((col) => ({
      id: col.id,
      label: col.title,
      count: tasks.filter((t) => t.state === col.id).length,
    })),
  ];

  return (
    <section aria-labelledby="task-board-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div>
          <p className="font-mono text-label-xs font-semibold uppercase tracking-[0.14em] text-ink-brand">
            Setup Checklist
          </p>
          <div className="mt-1 flex items-baseline gap-3">
            <h2 id="task-board-heading" className="font-heading text-headline-md text-ink">
              Your setup
            </h2>
            <span className="font-mono text-label-sm tabular-nums text-ink-muted">
              <CountUpNumber value={doneCount} /> of <CountUpNumber value={tasks.length} /> done
            </span>
          </div>
        </div>

        {/* Status filter pills with smooth ease-in-out morphing indicator */}
        <div
          className="flex flex-wrap items-center gap-1 rounded-full border border-edge bg-surface-sunken/70 p-1 text-label-xs"
          role="tablist"
          aria-label="Filter tasks by status"
        >
          {filterTabs.map((tab, index) => {
            const isSelected = selectedFilter === tab.id;
            const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
              event.preventDefault();
              const delta = event.key === 'ArrowRight' ? 1 : -1;
              const nextTab = filterTabs[(index + delta + filterTabs.length) % filterTabs.length];
              setSelectedFilter(nextTab.id);
              filterTabRefs.current[nextTab.id]?.focus();
            };
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  filterTabRefs.current[tab.id] = el;
                }}
                id={`${tabLayoutId}-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`${tabLayoutId}-panel`}
                onClick={() => setSelectedFilter(tab.id)}
                onKeyDown={handleTabKeyDown}
                className={cn(
                  'relative rounded-full px-3.5 py-2 min-h-[40px] inline-flex items-center gap-1.5 font-medium transition-colors duration-normal ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring',
                  isSelected ? 'text-on-primary font-semibold' : 'text-ink-secondary hover:text-ink',
                )}
              >
                {isSelected &&
                  (shouldReduce ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-brand shadow-brand"
                    />
                  ) : (
                    <motion.span
                      aria-hidden="true"
                      layoutId={`task-filter-${tabLayoutId}`}
                      transition={EASE_IN_OUT}
                      className="absolute inset-0 rounded-full bg-brand shadow-brand"
                    />
                  ))}
                {isSelected && (
                  <Check size={13} strokeWidth={2.5} aria-hidden="true" className="relative z-10 shrink-0" />
                )}
                <span className="relative z-10">{tab.label}</span>
                <span
                  className={cn(
                    'relative z-10 font-mono tabular-nums',
                    isSelected ? 'text-on-primary/85' : 'text-ink-muted',
                  )}
                >
                  ({tab.count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="tabpanel"
        id={`${tabLayoutId}-panel`}
        aria-labelledby={`${tabLayoutId}-tab-${selectedFilter}`}
        className="space-y-5"
      >
        {visibleColumns.map((column) => {
          const columnTasks = tasks.filter((task) => task.state === column.id);

          return (
            <div
              key={column.id}
              role="group"
              aria-label={`${column.title} tasks`}
              className="min-w-0"
            >
              <div className="mb-2 flex items-center gap-2 border-b border-edge/70 pb-2">
                <h3 className="font-heading text-label-lg font-bold text-ink">{column.title}</h3>
                <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-surface-inset px-2 py-0.5 font-mono text-label-xs tabular-nums text-ink-secondary">
                  {columnTasks.length}
                </span>
              </div>

              {columnTasks.length === 0 ? (
                <p className="rounded-xl border border-dashed border-edge/70 bg-surface-sunken/30 px-4 py-3 text-body-xs sm:text-body-sm text-ink-muted">
                  {column.empty}
                </p>
              ) : (
                <div className="divide-y divide-edge/60">
                  {columnTasks.map((task) => (
                    <TaskRow key={task.id} task={task} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

export const DashboardTaskBoardSkeleton: React.FC = () => (
  <div className="space-y-4" aria-hidden="true">
    <div className="flex items-center justify-between">
      <Skeleton className="h-6 w-32" />
      <Skeleton className="h-9 w-52 rounded-full" />
    </div>
    {[0, 1, 2].map((row) => (
      <Skeleton key={row} className="h-16 w-full rounded-2xl" />
    ))}
  </div>
);

export default DashboardTaskBoard;