import {
  BarChart3,
  CalendarDays,
  Code2,
  Download,
  FileCheck,
  GraduationCap,
  HardDrive,
  Home,
  Layers,
  LibraryBig,
  Mail,
  MailOpen,
  Megaphone,
  ShieldCheck,
  Terminal,
  Users,
  Vote,
  type LucideIcon,
} from 'lucide-react';
import type { AdminRole } from '@/types';
import type { AdminTab } from './Sidebar';
import { isTabAllowedForRole } from '@/shared/lib/roles';

const isCodeChefEnabled = import.meta.env.VITE_FEATURE_CODECHEF !== 'false';

export interface SubAdminNavItem {
  id: AdminTab;
  label: string;
  icon: LucideIcon;
}

export interface SubAdminNavCategory {
  id: string;
  /** Compact label used in the sticky top bar. */
  label: string;
  /** Label shown in the secondary sub-nav bar when multiple items are visible. */
  sectionLabel: string;
  items: SubAdminNavItem[];
}

export const SUB_ADMIN_NAV_CATEGORIES: SubAdminNavCategory[] = [
  {
    id: 'home',
    label: 'Home',
    sectionLabel: 'Home',
    items: [{ id: 'home', label: 'Home', icon: Home }],
  },
  {
    id: 'dashboard',
    label: 'Dashboard',
    sectionLabel: 'Dashboard',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: Home }],
  },
  {
    id: 'students',
    label: 'Students',
    sectionLabel: 'Students',
    items: [
      { id: 'students', label: 'All students', icon: Users },
      { id: 'github', label: 'GitHub', icon: HardDrive },
      ...(isCodeChefEnabled ? [{ id: 'codechef' as AdminTab, label: 'CodeChef', icon: Terminal }] : []),
      { id: 'leetcode', label: 'LeetCode', icon: Code2 },
      { id: 'resume-jobs', label: 'Resume Jobs', icon: FileCheck },
    ],
  },
  {
    id: 'moderation',
    label: 'Moderation',
    sectionLabel: 'Moderation',
    items: [{ id: 'moderation', label: 'Moderation queue', icon: ShieldCheck }],
  },
  {
    id: 'learning',
    label: 'Learning',
    sectionLabel: 'Learning',
    items: [
      { id: 'learning', label: 'Courses & Quizzes', icon: GraduationCap },
      { id: 'resources', label: 'Resources', icon: LibraryBig },
    ],
  },
  {
    id: 'events',
    label: 'Events',
    sectionLabel: 'Events',
    items: [
      { id: 'events', label: 'All events', icon: CalendarDays },
      { id: 'event-registrations', label: 'Registrations', icon: Layers },
      { id: 'teams', label: 'Teams', icon: Users },
    ],
  },
  {
    id: 'voting',
    label: 'Voting',
    sectionLabel: 'Voting',
    items: [
      { id: 'voting', label: 'Voting Management', icon: Vote },
      { id: 'voting-results', label: 'Voting Results', icon: BarChart3 },
    ],
  },
  {
    id: 'communications',
    label: 'Comms',
    sectionLabel: 'Communications',
    items: [
      { id: 'communications', label: 'Announcements', icon: Megaphone },
      { id: 'email-automation', label: 'Email Automation', icon: Mail },
      { id: 'email-history', label: 'Email History', icon: MailOpen },
    ],
  },
  {
    id: 'data',
    label: 'Data',
    sectionLabel: 'Data',
    items: [
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      { id: 'exports', label: 'Exports', icon: Download },
    ],
  },
];

export interface ResolvedSubAdminNavCategory extends SubAdminNavCategory {
  /** Destination tab when the top-bar link is clicked (first allowed tab in category). */
  targetTab: AdminTab;
  /** Display label for the top bar link (uses item label for single-item categories where clearer). */
  topBarLabel: string;
}

export function getVisibleSubAdminCategories(
  role?: AdminRole | string | null,
): ResolvedSubAdminNavCategory[] {
  return SUB_ADMIN_NAV_CATEGORIES.map((category) => {
    const allowedItems = category.items.filter((item) => isTabAllowedForRole(item.id, role));
    if (allowedItems.length === 0) return null;

    // For single-item categories like Comms -> Announcements, prefer the specific label
    // while keeping short names for Students/Moderation/Home/Dashboard.
    const useItemLabel =
      allowedItems.length === 1 &&
      category.id !== 'students' &&
      category.id !== 'moderation';

    return {
      ...category,
      items: allowedItems,
      targetTab: allowedItems[0].id,
      topBarLabel: useItemLabel ? allowedItems[0].label : category.label,
    };
  }).filter((category): category is ResolvedSubAdminNavCategory => category !== null);
}

export function findSubAdminCategoryForTab(
  activeTab: AdminTab,
  role?: AdminRole | string | null,
): ResolvedSubAdminNavCategory | null {
  const effectiveTab: AdminTab = activeTab === 'submissions' ? 'moderation' : activeTab;
  const categories = getVisibleSubAdminCategories(role);
  return categories.find((cat) => cat.items.some((item) => item.id === effectiveTab)) ?? null;
}
