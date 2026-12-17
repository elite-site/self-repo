import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TeamsView } from '../TeamsView';

describe('Admin TeamsView', () => {
  it('renders standalone team badge and linked projects when event is null', () => {
    render(
      <TeamsView
        teams={[
          {
            id: 'team-1',
            name: 'Project Pioneers',
            description: 'Building portal tools',
            eventId: null,
            event: null,
            leaderId: 's1',
            status: 'ACTIVE',
            minMembers: 2,
            maxMembers: 6,
            createdAt: '2026-12-17T00:00:00.000Z',
            leader: { id: 's1', name: 'Alice', rollNo: '23K61A1201' },
            members: [
              {
                id: 'm1',
                studentId: 's1',
                student: { id: 's1', name: 'Alice', rollNo: '23K61A1201', year: 3, section: 'A' },
              },
            ],
            projects: [
              { id: 'p1', title: 'Portal AI', status: 'APPROVED', githubUrl: 'https://github.com/org/portal-ai' },
            ],
          },
        ]}
        teamsLoading={false}
        onUpdateTeamStatus={vi.fn()}
        onSetMemberToRemove={vi.fn()}
        onDeleteTeam={vi.fn()}
      />,
    );

    expect(screen.getByText('Project Pioneers')).toBeInTheDocument();
    expect(screen.getByText('Standalone Project Team')).toBeInTheDocument();
    expect(screen.getByText('Members (1 / 6 · min 2)')).toBeInTheDocument();
    expect(screen.getByText('Linked Projects (1)')).toBeInTheDocument();
    expect(screen.getByText('Portal AI')).toBeInTheDocument();
  });
});
