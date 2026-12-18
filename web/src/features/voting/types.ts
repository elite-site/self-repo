export interface VotingCandidate {
  id: string;
  name?: string;
  rollNo?: string;
  bio?: string;
  photoUrl?: string | null;
  voteCount?: number;
  student?: {
    id?: string;
    name?: string;
    rollNo?: string;
    section?: string;
    profile?: {
      photoUrl?: string | null;
    };
  };
}

export interface VotingCampaign {
  id: string;
  title: string;
  description?: string;
  startDate?: string;
  startsAt?: string;
  endDate?: string;
  endsAt?: string;
  status?: string;
  computedStatus?: 'ACTIVE' | 'NOT_STARTED' | 'CLOSED' | (string & {});
  statusMessage?: string;
  hasVoted?: boolean;
  votedCandidateId?: string | null;
  totalVotes?: number;
  candidates?: VotingCandidate[];
}
