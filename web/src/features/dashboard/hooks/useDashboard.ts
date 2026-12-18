import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dashboardApi } from '../api';
import { UNREAD_COUNT_QUERY_KEY } from '@/shared/lib/queryClient';
import { useSession } from '@/context/SessionContext';
import { StudentDashboardResponse, DashboardTask, DashboardTone } from '../types';
import { Notification } from '@/shared/types';
import { getNotificationDestination, navigateToNotification } from '@/shared/utils/notificationRouting';
import { formatContentStatus } from '@/shared/utils/status';
import { notificationsApi } from '@/features/notifications/api';
import { githubApi } from '@/features/github/api';
import { celebrate, clearCelebrationTimers } from '@/shared/lib/celebrate';
import { useToast } from '@/shared/ui/ToastProvider';
import { User, FileText, Plus, FolderOpen, Video, Calendar, Users, BookOpen } from 'lucide-react';
import { QuickActionItem } from '../components/DashboardQuickActions';

const SETUP_ITEMS = [
  {
    id: 'photo',
    label: 'Profile photo',
    to: '/profile/edit',
    destination: 'your profile',
    icon: User,
    cta: 'Add photo',
    todo: 'Not added',
    done: 'Added',
    hint: 'A face makes your profile recognisable at a glance.',
  },
  {
    id: 'bio',
    label: 'Biography',
    to: '/profile/edit',
    destination: 'your profile',
    icon: FileText,
    cta: 'Write biography',
    todo: 'Not written',
    done: 'Written',
    hint: 'A few lines on what you build and why.',
  },
  {
    id: 'skills',
    label: 'Technical skills',
    to: '/profile/edit',
    destination: 'your profile',
    icon: Plus,
    cta: 'Add skills',
    todo: 'None listed',
    done: 'Listed',
    hint: 'The tools you work in, so recruiters can search for them.',
  },
  {
    id: 'resume',
    label: 'Resume',
    to: '/resume',
    destination: 'your resume',
    icon: FileText,
    cta: 'Upload resume',
    todo: 'Not uploaded',
    done: 'Uploaded',
    hint: 'One PDF a recruiter can download without asking you.',
  },
  {
    id: 'project',
    label: 'First project',
    to: '/portfolio',
    destination: 'your portfolio',
    icon: FolderOpen,
    cta: 'Add project',
    todo: 'None yet',
    done: 'Added',
    hint: 'One finished project beats an empty portfolio.',
  },
] as const;


const shortDate = (value: string | undefined) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

export const toTitleCase = (str: string): string =>
  str
    .toLowerCase()
    .split(/\s+/)
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ''))
    .join(' ');

/**
 * Extracts a student's first name (given name) from their full name.
 * In college rosters and official records, names are stored as "[Surname] [GivenName]"
 * (e.g. "ADABALA BHAVITHA" or "K. BHAVITHA"). The first token is the surname / last name,
 * and the given name(s) follow.
 */
export function extractFirstName(rawName?: string | null): string {
  if (!rawName) return 'there';
  const trimmed = rawName.trim();
  if (!trimmed || trimmed.toLowerCase() === 'there') return 'there';

  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'there';
  if (parts.length === 1) return toTitleCase(parts[0]);

  // If the last token is an initial (e.g. "Bhavitha A." or "Bhavitha K"),
  // the given name is at the start.
  const lastPart = parts[parts.length - 1];
  if (/^[A-Za-z]\.?$/.test(lastPart)) {
    return toTitleCase(parts.slice(0, -1).join(' '));
  }

  // Otherwise, the surname is the first token (e.g. "Adabala Bhavitha" or "A. Bhavitha"),
  // and the given name is the remainder.
  const givenName = parts.slice(1).join(' ') || parts[0];
  return toTitleCase(givenName);
}

export function useDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const { showToast } = useToast();

  useEffect(() => () => clearCelebrationTimers(), []);

  const {
    data: dashboardData,
    dataUpdatedAt: dashboardUpdatedAt,
    isLoading,
    isError,
    refetch,
  } = useQuery<StudentDashboardResponse>({
    queryKey: ['dashboard'],
    queryFn: () => dashboardApi.getDashboard(),
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (typeof dashboardData?.unreadNotificationsCount !== 'number') return;
    const unreadState = queryClient.getQueryState(UNREAD_COUNT_QUERY_KEY);
    if (!unreadState || unreadState.dataUpdatedAt < dashboardUpdatedAt) {
      queryClient.setQueryData(UNREAD_COUNT_QUERY_KEY, {
        unreadCount: dashboardData.unreadNotificationsCount,
      });
    }
  }, [dashboardData?.unreadNotificationsCount, dashboardUpdatedAt, queryClient]);

  const profile = dashboardData?.profile ?? null;
  const resume = dashboardData?.resume ?? null;
  const counts = dashboardData?.counts ?? { projects: 0, achievements: 0, certificates: 0 };
  const events = useMemo(() => dashboardData?.events ?? [], [dashboardData?.events]);
  const registrations = dashboardData?.registrations ?? [];
  const votingCampaigns = dashboardData?.votingCampaigns ?? [];
  const notifications: Notification[] = useMemo(
    () => (dashboardData?.notifications ?? []).filter((n) => n.type !== 'EVENT'),
    [dashboardData?.notifications],
  );
  const github = dashboardData?.github ?? null;
  const learning = useMemo(
    () => dashboardData?.learning ?? { activeCount: 0, completedCount: 0, totalCount: 0 },
    [dashboardData?.learning],
  );

  const profileError = isError && !profile ? 'We could not load your profile right now.' : null;
  const eventsError = isError && events.length === 0 ? 'We could not load department events right now.' : null;
  const votingError = isError && votingCampaigns.length === 0 ? 'We could not load voting campaigns right now.' : null;
  const notifError = isError && notifications.length === 0 ? 'We could not load your recent activity right now.' : null;

  const markNotificationMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markNotificationRead(id),
    onSuccess: (_res, id) => {
      queryClient.setQueryData<StudentDashboardResponse>(['dashboard'], (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          notifications: (prev.notifications || []).map((n) =>
            n.id === id ? { ...n, isRead: true, status: 'READ' as const } : n
          ),
          unreadNotificationsCount: Math.max(0, (prev.unreadNotificationsCount || 1) - 1),
        };
      });
      queryClient.invalidateQueries({ queryKey: UNREAD_COUNT_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const handleNotificationClick = (n: Notification) => {
    if (!n.isRead && n.status !== 'READ') {
      markNotificationMutation.mutate(n.id);
    }
    const destination = getNotificationDestination(n);
    navigateToNotification(destination, navigate);
  };

  const [clearingNotifs, setClearingNotifs] = useState(false);

  const handleClearAllNotifications = async () => {
    setClearingNotifs(true);
    try {
      await notificationsApi.markAllNotificationsRead();
      queryClient.setQueryData<StudentDashboardResponse>(['dashboard'], (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          notifications: [],
          unreadNotificationsCount: 0,
        };
      });
      queryClient.setQueryData(UNREAD_COUNT_QUERY_KEY, { unreadCount: 0 });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {
      showToast('Failed to clear notifications. Please try again.', 'error');
    } finally {
      setClearingNotifs(false);
    }
  };

  const [githubBannerDismissed, setGithubBannerDismissed] = useState(false);

  const isReminderSnoozed = useMemo(() => {
    if (!github) return false;
    if (github.reminderSnoozedUntil) {
      return new Date(github.reminderSnoozedUntil).getTime() > Date.now();
    }
    return false;
  }, [github]);

  const showGithubBanner =
    !githubBannerDismissed &&
    github &&
    !github.connected &&
    !isReminderSnoozed;

  const handleSnoozeGithub = async () => {
    setGithubBannerDismissed(true);
    try {
      const res = await githubApi.snoozeGithubReminder();
      queryClient.setQueryData<StudentDashboardResponse>(['dashboard'], (prev) => {
        if (!prev || !prev.github) return prev;
        return {
          ...prev,
          github: {
            ...prev.github,
            reminderSnoozedUntil:
              res.snoozedUntil || new Date(Date.now() + 7 * 86400000).toISOString(),
          },
        };
      });
    } catch {
      // Optimistic dismiss remains active
    }
  };

  const checkPhoto = !!profile?.photoUrl;
  const checkBio = !!(profile?.bio || profile?.biography);
  const checkSkills = !!(profile?.skills && profile.skills.length > 0);
  const effectiveVideoStatus = profile?.video?.status;
  const checkVideo = !!profile?.video;
  const checkResume = !!(resume?.exists || resume?.driveFileId);
  const checkProjects = (counts?.projects ?? 0) > 0;

  const videoStatus = {
    label: formatContentStatus(effectiveVideoStatus),
    tone: (effectiveVideoStatus === 'APPROVED'
      ? 'badge-approved'
      : effectiveVideoStatus === 'CHANGES_REQUESTED'
        ? 'badge-changes'
        : effectiveVideoStatus === 'REJECTED'
          ? 'badge-rejected'
          : effectiveVideoStatus === 'PENDING' || effectiveVideoStatus === 'UNDER_REVIEW'
            ? 'badge-pending'
            : 'badge-draft') as DashboardTone,
  };

  let videoState: 'todo' | 'progress' | 'done' = 'todo';
  if (checkVideo) {
    if (effectiveVideoStatus === 'APPROVED') {
      videoState = 'done';
    } else if (effectiveVideoStatus === 'PENDING' || effectiveVideoStatus === 'UNDER_REVIEW') {
      videoState = 'progress';
    } else {
      videoState = 'todo';
    }
  }

  const tasks: DashboardTask[] = useMemo(() => {
    return [
      ...SETUP_ITEMS.map<DashboardTask>((item) => {
        const done =
          item.id === 'photo'
            ? checkPhoto
            : item.id === 'bio'
              ? checkBio
              : item.id === 'skills'
                ? checkSkills
                : item.id === 'resume'
                  ? checkResume
                  : checkProjects;

        return {
          id: item.id,
          title: item.label,
          hint: item.hint,
          to: item.to,
          destination: item.destination,
          icon: item.icon,
          state: done ? 'done' : 'todo',
          tone: done ? ('badge-approved' as DashboardTone) : ('badge-draft' as DashboardTone),
          badge: done ? item.done : item.todo,
          cta: item.cta,
        };
      }),
      {
        id: 'video',
        title: 'Intro video',
        hint:
          videoState === 'progress'
            ? 'With the moderation team — nothing needed from you.'
            : 'Ninety seconds of you introducing yourself.',
        dateChip:
          videoState === 'progress'
            ? shortDate(profile?.submission?.submittedAt)
              ? `Sent ${shortDate(profile?.submission?.submittedAt)}`
              : undefined
            : undefined,
        to: '/intro-video',
        destination: 'your intro video',
        icon: Video,
        state: videoState,
        tone: videoStatus.tone,
        badge: videoStatus.label,
        cta: 'Upload video',
      },
    ];
  }, [checkPhoto, checkBio, checkSkills, checkResume, checkProjects, videoState, videoStatus.tone, videoStatus.label, profile?.submission?.submittedAt]);

  const doneCount = tasks.filter((i) => i.state === 'done').length;
  const inProgressCount = tasks.filter((i) => i.state === 'progress').length;
  const remainingCount = tasks.filter((i) => i.state === 'todo').length;
  const completedCount = doneCount;
  const isComplete = tasks.length > 0 && doneCount === tasks.length;
  const completionPercentage = isComplete
    ? 100
    : tasks.length > 0
      ? Math.round((doneCount / tasks.length) * 100)
      : 0;

  const readinessSubLabel = useMemo(() => {
    if (isComplete) {
      return 'Resume & Portfolio verified';
    }
    if (inProgressCount > 0) {
      return `${doneCount} of ${tasks.length} ready · Video under review`;
    }
    if (checkResume && checkProjects) {
      return 'Resume & Projects verified';
    }
    if (checkResume && !checkProjects) {
      return 'Resume verified · Add projects';
    }
    if (!checkResume && checkProjects) {
      return 'Projects added · Upload resume';
    }
    return `${doneCount} of ${tasks.length} requirements met`;
  }, [isComplete, inProgressCount, doneCount, tasks.length, checkResume, checkProjects]);

  const courseProgress = useMemo(() => {
    const active = learning.activeCount ?? 0;
    const completed = learning.completedCount ?? 0;
    const total = learning.totalCount ?? (active + completed);

    if (total === 0) {
      return {
        value: 0,
        suffix: ' Enrolled',
        subLabel: 'Explore courses in LearningHub',
      };
    }

    return {
      value: active,
      suffix: active === 1 ? ' Module Active' : ' Modules Active',
      subLabel: `${active} in progress, ${completed} completed`,
    };
  }, [learning]);

  useEffect(() => {
    if (!profile || !dashboardData) return;
    const key = `elite:completion:${profile.rollNo ?? 'me'}`;
    try {
      const stored = window.localStorage.getItem(key);
      window.localStorage.setItem(key, String(completionPercentage));
      if (stored !== null && Number(stored) < 100 && isComplete && completionPercentage === 100) {
        void celebrate('complete');
      }
    } catch {
      return;
    }
  }, [profile, dashboardData, isComplete, completionPercentage]);

  const upcomingEvents = useMemo(() => {
    const now = Date.now();
    return [...events]
      .filter((evt) => {
        const raw = (evt as { endAt?: string; date?: string }).endAt || evt.date;
        if (!raw) return true;
        const ts = new Date(raw).getTime();
        return !Number.isFinite(ts) || ts >= now;
      })
      .sort((a, b) => {
        const ta = a.date ? new Date(a.date).getTime() : Number.POSITIVE_INFINITY;
        const tb = b.date ? new Date(b.date).getTime() : Number.POSITIVE_INFINITY;
        const normA = Number.isFinite(ta) ? ta : Number.POSITIVE_INFINITY;
        const normB = Number.isFinite(tb) ? tb : Number.POSITIVE_INFINITY;
        return normA - normB;
      })
      .slice(0, 3);
  }, [events]);

  const studentName = profile?.name || session?.student?.name;
  const firstName = extractFirstName(studentName);
  const credentialsCount = (counts?.achievements ?? 0) + (counts?.certificates ?? 0);

  const todayLine = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const contextLine = profile?.year ? `${todayLine} · Year ${profile.year}` : todayLine;

  const projectCount = counts?.projects ?? 0;
  const quickActions: QuickActionItem[] = useMemo(
    () => [
      {
        label: 'Resources',
        hint: 'Semester study materials',
        to: '/resources',
        icon: BookOpen,
      },
      {
        label: 'Upload video',
        hint: videoStatus.label,
        to: '/intro-video',
        icon: Video,
      },
      {
        label: 'Add project',
        hint: `${projectCount} project${projectCount === 1 ? '' : 's'} · ${credentialsCount} credential${credentialsCount === 1 ? '' : 's'}`,
        to: '/portfolio',
        icon: FolderOpen,
      },
      {
        label: 'Browse events',
        hint: upcomingEvents.length
          ? `${upcomingEvents.length} upcoming`
          : 'Nothing scheduled yet',
        to: '/events',
        icon: Calendar,
      },
      {
        label: 'View team',
        hint: 'Your team workspace',
        to: '/teams',
        icon: Users,
      },
      {
        label: 'Edit profile',
        hint: isComplete ? 'All set' : `${remainingCount} step${remainingCount === 1 ? '' : 's'} left`,
        to: '/profile/edit',
        icon: User,
      },
      {
        label: 'Resume',
        hint: checkResume ? 'Uploaded' : 'Not uploaded yet',
        to: '/resume',
        icon: FileText,
      },
    ],
    [
      videoStatus.label,
      projectCount,
      credentialsCount,
      upcomingEvents.length,
      isComplete,
      remainingCount,
      checkResume,
    ],
  );

  return {
    dashboardData,
    profile,
    session,
    resume,
    counts,
    events,
    upcomingEvents,
    registrations,
    votingCampaigns,
    notifications,
    github,
    isLoading,
    isError,
    profileError,
    eventsError,
    votingError,
    notifError,
    showGithubBanner,
    tasks,
    completedCount,
    isComplete,
    completionPercentage,
    readinessSubLabel,
    courseProgress,
    firstName,
    contextLine,
    quickActions,
    refetch,
    handleNotificationClick,
    handleClearAllNotifications,
    clearingNotifs,
    handleSnoozeGithub,
  };
}
