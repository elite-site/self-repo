import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { LucideIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

export interface QuickActionItem {
  label: string;
  hint: string;
  to: string;
  icon: LucideIcon;
}

interface DashboardQuickActionsProps {
  actions: QuickActionItem[];
}

const SCROLL_OFFSET = 240;

export const DashboardQuickActions: React.FC<DashboardQuickActionsProps> = ({ actions }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const shouldReduce = useReducedMotion();

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 4);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 4);
  }, []);

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (!el) return;

    const handleResize = () => checkScroll();
    window.addEventListener('resize', handleResize);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => checkScroll());
      ro.observe(el);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      ro?.disconnect();
    };
  }, [checkScroll, actions]);

  const handleScroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const offset = direction === 'left' ? -SCROLL_OFFSET : SCROLL_OFFSET;
    el.scrollBy({
      left: offset,
      behavior: shouldReduce ? 'auto' : 'smooth',
    });
  };

  return (
    <section aria-labelledby="quick-actions-heading" className="relative group">
      <h2 id="quick-actions-heading" className="sr-only">
        Quick actions
      </h2>

      {/* Visual overflow indicator & navigation: Left */}
      {canScrollLeft && (
        <div className="absolute left-0 top-0 bottom-0 z-10 flex items-center pointer-events-none">
          <div
            aria-hidden="true"
            className="absolute left-0 top-0 bottom-0 w-12 sm:w-16 bg-surface-canvas/80"
          />
          <button
            type="button"
            onClick={() => handleScroll('left')}
            aria-label="Scroll quick actions left"
            className="pointer-events-auto ml-1 sm:ml-2 flex size-11 items-center justify-center rounded-full border border-edge bg-surface/95 text-ink-secondary hover:text-ink hover:border-brand shadow-sm transition-all duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)] focus:outline-none focus:ring-2 focus:ring-focus"
          >
            <ChevronLeft className="size-4 sm:size-5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Horizontal Sybiosme pill strip: no boxy card grids */}
      <div
        ref={scrollRef}
        onScroll={checkScroll}
        tabIndex={0}
        role="region"
        aria-label="Quick actions"
        className="flex items-center gap-2 overflow-x-auto scroll-smooth py-1 px-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {actions.map((action) => (
          <Link
            key={action.to + action.label}
            to={action.to}
            className="group/pill inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-full border border-edge/80 bg-surface/75 px-3.5 py-2 transition-all duration-normal ease-in-out hover:border-brand/45 hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-soft-text transition-colors duration-quick ease-in-out group-hover/pill:bg-brand group-hover/pill:text-on-brand">
              <action.icon className="size-3.5" strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="whitespace-nowrap font-ui text-label-md font-semibold text-ink">
              {action.label}
            </span>
          </Link>
        ))}
      </div>

      {/* Visual overflow indicator & navigation: Right */}
      {canScrollRight && (
        <div className="absolute right-0 top-0 bottom-0 z-10 flex items-center justify-end pointer-events-none">
          <div
            aria-hidden="true"
            className="absolute right-0 top-0 bottom-0 w-12 sm:w-16 bg-surface-canvas/80"
          />
          <button
            type="button"
            onClick={() => handleScroll('right')}
            aria-label="Scroll quick actions right"
            className="pointer-events-auto mr-1 sm:mr-2 flex size-11 items-center justify-center rounded-full border border-edge bg-surface/95 text-ink-secondary hover:text-ink hover:border-brand shadow-sm transition-all duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)] focus:outline-none focus:ring-2 focus:ring-focus"
          >
            <ChevronRight className="size-4 sm:size-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
};
