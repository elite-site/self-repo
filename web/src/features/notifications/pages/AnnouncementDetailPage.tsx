import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Bell, CalendarDays, Megaphone } from 'lucide-react';
import { useAnnouncement } from '../hooks/useAnnouncement';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { BentoCard, KineticHeading } from '@/shared/motion';

export const AnnouncementDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { announcement, loading, error } = useAnnouncement(id);

  if (loading) {
    return <SkeletonPage label="Loading announcement" cards={1} rows={5} />;
  }

  if (error || !announcement) {
    return (
      <div className="max-w-xl mx-auto mt-8 p-8 text-center space-y-4 bg-surface border border-edge rounded-2xl shadow-card">
        <AlertCircle className="w-10 h-10 text-status-rejected mx-auto" aria-hidden="true" />
        <h1 className="text-lg font-black text-ink font-display">Announcement unavailable</h1>
        <p className="text-sm text-ink-secondary font-body">{error || 'The announcement could not be loaded.'}</p>
        <Link
          to="/notifications"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-brand hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to notifications
        </Link>
      </div>
    );
  }

  const publishedAt = announcement.publishedAt || announcement.createdAt;

  return (
    <div className="max-w-3xl mx-auto space-y-5 text-left pb-12">
      <Link
        to="/notifications"
        className="inline-flex items-center gap-2 min-h-[44px] text-xs font-bold text-ink-secondary hover:text-brand transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to notifications
      </Link>

      <article>
        <BentoCard className="p-0 overflow-hidden">
          <div className="bg-surface-inverse px-6 sm:px-8 py-8 text-ink-inverse space-y-4">
            <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-ink-inverse/80 tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink-inverse">
                <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
                Department announcement
              </span>
              {publishedAt && (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{new Date(publishedAt).toLocaleString()}</span>
                </span>
              )}
            </div>

            <KineticHeading
              as="h1"
              className="font-display text-2xl sm:text-4xl font-extrabold tracking-[-0.03em] text-ink-inverse leading-tight"
            >
              {announcement.title}
            </KineticHeading>
          </div>

          <div className="p-6 sm:p-10 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-edge bg-surface-sunken px-3 py-1 font-mono text-xs font-bold text-ink-secondary">
              <Bell className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              <span>{announcement.priority ? `${announcement.priority} priority` : 'Portal update'}</span>
            </div>

            <div className="max-w-[65ch] font-body text-base sm:text-[17px] text-ink-secondary leading-[1.75] whitespace-pre-wrap">
              {announcement.body || announcement.message}
            </div>
          </div>
        </BentoCard>
      </article>
    </div>
  );
};

export default AnnouncementDetailPage;
