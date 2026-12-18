import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, renderHook, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { TeamsPage } from '../pages/TeamsPage';
import { TeamInvitationsList } from '../components/TeamInvitationsList';
import { TeamCard } from '../components/TeamCard';
import { teamsApi } from '../api';
import * as useTeamsModule from '../hooks/useTeams';
import { client } from '@/shared/api/client';

vi.mock('@/shared/ui/Toast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('@/shared/ui/ConfirmDialog', () => ({
  useConfirm: () => vi.fn().mockResolvedValue(true),
}));

vi.mock('../hooks/useTeams', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../hooks/useTeams')>();
  return {
    ...actual,
    useTeams: vi.fn(actual.useTeams),
  };
});

function buildUseTeamsMock(overrides: Record<string, unknown> = {}) {
  return {
    teams: [],
    invitations: [],
    events: [],
    loading: false,
    error: null,
    removingTeamId: null,
    removingMemberKey: null,
    respondingInviteId: null,
    respondingAction: null,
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

  it('TeamCard reports 0/6 (never 1/6) when members array is empty', () => {
    render(
      <MemoryRouter>
        <TeamCard
          team={{
            id: 't-empty',
            name: 'Empty Roster Team',
            isLeader: true,
            isStandalone: true,
            members: [],
          }}
          removing={false}
          onInvite={vi.fn()}
          onRemove={vi.fn()}
          onLeave={vi.fn()}
          onRemoveMember={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('0/6 (min 2)')).toBeInTheDocument();
  });

  it('TeamInvitationsList disables Accept and Decline buttons while respondingInviteId matches', () => {
    const onAccept = vi.fn();
    const onDecline = vi.fn();

    render(
      <TeamInvitationsList
        invitations={[
          {
            id: 'inv-1',
            team: { id: 't1', name: 'Alpha Squad' },
          },
          {
            id: 'inv-2',
            team: { id: 't2', name: 'Beta Squad' },
          },
        ]}
        respondingInviteId="inv-1"
        respondingAction="accept"
        onAccept={onAccept}
        onDecline={onDecline}
      />,
    );

    const acceptingBtn = screen.getByRole('button', { name: /Accepting…/i });
    expect(acceptingBtn).toBeDisabled();
    const inv1Decline = screen.getAllByRole('button', { name: /Decline/i })[0];
    expect(inv1Decline).toBeDisabled();

    // Second invitation remains interactive
    const inv2Accept = screen.getByRole('button', { name: /^Accept$/i });
    expect(inv2Accept).not.toBeDisabled();
  });

  it('TeamsPage renders ErrorState instead of empty state on load failure', () => {
    (useTeamsModule.useTeams as ReturnType<typeof vi.fn>).mockReturnValue(
      buildUseTeamsMock({
        teams: [],
        error: 'Could not load teams information.',
      }),
    );

    render(
      <MemoryRouter>
        <TeamsPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/Could not load teams information/i);
    expect(screen.queryByText(/No teams formed yet/i)).not.toBeInTheDocument();
  });

  it('TeamsPage highlights and scrolls to ?teamId=... query parameter', () => {
    (useTeamsModule.useTeams as ReturnType<typeof vi.fn>).mockReturnValue(
      buildUseTeamsMock({
        teams: [
          {
            id: 'team-target',
            name: 'Target Squad',
            isLeader: true,
            isStandalone: true,
            members: [{ student: { id: 's1', name: 'Alice', rollNo: '23K61A1201' } }],
          },
        ],
      }),
    );

    render(
      <MemoryRouter initialEntries={['/teams?teamId=team-target']}>
        <TeamsPage />
      </MemoryRouter>,
    );

    const card = document.getElementById('team-team-target');
    expect(card).not.toBeNull();
    expect(card?.className).toContain('ring-brand');
  });
});

describe('useTeams concurrency, validation & timer cleanup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function createRealWrapper() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>{children}</MemoryRouter>
      </QueryClientProvider>
    );
  }

  it('guards concurrent acceptInvitation calls and validates duplicate/capacity invites', async () => {
    const actual = await vi.importActual<typeof import('../hooks/useTeams')>('../hooks/useTeams');
    vi.spyOn(teamsApi, 'getMyTeams').mockResolvedValue([
      {
        id: 't1',
        name: 'Full Squad',
        isLeader: true,
        maxMembers: 2,
        members: [{ student: { id: 's1', name: 'Alice', rollNo: '23K61A1201' } }],
        invitations: [{ id: 'i1', student: { id: 's2', name: 'Bob', rollNo: '23K61A1202' } }],
      },
    ]);
    vi.spyOn(teamsApi, 'getTeamInvitations').mockResolvedValue([
      { id: 'inv-9', team: { id: 't2', name: 'Other Squad' } },
    ]);
    vi.spyOn(client, 'get').mockResolvedValue({ data: [] });

    let resolveAccept!: (v: { success: boolean }) => void;
    const acceptSpy = vi.spyOn(teamsApi, 'acceptInvitation').mockImplementation(
      () => new Promise((r) => { resolveAccept = r; }),
    );
    const inviteSpy = vi.spyOn(teamsApi, 'inviteToTeam').mockResolvedValue({ success: true });

    const { result } = renderHook(() => actual.useTeams(), { wrapper: createRealWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));

    // Concurrent accept clicks only trigger one API call
    act(() => {
      void result.current.handleAcceptInvite('inv-9');
      void result.current.handleAcceptInvite('inv-9');
    });
    expect(result.current.respondingInviteId).toBe('inv-9');
    expect(acceptSpy).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveAccept({ success: true });
    });
    expect(result.current.respondingInviteId).toBeNull();

    // Duplicate member check
    act(() => {
      result.current.openInviteModal('t1');
      result.current.setInviteRollNo('23k61a1201');
    });
    await act(async () => {
      await result.current.handleInvite({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(inviteSpy).not.toHaveBeenCalled();
    expect(result.current.inviteError).toMatch(/already a member/i);

    // Duplicate pending invite check
    act(() => {
      result.current.setInviteRollNo('23K61A1202');
    });
    await act(async () => {
      await result.current.handleInvite({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(inviteSpy).not.toHaveBeenCalled();
    expect(result.current.inviteError).toMatch(/already pending/i);

    // Capacity (members + pending invites >= maxMembers) check
    act(() => {
      result.current.setInviteRollNo('23K61A1299');
    });
    await act(async () => {
      await result.current.handleInvite({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(inviteSpy).not.toHaveBeenCalled();
    expect(result.current.inviteError).toMatch(/capacity reached/i);
  });

  it('clears pending invite modal close timer when reopened within 1.2s', async () => {
    const actual = await vi.importActual<typeof import('../hooks/useTeams')>('../hooks/useTeams');
    vi.spyOn(teamsApi, 'getMyTeams').mockResolvedValue([
      {
        id: 't1',
        name: 'Open Squad',
        isLeader: true,
        maxMembers: 6,
        members: [{ student: { id: 's1', name: 'Alice', rollNo: '23K61A1201' } }],
        invitations: [],
      },
    ]);
    vi.spyOn(teamsApi, 'getTeamInvitations').mockResolvedValue([]);
    vi.spyOn(client, 'get').mockResolvedValue({ data: [] });
    vi.spyOn(teamsApi, 'inviteToTeam').mockResolvedValue({ success: true });

    const { result } = renderHook(() => actual.useTeams(), { wrapper: createRealWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));

    vi.useFakeTimers();

    act(() => {
      result.current.openInviteModal('t1');
      result.current.setInviteRollNo('23K61A1205');
    });

    await act(async () => {
      await result.current.handleInvite({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(result.current.inviteSuccess).toBe(true);

    // Close and reopen within 1.2s
    act(() => {
      result.current.setInviteModalOpen(false);
      result.current.openInviteModal('t1');
      result.current.setInviteRollNo('23K61A1209');
    });

    act(() => {
      vi.advanceTimersByTime(1500);
    });

    // Reopened modal and its roll number must remain intact!
    expect(result.current.inviteModalOpen).toBe(true);
    expect(result.current.inviteRollNo).toBe('23K61A1209');
  });

  it('TeamCard blocks unsafe githubUrl schemes/relative paths and sets rel="noopener noreferrer"', () => {
    render(
      <MemoryRouter>
        <TeamCard
          team={{
            id: 't-sec',
            name: 'Security Team',
            isLeader: true,
            isStandalone: true,
            members: [],
            projects: [
              { id: 'p-js', title: 'JS Link', status: 'APPROVED', githubUrl: 'javascript:alert(1)' },
              { id: 'p-rel', title: 'Rel Link', status: 'APPROVED', githubUrl: '/local/path' },
              { id: 'p-mail', title: 'Mail Link', status: 'APPROVED', githubUrl: 'mailto:a@b.com' },
              { id: 'p-ok', title: 'Valid Repo', status: 'APPROVED', githubUrl: 'https://github.com/org/valid' },
            ],
          }}
          removing={false}
          onInvite={vi.fn()}
          onRemove={vi.fn()}
          onLeave={vi.fn()}
          onRemoveMember={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('link', { name: /open js link repository/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /open rel link repository/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /open mail link repository/i })).not.toBeInTheDocument();
    const validLink = screen.getByRole('link', { name: /open valid repo repository/i });
    expect(validLink).toHaveAttribute('href', 'https://github.com/org/valid');
    expect(validLink).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
