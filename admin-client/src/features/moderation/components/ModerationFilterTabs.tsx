import React from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import { Inbox, Film, FileText, Award, FolderGit2, Trophy } from 'lucide-react';
import { TabType } from '../types';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS } from '@/shared/lib/motion';

export const TAB_CONFIG: Array<{ id: TabType; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'all', label: 'All Submissions', icon: Inbox },
  { id: 'videos', label: 'Intro Videos', icon: Film },
  { id: 'resumes', label: 'Resumes', icon: FileText },
  { id: 'certificates', label: 'Certificates', icon: Award },
  { id: 'projects', label: 'Projects', icon: FolderGit2 },
  { id: 'github-projects', label: 'GitHub Projects', icon: FolderGit2 },
  { id: 'achievements', label: 'Achievements', icon: Trophy },
];

interface ModerationFilterTabsProps {
  activeTab: TabType;
  counts: Record<TabType, number>;
  onTabChange: (tab: TabType) => void;
  showGithubTab?: boolean;
}

export const ModerationFilterTabs: React.FC<ModerationFilterTabsProps> = ({
  activeTab,
  counts,
  onTabChange,
  showGithubTab = true,
}) => {
  const shouldReduce = useReducedMotion();
  const visibleTabs = showGithubTab
    ? TAB_CONFIG
    : TAB_CONFIG.filter((t) => t.id !== 'github-projects');

  return (
    <LayoutGroup id="moderation-filter-tabs">
      <div
        className="flex items-center gap-2 overflow-x-auto overflow-y-hidden pb-2 pt-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-b border-edge"
        role="tablist"
        aria-label="Moderation filters"
      >
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const count = counts[tab.id];
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              role="tab"
              aria-selected={isActive}
              className={`relative shrink-0 flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-quick cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                isActive
                  ? 'text-on-primary'
                  : 'bg-surface border border-edge text-ink-secondary hover:text-ink hover:bg-surface-sunken'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={shouldReduce ? undefined : 'moderation-category-pill'}
                  aria-hidden="true"
                  transition={MOTION_SPRINGS.tab}
                  className="absolute inset-0 rounded-xl bg-brand shadow-sm"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-2">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-on-primary' : 'text-ink-muted'}`} />
                <span>{tab.label}</span>
                <span
                  className={`ml-0.5 text-xs px-2 py-0.5 rounded-full font-mono tabular-nums font-bold ${
                    isActive
                      ? 'bg-on-primary/20 text-on-primary'
                      : 'bg-surface-sunken text-ink-muted border border-edge'
                  }`}
                >
                  {count}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
};
