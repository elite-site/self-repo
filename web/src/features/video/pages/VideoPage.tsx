import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  UploadCloud,
  Trash2,
  Loader2,
  Globe,
  EyeOff,
  AlertCircle,
  Video as VideoIcon,
  CheckCircle2,
} from 'lucide-react';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { ProgressSteps } from '@/shared/ui/ProgressSteps';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import {
  BentoCard,
  CountUpNumber,
  KineticHeading,
  MorphActionButton,
} from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionReduced } from '@/shared/lib/motion';
import { useVideoUpload } from '../hooks/useVideoUpload';
import { VideoPlayerCard, VideoUploadCard, VideoReviewFeedback } from '../components';

const lifecycleSteps = [
  { id: 'upload', label: '1. Upload' },
  { id: 'review', label: '2. Review' },
  { id: 'approved', label: '3. Approved' },
  { id: 'publish', label: '4. Public' },
];

const RECORDING_CHECKLIST = [
  { label: 'Duration', detail: '60 to 90 seconds.' },
  { label: 'Quality', detail: '720p landscape orientation.' },
  { label: 'Framing', detail: 'Eye level, shoulders-up framing.' },
  { label: 'Audio', detail: 'Clear voice in quiet surroundings.' },
  { label: 'Attire', detail: 'Professional or neat college dress.' },
];

export const VideoPage: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const {
    submission,
    video,
    maxVideoSizeMb,
    loading,
    uploading,
    uploadProgress,
    uploadStats,
    videoMeta,
    error,
    publishing,
    deleting,
    previewError,
    playbackUrl,
    fileInputRef,
    videoRef,
    loadSubmission,
    handlePlaybackError,
    handleRetryPlayback,
    handleTogglePublish,
    handleDelete,
    handleCancelUpload,
    handleFileSelect,
    handleFileDrop,
  } = useVideoUpload();

  if (loading) {
    return <SkeletonPage label="Loading video submission" cards={2} rows={2} />;
  }

  const videoStatus = video?.status?.toUpperCase() || submission?.status?.toUpperCase();
  const formatStatusLabel = (status?: string | null) => {
    switch (status?.toUpperCase()) {
      case 'APPROVED':
        return 'Approved';
      case 'PENDING':
      case 'PENDING_REVIEW':
      case 'SUBMITTED':
        return 'Under Review';
      case 'CHANGES_REQUESTED':
        return 'Changes Requested';
      case 'REJECTED':
        return 'Rejected';
      case 'DRAFT':
        return 'Draft';
      default:
        return 'Not Uploaded';
    }
  };
  const lifecycleCurrent = video?.isPublic ? 4 : videoStatus === 'APPROVED' ? 3 : submission?.videoUploaded ? 2 : 1;
  const statusBadgeClass =
    video?.status === 'APPROVED'
      ? 'badge-approved'
      : video?.status === 'REJECTED'
        ? 'badge-rejected'
        : 'badge-pending';
  const statusLabel = formatStatusLabel(videoStatus);

  return (
    <div className="space-y-8 text-left max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="space-y-4">
        <KineticHeading
          as="h1"
          indexLabel="12"
          kicker="Media Studio"
          className="text-2xl sm:text-4xl font-bold text-ink"
        >
          Self-Introduction Video
        </KineticHeading>
        <p className="text-body-sm text-ink-secondary max-w-2xl">
          Record a 60–90 second video introducing your engineering passion, projects, and career ambitions.
        </p>
      </div>

      {error && (
        <div
          className="p-4 bg-status-bg-rejected border border-status-rejected/40 rounded-2xl text-status-rejected text-xs flex items-center justify-between gap-3"
          role="alert"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadSubmission(true)}
            className="font-bold underline cursor-pointer min-h-[44px] px-2"
          >
            Retry
          </button>
        </div>
      )}

      {/* 7/5 Media Stage + Checklist Rail */}
      <AsymGrid>
        <AsymFeatured cols="7">
          <BentoCard className="space-y-5">
            <div className="pt-1">
              <ProgressSteps steps={lifecycleSteps} current={lifecycleCurrent} tone="brand" label="Video status" />
            </div>

            {submission?.videoUploaded && (
              <div className="bg-surface-sunken p-4 rounded-xl border border-edge text-xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {video?.isPublic ? (
                      <Globe className="w-4 h-4 shrink-0 text-status-approved mt-0.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="w-4 h-4 shrink-0 text-ink-muted mt-0.5" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-ink font-heading">Show this video on my public profile</p>
                      <p className="text-ink-secondary mt-0.5 leading-relaxed">
                        {video?.status === 'APPROVED'
                          ? video.isPublic
                            ? 'Your approved video is visible on your public profile.'
                            : 'Make your video visible on your public profile and showcase.'
                          : 'Awaiting faculty approval. Only approved videos can be displayed.'}
                      </p>
                    </div>
                  </div>

                  <MorphActionButton
                    status={publishing ? 'loading' : 'idle'}
                    variant={video?.isPublic ? 'secondary' : 'primary'}
                    disabled={publishing || video?.status !== 'APPROVED'}
                    onClick={() => handleTogglePublish(!video?.isPublic)}
                    label={video?.isPublic ? 'Hide from profile' : 'Show on profile'}
                    loadingLabel="Updating"
                    icon={
                      video?.isPublic ? (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                      )
                    }
                    className="shrink-0 text-xs px-4"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <h2 className="text-sm font-bold text-ink font-heading">Your video</h2>
              <input
                type="file"
                ref={fileInputRef}
                accept="video/mp4,video/webm,video/quicktime,video/x-matroska,.mkv"
                onChange={handleFileSelect}
                className="hidden"
              />
              {submission?.videoUploaded && !uploading && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={deleting}
                    className="btn btn-secondary min-h-[44px] text-xs disabled:opacity-50"
                  >
                    <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Replace video</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={deleting}
                    className="btn btn-ghost min-h-[44px] text-xs text-status-rejected"
                  >
                    {deleting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>Delete video</span>
                  </button>
                </div>
              )}
            </div>

            {uploading ? (
              <VideoUploadCard
                uploading={uploading}
                uploadProgress={uploadProgress}
                uploadStats={uploadStats}
                videoMeta={videoMeta}
                maxVideoSizeMb={maxVideoSizeMb}
                fileInputRef={fileInputRef}
                onCancelUpload={handleCancelUpload}
                onSelectClick={() => fileInputRef.current?.click()}
              />
            ) : playbackUrl ? (
              <VideoPlayerCard
                playbackUrl={playbackUrl}
                previewError={previewError}
                video={video}
                videoRef={videoRef}
                onPlaybackError={handlePlaybackError}
                onRetryPlayback={handleRetryPlayback}
              />
            ) : (
              <VideoUploadCard
                uploading={false}
                uploadProgress={0}
                uploadStats={null}
                videoMeta={null}
                maxVideoSizeMb={maxVideoSizeMb}
                fileInputRef={fileInputRef}
                onCancelUpload={handleCancelUpload}
                onSelectClick={() => fileInputRef.current?.click()}
                onFileDrop={(file) => void handleFileDrop(file)}
              />
            )}
          </BentoCard>
        </AsymFeatured>

        <AsymSide cols="5">
          <AsymAccent className="shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-headline-sm font-bold text-ink flex items-center gap-2">
                  <VideoIcon size={16} className="text-brand shrink-0" aria-hidden="true" />
                  <span>Video Spotlight</span>
                </h2>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={statusLabel}
                    initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 4 }}
                    transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
                    className={`badge ${statusBadgeClass} text-xs`}
                  >
                    {statusLabel}
                  </motion.span>
                </AnimatePresence>
              </div>
              <p className="text-body-xs text-ink-secondary leading-relaxed">
                Your video is reviewed by faculty mentors. Once approved, it can be published to your public student profile for recruiter evaluation.
              </p>
              <div className="grid grid-cols-2 gap-3 pt-1 text-label-xs font-mono text-ink-secondary tabular-nums">
                <div className="rounded-xl border border-edge bg-surface/70 px-3 py-2">
                  <div className="text-ink-muted">Max Size</div>
                  <div className="font-bold text-ink text-sm mt-0.5">
                    <CountUpNumber value={maxVideoSizeMb || 25} suffix=" MB" />
                  </div>
                </div>
                <div className="rounded-xl border border-edge bg-surface/70 px-3 py-2">
                  <div className="text-ink-muted">Status</div>
                  <div className="font-bold text-ink text-sm mt-0.5 truncate">
                    {statusLabel}
                  </div>
                </div>
              </div>
            </div>
          </AsymAccent>

          <VideoReviewFeedback submission={submission} />

          <BentoCard className="space-y-4 text-xs">
            <h2 className="text-sm font-bold text-ink font-heading">Recording guidelines</h2>
            <ul className="space-y-2.5 text-ink-secondary">
              {RECORDING_CHECKLIST.map((item) => (
                <li key={item.label} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-status-approved shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-ink">{item.label}:</strong> {item.detail}
                  </span>
                </li>
              ))}
            </ul>
          </BentoCard>
        </AsymSide>
      </AsymGrid>
    </div>
  );
};

export default VideoPage;
