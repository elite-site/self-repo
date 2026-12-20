export interface LeetCodeDifficultyStats {
  easy: number;
  medium: number;
  hard: number;
  total: number;
  totalEasy: number;
  totalMedium: number;
  totalHard: number;
  totalQuestions: number;
}

export interface LeetCodeContestPoint {
  title: string;
  timestamp: number;
  date: string;
  rating: number;
  ranking: number;
  problemsSolved: number;
  totalProblems: number;
}

export interface LeetCodeHeatmapDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface LeetCodeBadge {
  id: string;
  displayName: string;
  icon: string | null;
}

export interface LeetCodeRecentSubmission {
  title: string;
  titleSlug: string;
  timestamp: number;
  date: string;
}

export interface LeetCodeProfileDto {
  username: string;
  realName: string | null;
  avatar: string | null;
  ranking: number | null;
  reputation: number | null;
  country: string | null;
  company: string | null;
  school: string | null;
  aboutMe: string | null;
  githubUrl: string | null;
  solved: LeetCodeDifficultyStats;
  contest: {
    attended: number;
    rating: number | null;
    globalRanking: number | null;
    topPercentage: number | null;
    badge: string | null;
    history: LeetCodeContestPoint[];
  };
  heatmap: {
    totalSubmissions: number;
    totalActiveDays: number;
    currentStreak: number;
    longestStreak: number;
    daily: LeetCodeHeatmapDay[];
  };
  badges: LeetCodeBadge[];
  recentAccepted: LeetCodeRecentSubmission[];
  fetchedAt: string;
  cached: boolean;
}
