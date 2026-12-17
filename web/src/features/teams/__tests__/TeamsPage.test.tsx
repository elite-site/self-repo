import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TeamsPage } from '../pages/TeamsPage';
import * as useTeamsModule from '../hooks/useTeams';

vi.mock('../hooks/useTeams', () => ({
  useTeams: vi.fn(),
  teamsKeys: { all: ['teams'], overview: () => ['teams', 'overview'] },
}));

function buildUseTeamsMock(overrides: Record<string, unknown> = {}) {
  return {
    teams: [],
    invitations: [],
    events: [],
    loading: false,
    error: null,
    removingTeamId: null,
    teamError: null,
    teamNotice: null,
    createModalOpen: false,
    setCreateModalOpen: vi.fn(),
    teamName: '',
    setTeamName: vi.fn(),
    teamDescription: '',
    setTeamDescription: vi.fn(),
    selectedEventId: '',
    setSelectedEventId: vi.fn(),
    creating: false,
    createError: null,
    inviteModalOpen: false,
    setInviteModalOpen: vi.fn(),
    inviteRollNo: '',
    setInviteRollNo: vi.fn(),
    inviting: false,
    inviteError: null,
    inviteSuccess: false,
    loadTeamsData: vi.fn(),
    handleRemoveTeam: vi.fn(),
    handleLeaveTeam: vi.fn(),
    handleRemoveMember: vi.fn(),
    handleCreateTeam: vi.fn(),
    handleInvite: vi.fn(),
    handleAcceptInvite: vi.fn(),
    handleDeclineInvite: vi.fn(),
    openCreateModal: vi.fn(),
    openInviteModal: vi.fn(),
    ...overrides,
  };
}

describe('TeamsPage (standalone teams + linked projects)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows team creation even when zero events are open', () => {
    const openCreateModal = vi.fn();
    (useTeamsModule.useTeams as ReturnType<typeof vi.fn>).mockReturnValue(
      buildUseTeamsMock({ events: [], teams: [], openCreateModal }),
    );

    render(
      <MemoryRouter>
        <TeamsPage />
      </MemoryRouter>,
    );

    const createBtn = screen.getByRole('button', { name: /create team/i });
    expect(createBtn).not.toBeDisabled();
    fireEvent.click(createBtn);
    expect(openCreateModal).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/team creation disabled/i)).not.toBeInTheDocument();
  });

  it('renders standalone teams with member bounds (2..6) and linked projects', () => {
    (useTeamsModule.useTeams as ReturnType<typeof vi.fn>).mockReturnValue(
      buildUseTeamsMock({
        teams: [
          {
            id: 't1',
            name: 'Campus Builders',
            description: 'Smart attendance project',
            eventId: null,
            leaderId: 's1',
            isLeader: true,
            isStandalone: true,
            status: 'ACTIVE',
            minMembers: 2,
            maxMembers: 6,
            event: null,
            members: [
              { student: { id: 's1', name: 'Alice', rollNo: '23K61A1201' } },
              { student: { id: 's2', name: 'Bob', rollNo: '23K61A1202' } },
            ],
            projects: [
              {
                id: 'p1',
                title: 'Attendance Vision',
                status: 'APPROVED',
                githubUrl: 'https://github.com/org/vision',
              },
            ],
          },
        ],
      }),
    );

    render(
      <MemoryRouter>
        <TeamsPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('Campus Builders')).toBeInTheDocument();
    expect(screen.getByText('Standalone Project Team')).toBeInTheDocument();
    expect(screen.getByText('2/6 (min 2)')).toBeInTheDocument();
    expect(screen.getByText('Attendance Vision')).toBeInTheDocument();
  });
});
