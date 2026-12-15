import React, { useMemo, useState } from 'react';
import { Vote, Plus, Loader2, AlertCircle, ShieldCheck, CheckCircle } from 'lucide-react';
import { useVotingManagement } from '../hooks/useVotingManagement';
import { VotingCampaignWizardModal } from '../components/VotingCampaignWizardModal';
import { VotingCampaignCard } from '../components/VotingCampaignCard';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymGrid';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryGrid';
import { BentoCard, CountUpNumber, KineticHeading, MorphFilterBar } from '@/shared/motion';

type CampaignFilter = 'ALL' | 'ACTIVE' | 'DRAFT' | 'CLOSED' | 'FINALIZED';

export const VotingManagementPage: React.FC = () => {
  const {
    campaigns,
    loading,
    error,
    showCreate,
    setShowCreate,
    activating,
    fetchCampaigns,
    handleActivate,
    handleClose,
  } = useVotingManagement();

  const [filter, setFilter] = useState<CampaignFilter>('ALL');

  const activeCount = campaigns.filter((c) => c.status === 'ACTIVE').length;
  const draftCount = campaigns.filter((c) => c.status === 'DRAFT').length;
  const closedCount = campaigns.filter((c) => c.status === 'CLOSED').length;
  const finalizedCount = campaigns.filter((c) => c.status === 'FINALIZED').length;
  const totalVotes = campaigns.reduce((sum, c) => sum + (c.totalVotes ?? 0), 0);

  const filteredCampaigns = useMemo(
    () => (filter === 'ALL' ? campaigns : campaigns.filter((c) => c.status === filter)),
    [campaigns, filter],
  );

  return (
    <div className="space-y-8">
      {showCreate && (
        <VotingCampaignWizardModal
          onClose={() => setShowCreate(false)}
          onCreated={fetchCampaigns}
        />
      )}

      {/* 1. ASYMMETRICAL TOP SECTION */}
      <AsymGrid>
        <AsymFeatured cols={8}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-3 border-b border-edge">
            <KineticHeading
              kicker="ELECTION CONTROL"
              subtitle="Configure student elections, student council voting ballots, and live turnout metrics."
            >
              Voting Management
            </KineticHeading>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="btn btn-primary text-xs sm:text-sm min-h-[44px] px-4 inline-flex items-center gap-2 cursor-pointer shadow-xs self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>New Campaign</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-1">
            <BentoCard className="p-4">
              <span className="text-xs text-ink-muted block font-medium">Active Polls</span>
              <CountUpNumber
                value={activeCount}
                className="mt-1 block text-2xl font-bold text-status-approved"
              />
            </BentoCard>
            <BentoCard className="p-4">
              <span className="text-xs text-ink-muted block font-medium">Finalized / Closed</span>
              <CountUpNumber
                value={closedCount + finalizedCount}
                className="mt-1 block text-2xl font-bold text-ink"
              />
            </BentoCard>
            <BentoCard className="p-4 col-span-2 sm:col-span-1">
              <span className="text-xs text-ink-muted block font-medium">Total Ballots Cast</span>
              <CountUpNumber
                value={totalVotes}
                className="mt-1 block text-2xl font-bold text-brand"
              />
            </BentoCard>
          </div>
        </AsymFeatured>

        <AsymSide cols={4}>
          <AsymAccent className="flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-brand text-on-primary shadow-xs">
                  <ShieldCheck size={13} />
                  Election Integrity
                </span>
                <span className="text-xs font-mono font-semibold text-brand-soft-text">
                  Tamper-proof
                </span>
              </div>
              <h2 className="text-base font-bold text-ink">Democratic Ballots Control</h2>
              <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                Single-vote cryptographic tokens ensure one verified ballot per student roll number with anonymous tallying.
              </p>
              <div className="mt-4 pt-3 border-t border-brand/20 grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-[11px]">Turnout Ratio</span>
                  <span className="font-bold text-ink text-sm">Active</span>
                </div>
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-[11px]">Audit Mode</span>
                  <span className="font-bold text-status-approved text-sm">Immutable</span>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-ink-muted">
              <CheckCircle size={14} className="text-brand shrink-0" />
              <span>Full audit trail recorded</span>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      <MorphFilterBar
        ariaLabel="Filter voting campaigns"
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'ALL', label: 'All', count: campaigns.length },
          { id: 'ACTIVE', label: 'Active', count: activeCount },
          { id: 'DRAFT', label: 'Draft', count: draftCount },
          { id: 'CLOSED', label: 'Closed', count: closedCount },
          { id: 'FINALIZED', label: 'Finalized', count: finalizedCount },
        ]}
      />

      {/* 2. CAMPAIGNS GRID */}
      {loading ? (
        <div className="flex items-center justify-center h-48 bg-surface rounded-xl border border-edge">
          <Loader2 className="w-7 h-7 animate-spin text-brand" />
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-2 justify-center h-48 bg-surface rounded-xl border border-edge p-6 text-center">
          <AlertCircle className="w-8 h-8 text-status-rejected" />
          <p className="text-sm text-ink-muted">{error}</p>
        </div>
      ) : filteredCampaigns.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 bg-surface rounded-xl border border-edge gap-3 p-6 text-center">
          <Vote className="w-10 h-10 text-ink-muted" />
          <p className="text-sm font-semibold text-ink-muted">
            {filter === 'ALL' ? 'No campaigns yet' : `No ${filter.toLowerCase()} campaigns`}
          </p>
        </div>
      ) : (
        <MasonryGrid cols={2}>
          {filteredCampaigns.map((c) => (
            <MasonryItem key={c.id}>
              <VotingCampaignCard
                campaign={c}
                activating={activating}
                onActivate={() => handleActivate(c.id)}
                onClose={() => handleClose(c.id)}
              />
            </MasonryItem>
          ))}
        </MasonryGrid>
      )}
    </div>
  );
};

export default VotingManagementPage;
