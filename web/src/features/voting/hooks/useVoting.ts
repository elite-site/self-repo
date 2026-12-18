import { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { votingApi } from '../api';
import { VotingCampaign } from '../types';

export const votingKeys = {
  all: ['voting'] as const,
  campaigns: () => [...votingKeys.all, 'campaigns'] as const,
};

export function useVoting(
  initialCampaignId?: string,
  onCloseDeepLink?: () => void,
) {
  const queryClient = useQueryClient();

  const [activeCampaign, setActiveCampaign] = useState<VotingCampaign | null>(null);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [submittingVote, setSubmittingVote] = useState(false);
  const [voteSuccess, setVoteSuccess] = useState(false);
  const [voteError, setVoteError] = useState<string | null>(null);

  const lastHandledCampaignIdRef = useRef<string | undefined>(undefined);
  const castCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearCastCloseTimer = useCallback(() => {
    if (castCloseTimerRef.current !== null) {
      clearTimeout(castCloseTimerRef.current);
      castCloseTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearCastCloseTimer(), [clearCastCloseTimer]);

  const { data, isPending, isError, refetch } = useQuery<VotingCampaign[]>({
    queryKey: votingKeys.campaigns(),
    queryFn: async () => {
      const res = await votingApi.getVotingCampaigns();
      return Array.isArray(res) ? res : [];
    },
    staleTime: 60_000,
  });

  const campaigns = data ?? [];
  const loading = isPending && !data;

  const loadCampaigns = useCallback(async () => {
    await refetch();
  }, [refetch]);

  useEffect(() => {
    if (!initialCampaignId) {
      if (lastHandledCampaignIdRef.current !== undefined) {
        lastHandledCampaignIdRef.current = undefined;
        clearCastCloseTimer();
        setActiveCampaign(null);
        setSelectedCandidateId(null);
        setVoteSuccess(false);
        setVoteError(null);
      }
      return;
    }
    if (loading || isError) return;
    if (lastHandledCampaignIdRef.current === initialCampaignId) return;

    clearCastCloseTimer();
    lastHandledCampaignIdRef.current = initialCampaignId;
    const match = campaigns.find((c) => c.id === initialCampaignId) ?? null;
    setActiveCampaign(match);
    setSelectedCandidateId(match?.votedCandidateId ?? null);
    setVoteSuccess(false);
    setVoteError(null);
  }, [initialCampaignId, campaigns, loading, isError, clearCastCloseTimer]);

  const campaignNotFound = Boolean(
    initialCampaignId &&
      !loading &&
      !isError &&
      !campaigns.some((c) => c.id === initialCampaignId),
  );

  const handleOpenVote = (campaign: VotingCampaign) => {
    clearCastCloseTimer();
    lastHandledCampaignIdRef.current = campaign.id;
    setActiveCampaign(campaign);
    setSelectedCandidateId(campaign.votedCandidateId ?? null);
    setVoteSuccess(false);
    setVoteError(null);
  };

  const handleCloseVote = () => {
    if (submittingVote) return;
    clearCastCloseTimer();
    setActiveCampaign(null);
    setSelectedCandidateId(null);
    setVoteSuccess(false);
    setVoteError(null);
    if (initialCampaignId) {
      onCloseDeepLink?.();
    }
  };

  const handleCastVote = async () => {
    if (!activeCampaign || !selectedCandidateId || activeCampaign.hasVoted) return;
    clearCastCloseTimer();
    setSubmittingVote(true);
    setVoteError(null);

    const campaignId = activeCampaign.id;
    const candidateId = selectedCandidateId;

    try {
      await votingApi.castVote(campaignId, candidateId);
      setVoteSuccess(true);
      queryClient.setQueryData<VotingCampaign[]>(votingKeys.campaigns(), (prev) =>
        prev
          ? prev.map((c) =>
              c.id === campaignId
                ? { ...c, hasVoted: true, votedCandidateId: candidateId }
                : c,
            )
          : prev,
      );
      castCloseTimerRef.current = setTimeout(() => {
        castCloseTimerRef.current = null;
        setActiveCampaign(null);
        if (initialCampaignId) {
          onCloseDeepLink?.();
        }
        void queryClient.invalidateQueries({ queryKey: votingKeys.campaigns() });
        void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      }, 1500);
    } catch (err: unknown) {
      const apiMessage =
        typeof err === 'object' && err !== null
          ? (err as { response?: { data?: { message?: unknown } } }).response?.data?.message
          : undefined;
      setVoteError(
        typeof apiMessage === 'string' && apiMessage.trim()
          ? apiMessage
          : 'Failed to submit vote. You may have already voted.',
      );
    } finally {
      setSubmittingVote(false);
    }
  };

  return {
    campaigns,
    loading,
    error: isError && !data ? 'Could not load active voting campaigns.' : null,
    campaignNotFound,
    activeCampaign,
    selectedCandidateId,
    setSelectedCandidateId,
    submittingVote,
    voteSuccess,
    voteError,
    loadCampaigns,
    handleOpenVote,
    handleCloseVote,
    handleCastVote,
  };
}
