import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Plus,
  AlertCircle,
  Loader2,
  CheckCircle,
  X,
  Calendar,
  Table2,
  LayoutGrid,
  Users,
  Edit3,
  Eye,
  Trash2,
} from 'lucide-react';
import { useEvents } from '../hooks/useEvents';
import { EventWizardModal } from '../components/EventWizardModal';
import { EventDetailModal } from '../components/EventDetailModal';
import { ArchiveEventDialog } from '../components/ArchiveEventDialog';
import { DeleteEventDialog } from '../components/DeleteEventDialog';
import { EventsTable } from '../components/EventsTable';
import { EventStatusBadge } from '../components/EventStatusBadge';
import { formatEventType } from '../components/EventDetailModal';
import { formatDate, formatRegistrationRange } from '@/shared/utils/formatDate';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymGrid';
import { MasonryGrid, MasonryItem } from '@/shared/layout/MasonryGrid';
import {
  BentoCard,
  CountUpNumber,
  KineticHeading,
  MorphActionButton,
  MorphFilterBar,
  ViewModeMorph,
  ViewModeStage,
} from '@/shared/motion';

type EventStatusFilter = 'ALL' | 'OPEN' | 'DRAFT' | 'CLOSED' | 'ARCHIVED';
type EventsViewMode = 'table' | 'grid';

export const AdminEventsPage: React.FC = () => {
  const {
    events,
    loading,
    error,
    editing,
    setEditing,
    viewing,
    setViewing,
    archiving,
    setArchiving,
    deleting,
    setDeleting,
    busyId,
    menuOpenId,
    setMenuOpenId,
    menuRef,
    toast,
    setToast,
    notify,
    fetchEvents,
    handleDuplicate,
    handlePublish,
    handleCloseEvent,
  } = useEvents();

  const [statusFilter, setStatusFilter] = useState<EventStatusFilter>('ALL');
  const [viewMode, setViewMode] = useState<EventsViewMode>('table');

  const publishedCount = events.filter((e) => e.status === 'OPEN').length;
  const draftCount = events.filter((e) => e.status === 'DRAFT').length;
  const closedCount = events.filter((e) => e.status === 'CLOSED').length;
  const archivedCount = events.filter((e) => e.status === 'ARCHIVED').length;
  const totalRegistrations = events.reduce((sum, e) => sum + (e.registrationCount ?? 0), 0);

  const filteredEvents = useMemo(
    () => (statusFilter === 'ALL' ? events : events.filter((e) => e.status === statusFilter)),
    [events, statusFilter],
  );

  return (
    <div className="space-y-8">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] right-4 md:bottom-24 md:right-6 z-toast text-xs font-semibold px-4 py-3 rounded-xl shadow-modal animate-fade-in flex items-center gap-2 max-w-[calc(100vw-2rem)] ${
            toast.type === 'error' ? 'bg-status-rejected/10 text-status-rejected border border-status-rejected/30' : 'bg-surface-inverse text-ink-inverse'
          }`}
          role={toast.type === 'error' ? 'alert' : 'status'}
          aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
        >
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" /> : <CheckCircle className="w-4 h-4 shrink-0 text-success" aria-hidden="true" />}
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} className="p-1 hover:opacity-75 rounded ml-2 text-current cursor-pointer" aria-label="Close notification">
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Wizard */}
      {editing !== undefined && (
        <EventWizardModal
          existing={editing ?? undefined}
          onClose={() => setEditing(undefined)}
          onSaved={fetchEvents}
          notify={notify}
        />
      )}

      {/* Details */}
      {viewing && <EventDetailModal event={viewing} onClose={() => setViewing(null)} />}

      {/* Archive Dialog */}
      {archiving && (
        <ArchiveEventDialog
          event={archiving}
          onClose={() => setArchiving(null)}
          onArchived={fetchEvents}
          notify={notify}
        />
      )}

      {/* Delete Dialog */}
      {deleting && (
        <DeleteEventDialog
          event={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={fetchEvents}
          notify={notify}
        />
      )}

      {/* 1. ASYMMETRICAL TOP SECTION */}
      <AsymGrid>
        <AsymFeatured cols={8}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-3 border-b border-edge">
            <KineticHeading
              kicker="CO-CURRICULAR OPS"
              subtitle={
                <span>
                  <span className="font-mono tabular-nums">{events.length}</span>{' '}
                  {events.length === 1 ? 'event' : 'events'} managed across hackathons, technical symposiums, and workshops.
                </span>
              }
            >
              Events
            </KineticHeading>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="btn btn-primary text-xs sm:text-sm min-h-[44px] px-4 inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" aria-hidden="true" /> Create event
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-1">
            <BentoCard className="p-4">
              <span className="text-xs text-ink-muted block font-medium">Published Events</span>
              <CountUpNumber
                value={publishedCount}
                className="mt-1 block text-2xl font-bold text-status-approved"
              />
            </BentoCard>
            <BentoCard className="p-4">
              <span className="text-xs text-ink-muted block font-medium">Drafts / Planning</span>
              <CountUpNumber
                value={draftCount}
                className="mt-1 block text-2xl font-bold text-ink"
              />
            </BentoCard>
            <BentoCard className="p-4 col-span-2 sm:col-span-1">
              <span className="text-xs text-ink-muted block font-medium">Total Registrations</span>
              <CountUpNumber
                value={totalRegistrations}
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
                  <Calendar size={13} />
                  Campus Schedule
                </span>
                <span className="text-xs font-mono font-semibold text-brand-soft-text tabular-nums">
                  <CountUpNumber value={publishedCount} /> Active
                </span>
              </div>
              <h2 className="text-base font-bold text-ink">Registration Scheduling</h2>
              <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                Automated opening and closing of registration windows with team roster enforcement.
              </p>
              <div className="mt-4 pt-3 border-t border-brand/20 grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-xs">Total Signups</span>
                  <CountUpNumber value={totalRegistrations} className="font-bold text-ink text-sm" />
                </div>
                <div className="p-2.5 bg-surface/70 rounded-lg border border-brand/10">
                  <span className="text-ink-muted block text-xs">Status</span>
                  <span className="font-bold text-status-approved text-sm">Operational</span>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-ink-muted">
              <CheckCircle size={14} className="text-brand shrink-0" />
              <span>Real-time co-curricular coordination</span>
            </div>
          </AsymAccent>
        </AsymSide>
      </AsymGrid>

      {/* Filter + View Mode Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MorphFilterBar
          ariaLabel="Filter events by status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { id: 'ALL', label: 'All', count: events.length },
            { id: 'OPEN', label: 'Open', count: publishedCount },
            { id: 'DRAFT', label: 'Draft', count: draftCount },
            { id: 'CLOSED', label: 'Closed', count: closedCount },
            { id: 'ARCHIVED', label: 'Archived', count: archivedCount },
          ]}
        />
        <ViewModeMorph
          mode={viewMode}
          onModeChange={setViewMode}
          ariaLabel="Events view mode"
          options={[
            { id: 'table', label: 'Table', icon: <Table2 className="w-3.5 h-3.5" /> },
            { id: 'grid', label: 'Cards', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>

      {/* Events Table / Cards Container */}
      {loading ? (
        <div className="flex items-center justify-center p-12 surface rounded-xl border border-edge text-ink-muted text-xs">
          <Loader2 className="w-6 h-6 animate-spin text-brand mr-2" />
          <span>Loading department events...</span>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center p-12 surface rounded-xl border border-edge text-center gap-3">
          <AlertCircle className="w-8 h-8 text-status-rejected" />
          <p className="text-xs text-status-rejected font-medium">{error}</p>
          <button type="button" onClick={fetchEvents} className="btn btn-secondary min-h-[44px] px-4 text-xs cursor-pointer shadow-xs">
            Try again
          </button>
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="p-16 text-center surface rounded-xl border border-edge space-y-2">
          <CalendarDays className="w-10 h-10 text-ink-muted mx-auto" />
          <p className="text-base font-bold text-ink">No events found</p>
          <p className="text-xs text-ink-muted">
            {statusFilter === 'ALL'
              ? 'Create a new competition, workshop, or symposium to get started.'
              : `No ${statusFilter.toLowerCase()} events match this filter.`}
          </p>
        </div>
      ) : (
        <ViewModeStage modeKey={viewMode}>
          {viewMode === 'table' ? (
            <EventsTable
              events={filteredEvents}
              busyId={busyId}
              menuOpenId={menuOpenId}
              menuRef={menuRef}
              onEdit={setEditing}
              onDelete={setDeleting}
              onPreview={setViewing}
              onArchive={setArchiving}
              onDuplicate={handleDuplicate}
              onPublish={handlePublish}
              onCloseEvent={handleCloseEvent}
              setMenuOpenId={setMenuOpenId}
            />
          ) : (
            <MasonryGrid cols={3}>
              {filteredEvents.map((ev) => (
                <MasonryItem key={ev.id}>
                  <BentoCard className="flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                          {formatEventType(ev.type)}
                        </span>
                        <EventStatusBadge status={ev.status} />
                      </div>
                      <div>
                        <h3 className="font-display text-base font-bold text-ink leading-snug">{ev.name}</h3>
                        {ev.description ? (
                          <p className="mt-1 text-xs text-ink-secondary line-clamp-2">{ev.description}</p>
                        ) : null}
                      </div>
                      <div className="space-y-1 rounded-xl bg-surface-sunken p-3 text-xs font-mono tabular-nums text-ink-secondary">
                        <div>Date: <span className="text-ink font-semibold">{formatDate(ev.eventDate)}</span></div>
                        <div>Window: <span className="text-ink">{formatRegistrationRange(ev.registrationStart, ev.registrationEnd)}</span></div>
                        <div>
                          <Link
                            to={`/admin/event-registrations?eventId=${ev.id}`}
                            className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"
                          >
                            <Users className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{ev.registrationCount ?? 0} registrations</span>
                          </Link>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-edge pt-3">
                      <button
                        type="button"
                        onClick={() => setViewing(ev)}
                        className="btn btn-secondary min-h-[44px] px-3 text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Details
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(ev)}
                        className="btn btn-ghost min-h-[44px] px-3 text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      {ev.status === 'DRAFT' && (
                        <MorphActionButton
                          status={busyId === ev.id ? 'loading' : 'idle'}
                          idleLabel="Publish"
                          loadingLabel="Publishing"
                          onClick={() => handlePublish(ev)}
                          className="px-3 text-xs"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleting(ev)}
                        className="btn btn-ghost min-h-[44px] min-w-[44px] px-2 text-xs text-status-rejected hover:bg-status-bg-rejected inline-flex items-center justify-center cursor-pointer ml-auto"
                        aria-label={`Delete ${ev.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </BentoCard>
                </MasonryItem>
              ))}
            </MasonryGrid>
          )}
        </ViewModeStage>
      )}
    </div>
  );
};

export default AdminEventsPage;
