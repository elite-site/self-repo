import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutGroup } from 'framer-motion';
import { CalendarX2, CalendarCheck2, ArrowRight } from 'lucide-react';
import { EmptyState } from '@/shared/ui/EmptyState';
import { ErrorState } from '@/shared/ui/ErrorState';
import { SkeletonListPage } from '@/shared/ui/Skeleton';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryLayout';
import {
  CountUpNumber,
  KineticHeading,
  ViewModeMorph,
  type ViewMode,
} from '@/shared/motion';
import { useRegistrations } from '../hooks/useRegistrations';
import { RegistrationCard } from '../components';

export const RegistrationsPage: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const { regs, loading, cancellingId, error, loadRegistrations, handleCancel } = useRegistrations();

  if (loading) {
    return <SkeletonListPage label="Loading registrations" rows={4} />;
  }

  return (
    <div className="space-y-8 text-left max-w-6xl mx-auto pb-12" role="main">
      {/* 1. ASYMMETRICAL REGISTRATIONS SUMMARY */}
      <AsymGrid>
        <AsymFeatured cols="8">
          <header className="space-y-2">
            <KineticHeading
              as="h1"
              indexLabel="04"
              kicker="Event Ledger"
              className="text-2xl sm:text-4xl font-bold text-ink"
            >
              My Event Registrations
            </KineticHeading>
            <p className="text-body-sm text-ink-muted max-w-xl">
              Track confirmed registrations, upcoming competition dates, and team participation status.
            </p>
          </header>

          {regs.length > 0 && (
            <div className="pt-2">
              <ViewModeMorph
                value={viewMode}
                onChange={setViewMode}
                modes={['grid', 'list']}
                ariaLabel="Registrations view layout"
              />
            </div>
          )}
        </AsymFeatured>

        <AsymSide cols="4">
          <AsymAccent className="flex flex-col justify-between h-full shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-2">
              <h2 className="font-heading text-headline-sm font-bold text-ink flex items-center gap-2">
                <CalendarCheck2 size={16} className="text-brand shrink-0" aria-hidden="true" />
                <span>Participation Total</span>
              </h2>
              <p className="text-body-xs text-ink-secondary leading-relaxed">
                Confirmed event registrations are verified by faculty coordinators for certificates and attendance.
              </p>
              <div className="pt-1 text-label-xs font-mono text-ink-secondary tabular-nums">
                Registered: <CountUpNumber value={regs.length} duration={0.45} className="font-bold text-ink" /> events
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-brand/20 flex items-center justify-between">
              <Link
                to="/events"
                className="btn btn-primary text-xs px-4 py-2 min-h-[44px] rounded-full inline-flex items-center gap-1.5"
              >
                <span>Browse All Events</span>
                <ArrowRight size={12} aria-hidden="true" />
              </Link>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {error && regs.length > 0 && (
        <ErrorState
          bare
          message={error}
          onRetry={() => loadRegistrations(true)}
        />
      )}

      {/* 2. MORPHING REGISTRATIONS GRID / LIST */}
      {error && regs.length === 0 ? (
        <ErrorState
          title="Unable to load registrations"
          message={error}
          onRetry={() => loadRegistrations(true)}
        />
      ) : regs.length === 0 ? (
        <EmptyState
          icon={CalendarX2}
          title="No active registrations"
          description="You haven't registered for any department events, hackathons, or workshops yet."
          action={
            <Link to="/events" className="btn btn-primary inline-flex items-center gap-1.5 min-h-[44px] px-5">
              Explore Events
            </Link>
          }
        />
      ) : (
        <LayoutGroup>
          {viewMode === 'list' ? (
            <div className="space-y-4" role="list" aria-label="Registrations list">
              {regs.map((r) => (
                <RegistrationCard
                  key={r.id}
                  registration={r}
                  cancelling={cancellingId === r.id}
                  onCancel={handleCancel}
                  layoutMode="list"
                />
              ))}
            </div>
          ) : (
            <MasonryGrid cols={3} role="list" aria-label="Registrations grid">
              {regs.map((r) => (
                <MasonryItem key={r.id}>
                  <RegistrationCard
                    registration={r}
                    cancelling={cancellingId === r.id}
                    onCancel={handleCancel}
                    layoutMode="grid"
                  />
                </MasonryItem>
              ))}
            </MasonryGrid>
          )}
        </LayoutGroup>
      )}
    </div>
  );
};

export default RegistrationsPage;
