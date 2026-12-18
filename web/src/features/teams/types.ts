export const DEFAULT_TEAM_MIN = 2;
export const DEFAULT_TEAM_MAX = 6;

export interface TeamMember {
  id?: string;
  studentId?: string;
  student?: {
    id?: string;
    name?: string;
    rollNo?: string;
    year?: number;
    section?: string;
    photoUrl?: string | null;
  };
  name?: string;
  rollNo?: string;
}

export interface TeamProjectSummary {
  id: string;
  title: string;
  description?: string | null;
  technologies?: string[];
  githubUrl?: string | null;
  driveVideoUrl?: string | null;
  status: string;
  isPublic?: boolean;
  studentId?: string;
}

export interface Team {
  id: string;
  name: string;
  description?: string | null;
  leaderId?: string;
  eventId?: string | null;
  status?: 'FORMING' | 'ACTIVE' | 'COMPLETE' | 'REJECTED';
  minMembers?: number;
  maxMembers?: number;
  isLeader?: boolean;
  isStandalone?: boolean;
  event?: {
    id: string;
    name?: string;
    title?: string;
    teamEnabled?: boolean;
    teamMin?: number;
    teamMax?: number;
  } | null;
  members?: TeamMember[];
  invitations?: Array<{
    id: string;
    student?: {
      id: string;
      name: string;
      rollNo: string;
    };
  }>;
  projects?: TeamProjectSummary[];
}

export interface TeamInvitation {
  id: string;
  teamId?: string;
  team?: {
    id: string;
    name: string;
    event?: {
      id: string;
      name?: string;
      title?: string;
    } | null;
    members?: Array<{ id: string }>;
  };
  event?: {
    id: string;
    name?: string;
    title?: string;
  } | null;
}
