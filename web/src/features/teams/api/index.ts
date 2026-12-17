import { client } from '@/shared/api/client';
import { Team, TeamInvitation } from '../types';

export interface CreateTeamPayload {
  name: string;
  eventId?: string;
  description?: string | null;
  minMembers?: number;
  maxMembers?: number;
}

export interface UpdateTeamPayload {
  name?: string;
  description?: string | null;
  eventId?: string | null;
  minMembers?: number;
  maxMembers?: number;
}

export const teamsApi = {
  async getMyTeams(): Promise<Team[]> {
    const res = await client.get('/student/teams');
    return res.data;
  },

  async createTeam(data: CreateTeamPayload): Promise<Team> {
    const res = await client.post('/student/teams', data);
    return res.data;
  },

  async updateTeam(teamId: string, data: UpdateTeamPayload): Promise<Team> {
    const res = await client.patch(`/student/teams/${teamId}`, data);
    return res.data;
  },

  async inviteToTeam(teamId: string, rollNo: string): Promise<{ success: boolean; message?: string }> {
    const res = await client.post(`/student/teams/${teamId}/invite`, { rollNo });
    return res.data;
  },

  async leaveTeam(teamId: string): Promise<{ success: boolean; message?: string }> {
    const res = await client.post(`/student/teams/${teamId}/leave`);
    return res.data;
  },

  async removeMember(teamId: string, studentId: string): Promise<{ success: boolean; message?: string }> {
    const res = await client.delete(`/student/teams/${teamId}/members/${studentId}`);
    return res.data;
  },

  async getTeamInvitations(): Promise<TeamInvitation[]> {
    const res = await client.get('/student/team-invitations');
    return res.data;
  },

  async acceptInvitation(id: string): Promise<{ success: boolean; message?: string }> {
    const res = await client.post(`/student/team-invitations/${id}/accept`);
    return res.data;
  },

  async declineInvitation(id: string): Promise<{ success: boolean; message?: string }> {
    const res = await client.post(`/student/team-invitations/${id}/decline`);
    return res.data;
  },

  async removeTeam(teamId: string): Promise<{ success: boolean; message: string }> {
    const res = await client.delete(`/student/teams/${teamId}`);
    return res.data;
  },
};
