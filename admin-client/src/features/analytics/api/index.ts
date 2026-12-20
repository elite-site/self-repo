import { apiClient } from '@/shared/api';
import { AdminStats, AnalyticsResponse } from '../types';

export interface SubAdminHomeResponse {
  role: string;
  identifiers: string[];
  metrics: {
    totalStudents: number;
    reviewedByMe: number;
    pendingModeration: number;
    pendingBreakdown: {
      videos: number;
      resumes: number;
      achievements: number;
      certificates: number;
      projects: number;
    };
    openEvents: number;
    activeCampaigns: number;
  };
  heatmap: {
    totalActions: number;
    activeDays: number;
    currentStreak: number;
    longestStreak: number;
    dailyContributions: Array<{ date: string; count: number }>;
  };
  recentActivity: Array<{
    id: string;
    category: string;
    action: string;
    details: string | null;
    status: string;
    createdAt: string;
  }>;
  timestamp: string;
}

export const analyticsApi = {
  async getStats(eventId?: string): Promise<AdminStats> {
    const res = await apiClient.get('/admin/api/stats', { params: { eventId } });
    return res.data;
  },

  async getAnalytics(): Promise<AnalyticsResponse> {
    const res = await apiClient.get('/admin/api/portal/analytics');
    return res.data;
  },

  async getSubAdminHome(): Promise<SubAdminHomeResponse> {
    const res = await apiClient.get('/admin/api/me/home');
    return res.data;
  },
};
