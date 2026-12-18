import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, renderHook, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import {
  classifyEventState,
  sortEvents,
  isActiveRegistration,
  type Event,
} from '../types';
import { EventCard } from '../components/EventCard';
import { EventDetailPage } from '../pages/EventDetailPage';
import { PublicEventDetailPage } from '../pages/PublicEventDetailPage';
import { RegistrationsPage } from '../pages/RegistrationsPage';
import { useEventDetail } from '../hooks/useEventDetail';
import { useEvents } from '../hooks/useEvents';
import { useRegistrations } from '../hooks/useRegistrations';
import { eventsApi } from '../api';
import { teamsApi } from '@/features/teams/api';
import { authApi } from '@/features/auth/api';

vi.mock('@/shared/ui/Toast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('@/shared/ui/ConfirmDialog', () => ({
  useConfirm: () => vi.fn().mockResolvedValue(true),
}));

vi.mock('@/shared/lib/celebrate', () => ({
  celebrate: vi.fn(),
}));

vi.mock('@/shared/lib/flyToTarget', () => ({
  flyToTarget: vi.fn(),
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Events classification, gating, state reset & registrations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('classifyEventState distinguishes Open, Deadline Passed, Full, and Closed events', () => {
    const now = Date.parse('2026-06-15T12:00:00Z');

    expect(
      classifyEventState(
        { id: '1', title: 'Open Hack', status: 'OPEN', deadline: '2026-06-20T00:00:00Z' },
        now,
      ),
    ).toMatchObject({ isOpenForRegistration: true, badgeLabel: 'Open' });

    expect(
      classifyEventState(
        { id: '2', title: 'Expired Hack', status: 'OPEN', deadline: '2026-06-10T00:00:00Z' },
        now,
      ),
    ).toMatchObject({ isOpenForRegistration: false, badgeLabel: 'Deadline Passed' });

    expect(
      classifyEventState(
        { id: '3', title: 'Closed Hack', status: 'CLOSED', deadline: '2026-06-20T00:00:00Z' },
        now,
      ),
    ).toMatchObject({ isOpenForRegistration: false, badgeLabel: 'Closed' });

    expect(
      classifyEventState(
        {
          id: '4',
          title: 'Full Hack',
          status: 'OPEN',
          capacity: 50,
          registeredCount: 50,
          deadline: '2026-06-20T00:00:00Z',
        },
        now,
      ),
    ).toMatchObject({ isOpenForRegistration: false, badgeLabel: 'Full' });

    expect(
      classifyEventState(
        {
          id: '5',
          title: 'Year Restricted',
          status: 'OPEN',
          isEligible: false,
          ineligibilityReason: 'Only Year 3 students may apply.',
        },
        now,
      ),
    ).toMatchObject({
      isOpenForRegistration: false,
      badgeLabel: 'Closed',
      reason: 'Only Year 3 students may apply.',
    });
  });

  it('sortEvents places open upcoming events first and closed events descending', () => {
    const now = Date.parse('2026-06-15T12:00:00Z');
    const events: Event[] = [
      { id: 'closed-old', title: 'Old Closed', status: 'CLOSED', date: '2026-05-01T00:00:00Z' },
      { id: 'open-later', title: 'Later Open', status: 'OPEN', date: '2026-07-10T00:00:00Z' },
      { id: 'closed-recent', title: 'Recent Closed', status: 'CLOSED', date: '2026-06-01T00:00:00Z' },
      { id: 'open-soon', title: 'Soon Open', status: 'OPEN', date: '2026-06-20T00:00:00Z' },
    ];

    const sorted = sortEvents(events, now).map((e) => e.id);
    expect(sorted).toEqual(['open-soon', 'open-later', 'closed-recent', 'closed-old']);
  });

  it('EventCard shows Deadline Passed / Full / Closed badges instead of Open', () => {
    render(
      <MemoryRouter>
        <EventCard
          event={{
            id: 'e-expired',
            title: 'Expired Hackathon',
            status: 'OPEN',
            deadline: '2020-01-01T00:00:00Z',
          }}
        />
        <EventCard
          event={{
            id: 'e-full',
            title: 'Full Workshop',
            status: 'OPEN',
            capacity: 10,
            registeredCount: 10,
          }}
        />
        <EventCard
          event={{
            id: 'e-closed',
            title: 'Archived Symposium',
            status: 'ARCHIVED',
          }}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Deadline Passed')).toBeInTheDocument();
    expect(screen.getByText('Full')).toBeInTheDocument();
    expect(screen.getByText('Closed')).toBeInTheDocument();
    expect(screen.queryByText('Open')).not.toBeInTheDocument();
  });

  it('useEvents excludes closed/expired events from the Open tab', async () => {
    vi.spyOn(eventsApi, 'getEvents').mockResolvedValue([
      { id: 'e1', title: 'Open Event', status: 'OPEN', deadline: '2099-01-01T00:00:00Z' },
      { id: 'e2', title: 'Expired Event', status: 'OPEN', deadline: '2020-01-01T00:00:00Z' },
      { id: 'e3', title: 'Closed Event', status: 'CLOSED' },
    ]);
    vi.spyOn(eventsApi, 'getRegistrations').mockResolvedValue([]);

    const { result } = renderHook(() => useEvents(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.setActiveTab('Open');
    });

    expect(result.current.filteredEvents.map((e) => e.id)).toEqual(['e1']);
  });

  it('EventDetailPage disables registration CTA and displays closure banner for expired events', async () => {
    vi.spyOn(eventsApi, 'getEvent').mockResolvedValue({
      id: 'exp-1',
      title: 'Past Coding Contest',
      status: 'OPEN',
      deadline: '2020-01-01T00:00:00Z',
      teamEnabled: false,
    });
    vi.spyOn(eventsApi, 'getRegistrations').mockResolvedValue([]);
    vi.spyOn(teamsApi, 'getMyTeams').mockResolvedValue([]);

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/events/exp-1']}>
          <Routes>
            <Route path="/events/:id" element={<EventDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Past Coding Contest/i })).toBeInTheDocument();
    });

    const cta = screen.getByRole('button', { name: /Deadline Passed/i });
    expect(cta).toBeDisabled();
    expect(
      screen.getAllByText(/registration deadline for this event has passed/i).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('PublicEventDetailPage preserves returnTo=/events/:id on sign-in and blocks closed events', async () => {
    const authSpy = vi.spyOn(authApi, 'getOAuthAuthorizeUrl');
    const getPublicSpy = vi.spyOn(eventsApi, 'getPublicEvent').mockResolvedValue({
      id: 'hack-open',
      title: 'Spring Hackathon',
      status: 'OPEN',
      deadline: '2099-05-01T00:00:00Z',
      teamEnabled: true,
      maxTeamSize: 4,
      minTeamSize: 2,
    });

    const originalLocation = window.location;
    const hrefSetter = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        ...originalLocation,
        origin: 'http://localhost:5173',
        get href() {
          return 'http://localhost:5173/events/hack-open';
        },
        set href(val: string) {
          hrefSetter(val);
        },
      },
    });

    try {
      render(
        <MemoryRouter initialEntries={['/events/hack-open']}>
          <Routes>
            <Route path="/events/:id" element={<PublicEventDetailPage />} />
          </Routes>
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Sign in to register/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Sign in to register/i }));
      expect(authSpy).toHaveBeenCalledWith('/events/hack-open');
      expect(hrefSetter).toHaveBeenCalledWith(
        expect.stringContaining(encodeURIComponent('http://localhost:5173/events/hack-open')),
      );

      // Now test closed public event disables sign-in-to-register button
      getPublicSpy.mockResolvedValueOnce({
        id: 'hack-closed',
        title: 'Closed Hackathon',
        status: 'CLOSED',
      });
      render(
        <MemoryRouter initialEntries={['/events/hack-closed']}>
          <Routes>
            <Route path="/events/:id" element={<PublicEventDetailPage />} />
          </Routes>
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /^Closed$/i })).toBeDisabled();
      });
    } finally {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it('useEventDetail resets modal/form state across :id transitions and prevents orphan team retries', async () => {
    vi.spyOn(eventsApi, 'getEvent').mockImplementation(async (id: string) => ({
      id,
      title: `Event ${id}`,
      status: 'OPEN',
      teamEnabled: true,
      teamMin: 2,
      teamMax: 6,
    }));
    vi.spyOn(eventsApi, 'getRegistrations').mockResolvedValue([
      { id: 'reg-a', eventId: 'a', status: 'CONFIRMED', teamId: null },
    ]);
    vi.spyOn(teamsApi, 'getMyTeams').mockResolvedValue([
      {
        id: 'lead-ok',
        name: 'Lead Squad',
        isLeader: true,
        status: 'ACTIVE',
        members: [{ id: 'm1' }, { id: 'm2' }],
      },
      {
        id: 'member-only',
        name: 'Non-Lead Squad',
        isLeader: false,
        status: 'ACTIVE',
        members: [{ id: 'm1' }, { id: 'm2' }],
      },
      {
        id: 'too-small',
        name: 'Solo Squad',
        isLeader: true,
        status: 'FORMING',
        members: [{ id: 'm1' }],
      },
    ]);

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>{children}</MemoryRouter>
      </QueryClientProvider>
    );

    const { result, rerender } = renderHook(({ eventId }) => useEventDetail(eventId), {
      wrapper,
      initialProps: { eventId: 'a' },
    });

    await waitFor(() => expect(result.current.event?.id).toBe('a'));

    // Eligible teams must enforce leader gate (isLeader !== false) and minSize=2..maxSize=6
    expect(result.current.eligibleTeams.map((t) => t.id)).toEqual(['lead-ok']);
    expect(result.current.undersizedTeamCount).toBe(1);

    // Simulate opening modal and setting form state for event A
    act(() => {
      result.current.setModalOpen(true);
      result.current.setAnswers({ q1: 'answer-a' });
      result.current.setRegTeamMode('new');
      result.current.setRegNewTeamName('Temp Team A');
    });
    expect(result.current.modalOpen).toBe(true);
    expect(result.current.answers).toEqual({ q1: 'answer-a' });

    // Transition to event B: state from A must be wiped
    rerender({ eventId: 'b' });
    await waitFor(() => expect(result.current.event?.id).toBe('b'));
    expect(result.current.modalOpen).toBe(false);
    expect(result.current.answers).toEqual({});
    expect(result.current.regTeamMode).toBe('solo');
    expect(result.current.regNewTeamName).toBe('');

    // Transition back to 'a' and test two-step orphan recovery
    rerender({ eventId: 'a' });
    await waitFor(() => expect(result.current.event?.id).toBe('a'));

    const createTeamSpy = vi.spyOn(teamsApi, 'createTeam').mockResolvedValue({
      id: 'created-99',
      name: 'Fresh Squad',
      isLeader: true,
      members: [{ id: 'm1' }],
    });
    const attachSpy = vi
      .spyOn(eventsApi, 'attachTeamToRegistration')
      .mockRejectedValueOnce({ response: { data: { message: 'Temporary link failure' } } })
      .mockResolvedValueOnce({ id: 'reg-a', eventId: 'a', status: 'CONFIRMED', teamId: 'created-99' });

    act(() => {
      result.current.openTeamModal();
      result.current.setTeamActionMode('new');
      result.current.setTeamName('Fresh Squad');
    });

    await act(async () => {
      await result.current.handleCreateTeam({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });

    // Switches to existing mode with created-99 selected so retry does NOT create a duplicate team
    expect(createTeamSpy).toHaveBeenCalledTimes(1);
    expect(result.current.teamActionMode).toBe('existing');
    expect(result.current.attachTeamId).toBe('created-99');
    expect(result.current.teamError).toMatch(/Fresh Squad.*linking failed/i);

    await act(async () => {
      await result.current.handleCreateTeam({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(createTeamSpy).toHaveBeenCalledTimes(1);
    expect(attachSpy).toHaveBeenCalledTimes(2);
    expect(attachSpy).toHaveBeenLastCalledWith('reg-a', 'created-99');
  });

  it('useRegistrations shares isActiveRegistration predicate consistently', async () => {
    vi.spyOn(eventsApi, 'getRegistrations').mockResolvedValue([
      { id: 'r1', eventId: 'self-introduction-2026', status: 'CONFIRMED' },
      { id: 'r2', eventId: 'ev-2', status: 'PENDING' },
      { id: 'r3', eventId: 'ev-3', status: 'CANCELLED' },
      { id: 'r4', eventId: 'ev-4', status: 'REJECTED' },
    ]);

    expect(isActiveRegistration('CONFIRMED')).toBe(true);
    expect(isActiveRegistration('CANCELLED')).toBe(false);

    const { result } = renderHook(() => useRegistrations(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.regs.map((r) => r.id)).toEqual(['r1', 'r2']);
  });

  it('RegistrationsPage never renders ErrorState and EmptyState simultaneously', async () => {
    vi.spyOn(eventsApi, 'getRegistrations').mockRejectedValue(new Error('Network down'));

    render(<RegistrationsPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/could not load registrations/i);
    });
    expect(screen.queryByText(/No active registrations/i)).not.toBeInTheDocument();
  });
});
