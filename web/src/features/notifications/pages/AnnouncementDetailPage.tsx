import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Bell, CalendarDays, Megaphone } from 'lucide-react';
import { useAnnouncement } from '../hooks/useAnnouncement';
import { SkeletonPage } from '@/shared/ui/Skeleton';

export const AnnouncementDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { announcement, loading, error } = useAnnouncement(id);

  if (loading) {
    return <SkeletonPage label="Loading announcement" cards={1} rows={5} />;
  }

  if (error || !announcement) {
    return (
      <div className="max-w-xl mx-auto mt-8 p-8 text-center space-y-4 bg-surface border border-edge rounded-lg shadow-card">
        <AlertCircle className="w-10 h-10 text-status-rejected mx-auto" />
        <h1 className="text-lg font-black text-ink font-heading">Announcement unavailable</h1>
        <p className="text-sm text-ink-secondary">{error || 'The announcement could not be loaded.'}</p>
        <Link to="/notifications" className="inline-flex items-center gap-2 text-sm font-bold text-brand hover:underline">
          <ArrowLeft className="w-4 h-4" />
          Back to notifications
        </Link>
      </div>
    );
  }

  const publishedAt = announcement.publishedAt || announcement.createdAt;

  return (
    <div className="max-w-3xl mx-auto space-y-5 text-left">
      <Link
        to="/notifications"
        className="inline-flex items-center gap-2 min-h-[44px] text-xs font-bold text-ink-secondary hover:text-brand transition-colors duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)]"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to notifications
      </Link>

      <article className="bg-surface border border-edge rounded-2xl overflow-hidden">
        <div className="bg-surface-inverse px-6 sm:px-8 py-7 text-on-primary space-y-3">
          <h1 className="text-xl sm:text-2xl font-bold font-heading leading-tight">{announcement.title}</h1>
          <div className="flex flex-wrap items-center gap-4 text-xs text-ink-inverse/80 tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-semibold text-brand-soft">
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
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-bold text-ink-secondary mb-5">
            <Bell className="w-4 h-4 text-brand" />
            {announcement.priority ? `${announcement.priority} priority` : 'Portal update'}
          </div>
          <p className="text-sm sm:text-base text-ink-secondary leading-7 whitespace-pre-wrap">
            {announcement.body || announcement.message}
          </p>
        </div>
      </article>
    </div>
  );
};

export default AnnouncementDetailPage;
