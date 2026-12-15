import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutGroup } from 'framer-motion';
import { CalendarX2, AlertCircle, CalendarCheck2, ArrowRight } from 'lucide-react';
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

      {error && (
        <div
          className="p-4 bg-status-bg-rejected border border-edge-strong rounded-2xl text-status-rejected text-body-sm flex items-center justify-between gap-3"
          role="alert"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadRegistrations(true)}
            className="font-bold underline cursor-pointer min-h-[44px] px-2"
          >
            Retry
          </button>
        </div>
      )}

      {/* 2. MORPHING REGISTRATIONS GRID / LIST */}
      {regs.length === 0 ? (
        <div className="surface text-center py-20 px-4 rounded-2xl border border-edge" role="status">
          <CalendarX2 className="w-12 h-12 text-ink-muted mx-auto mb-3" aria-hidden="true" />
          <h3 className="text-body-md font-bold text-ink font-heading">No active registrations</h3>
          <p className="text-body-sm text-ink-muted mt-1 max-w-sm mx-auto mb-4">
            You haven't registered for any department events, hackathons, or workshops yet.
          </p>
          <Link to="/events" className="btn btn-primary inline-flex items-center gap-1.5 min-h-[44px] px-5">
            Explore Events
          </Link>
        </div>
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
