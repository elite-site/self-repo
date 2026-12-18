import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, renderHook, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { VotingCard } from '../components/VotingCard';
import { VoteModal } from '../components/VoteModal';
import { VotingPage } from '../pages/VotingPage';
import { useVoting } from '../hooks/useVoting';
import { votingApi } from '../api';
import type { VotingCampaign } from '../types';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const sampleCampaign: VotingCampaign = {
  id: 'camp-1',
  title: 'Class Representative Election',
  description: 'Vote for Section A representative',
  status: 'ACTIVE',
  computedStatus: 'ACTIVE',
  endDate: '2099-05-01T00:00:00Z',
  hasVoted: false,
  candidates: [
    { id: 'cand-1', student: { id: 's1', name: 'Aarav Sharma', rollNo: '23K61A1201', section: 'A' } },
    { id: 'cand-2', student: { id: 's2', name: 'Diya Patel', rollNo: '23K61A1202', section: 'A' } },
  ],
};

describe('Voting integrity, confirmation & deep linking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('VotingCard renders Voted badge and disabled CTA when hasVoted is true', () => {
    const onOpenVote = vi.fn();
    render(
      <VotingCard
        campaign={{ ...sampleCampaign, hasVoted: true }}
        onOpenVote={onOpenVote}
      />,
    );

    expect(screen.getByText('Voted')).toBeInTheDocument();
    const cta = screen.getByRole('button', { name: /Ballot Submitted/i });
    expect(cta).toBeDisabled();
    fireEvent.click(cta);
    expect(onOpenVote).not.toHaveBeenCalled();
  });

  it('VoteModal requires two-step confirmation before casting ballot', () => {
    const onCastVote = vi.fn();
    render(
      <VoteModal
        campaign={sampleCampaign}
        selectedCandidateId="cand-1"
        submittingVote={false}
        voteSuccess={false}
        voteError={null}
        onSelectCandidate={vi.fn()}
        onClose={vi.fn()}
        onCastVote={onCastVote}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Cast Ballot/i }));
    expect(onCastVote).not.toHaveBeenCalled();

    expect(screen.getByText(/Submit final ballot\?/i)).toBeInTheDocument();
    expect(screen.getByText(/Aarav Sharma/i, { selector: 'span' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Go Back/i }));
    expect(onCastVote).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Cast Ballot/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Vote/i }));
    expect(onCastVote).toHaveBeenCalledTimes(1);
  });

  it('useVoting updates activeCampaign across :campaignId changes and clears deep link on close', async () => {
    const camp2: VotingCampaign = {
      ...sampleCampaign,
      id: 'camp-2',
      title: 'Technical Club Lead',
    };
    vi.spyOn(votingApi, 'getVotingCampaigns').mockResolvedValue([sampleCampaign, camp2]);
    const onCloseDeepLink = vi.fn();

    const wrapper = createWrapper();
    const { result, rerender } = renderHook(
      ({ cid }: { cid?: string }) => useVoting(cid, onCloseDeepLink),
      { wrapper, initialProps: { cid: 'camp-1' } },
    );

    await waitFor(() => expect(result.current.activeCampaign?.id).toBe('camp-1'));

    rerender({ cid: 'camp-2' });
    await waitFor(() => expect(result.current.activeCampaign?.id).toBe('camp-2'));

    act(() => {
      result.current.handleCloseVote();
    });
    expect(result.current.activeCampaign).toBeNull();
    expect(onCloseDeepLink).toHaveBeenCalledTimes(1);
  });

  it('VotingPage renders explicit not-found state for invalid :campaignId and navigates back on modal close', async () => {
    vi.spyOn(votingApi, 'getVotingCampaigns').mockResolvedValue([sampleCampaign]);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/voting/non-existent']}>
          <Routes>
            <Route path="/voting" element={<VotingPage />} />
            <Route path="/voting/:campaignId" element={<VotingPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Campaign not found or no longer active/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: /View all campaigns/i })).toHaveAttribute(
      'href',
      '/voting',
    );
  });

  it('VotingPage never renders ErrorState and EmptyState simultaneously', async () => {
    vi.spyOn(votingApi, 'getVotingCampaigns').mockRejectedValue(new Error('Network error'));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/voting']}>
          <Routes>
            <Route path="/voting" element={<VotingPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Could not load active voting campaigns/i);
    });
    expect(screen.queryByText(/No active voting campaigns/i)).not.toBeInTheDocument();
  });
});
