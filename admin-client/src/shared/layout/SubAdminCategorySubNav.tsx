import React from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import type { AdminRole } from '@/types';
import type { AdminTab } from './Sidebar';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { prefetchAdminRoute } from '@/router/routePrefetch';
import { findSubAdminCategoryForTab } from './subAdminNav';

const EASE_IN_OUT = { duration: 0.24, ease: [0.4, 0, 0.2, 1] } as const;

export interface SubAdminCategorySubNavProps {
  activeTab: AdminTab;
  userRole?: AdminRole | string | null;
  pendingModeration?: number;
}

/**
 * Pill sub-navigation rendered below the sticky top bar whenever the active
 * sub-admin category has two or more permitted pages (matching the student
 * portal's `CategorySubNav`).
 */
export const SubAdminCategorySubNav: React.FC<SubAdminCategorySubNavProps> = ({
  activeTab,
  userRole,
  pendingModeration = 0,
}) => {
  const shouldReduce = useReducedMotion();
  const category = findSubAdminCategoryForTab(activeTab, userRole);

  if (!category || category.items.length <= 1) return null;

  const effectiveTab: AdminTab = activeTab === 'submissions' ? 'moderation' : activeTab;

  return (
    <nav
      aria-label={`${category.sectionLabel} sections`}
      className="mb-6 flex items-center gap-3 overflow-x-auto border-b border-edge/70 pt-0.5 pb-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <span className="hidden shrink-0 font-mono text-label-xs font-semibold uppercase tracking-[0.14em] text-ink-muted sm:inline">
        {category.sectionLabel}
      </span>
      <span className="hidden h-4 w-px shrink-0 bg-edge sm:inline-block" aria-hidden="true" />

      <div className="flex items-center gap-1.5">
        {category.items.map((item) => {
          const Icon = item.icon;
          const active = effectiveTab === item.id;
          const showBadge = item.id === 'moderation' && pendingModeration > 0;

          return (
            <NavLink
              key={item.id}
              to={`/admin/${item.id}`}
              onMouseEnter={() => prefetchAdminRoute(item.id)}
              onFocus={() => prefetchAdminRoute(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 font-ui text-label-sm font-medium transition-colors duration-quick ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring md:min-h-9 ${
                active ? 'font-semibold text-brand-soft-text' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {active ? (
                shouldReduce ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full border border-brand/25 bg-brand-soft"
                  />
                ) : (
                  <motion.span
                    layoutId={`subadmin-category-subnav-${category.id}`}
                    aria-hidden="true"
                    transition={EASE_IN_OUT}
                    className="pointer-events-none absolute inset-0 rounded-full border border-brand/25 bg-brand-soft"
                  />
                )
              ) : null}
              <Icon
                strokeWidth={active ? 2 : 1.75}
                className="relative z-10 h-3.5 w-3.5"
                aria-hidden="true"
              />
              <span className="relative z-10 whitespace-nowrap">{item.label}</span>
              {showBadge && (
                <span className="relative z-10 rounded-full bg-brand px-1.5 py-0.5 font-mono text-xs font-bold leading-none tabular-nums text-on-primary">
                  {pendingModeration > 99 ? '99+' : pendingModeration}
                </span>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
