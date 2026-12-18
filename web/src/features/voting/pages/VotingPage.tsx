import React, { useCallback } from 'react';
import { Vote, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EmptyState } from '@/shared/ui/EmptyState';
import { ErrorState } from '@/shared/ui/ErrorState';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryLayout';
import { CountUpNumber, KineticHeading } from '@/shared/motion';
import { useVoting } from '../hooks/useVoting';
import { VotingCard, VoteModal } from '../components';

export const VotingPage: React.FC = () => {
  const { campaignId } = useParams<{ campaignId?: string }>();
  const navigate = useNavigate();
  const handleCloseDeepLink = useCallback(() => {
    navigate('/voting', { replace: true });
  }, [navigate]);

  const {
    campaigns,
    loading,
    error,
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
  } = useVoting(campaignId, handleCloseDeepLink);

  if (loading) {
    return <SkeletonPage label="Loading elections and ballots" cards={2} rows={2} />;
  }

  return (
    <div className="space-y-8 text-left max-w-6xl mx-auto pb-12" role="main">
      {/* 1. ASYMMETRICAL CAMPAIGN BANNER */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <header className="space-y-2">
            <KineticHeading
              as="h1"
              indexLabel="06"
              kicker="Elections & Ballots"
              className="text-2xl sm:text-4xl font-bold text-ink"
            >
              Department Elections & Voting
            </KineticHeading>
            <p className="text-body-md text-ink-secondary max-w-xl">
              Cast your vote for department class representatives, association executive boards, and student committee leaders.
            </p>
          </header>
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex flex-col justify-between h-full shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-headline-sm font-bold text-ink flex items-center gap-2">
                  <ShieldCheck size={16} className="text-brand shrink-0" aria-hidden="true" />
                  <span>Voting Spotlight</span>
                </h2>
                <span className="badge badge-brand text-[11px] tabular-nums">
                  <CountUpNumber value={campaigns.length} duration={0.45} suffix=" Active" />
                </span>
              </div>
              <p className="text-body-xs text-ink-secondary leading-relaxed">
                Voting is verified and confidential. Each student is eligible for one vote per active election ballot.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-brand/20 text-label-xs text-ink-muted">
              <span>Secure Session Verification</span>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {error && campaigns.length > 0 && (
        <ErrorState bare message={error} onRetry={loadCampaigns} />
      )}

      {/* 2. STAGGERED MASONRY VOTING CAMPAIGNS GRID */}
      {error && campaigns.length === 0 ? (
        <ErrorState
          title="Unable to load elections"
          message={error}
          onRetry={loadCampaigns}
        />
      ) : campaignNotFound ? (
        <EmptyState
          icon={Vote}
          title="Campaign not found or no longer active"
          description="This election may have closed or the link is no longer valid."
          action={
            <Link to="/voting" className="btn btn-primary min-h-[44px] inline-flex items-center">
              View all campaigns
            </Link>
          }
        />
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={Vote}
          title="No active voting campaigns"
          description="There are currently no active ballots or candidate elections. Check back when department elections open."
        />
      ) : (
        <MasonryGrid cols={2} role="list" aria-label="Active voting campaigns">
          {campaigns.map((c, index) => (
            <MasonryItem key={c.id}>
              <VotingCard campaign={c} index={index} onOpenVote={handleOpenVote} />
            </MasonryItem>
          ))}
        </MasonryGrid>
      )}

      <VoteModal
        campaign={activeCampaign}
        selectedCandidateId={selectedCandidateId}
        submittingVote={submittingVote}
        voteSuccess={voteSuccess}
        voteError={voteError}
        onSelectCandidate={setSelectedCandidateId}
        onClose={handleCloseVote}
        onCastVote={handleCastVote}
      />
    </div>
  );
};

export default VotingPage;
