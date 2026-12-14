import React from 'react';
import { Video as VideoIcon } from 'lucide-react';
import { resolveMediaUrl } from '@/shared/api';
import { PublicIntroVideo } from '../types';

interface PublicProfileAboutProps {
  name: string;
  bio: string;
  specialQualities: string;
  introVideo: PublicIntroVideo | null;
}

export const PublicProfileAbout: React.FC<PublicProfileAboutProps> = ({
  name,
  bio,
  specialQualities,
  introVideo,
}) => {
  return (
    <section id="about" className="scroll-mt-24 border-t border-edge pt-10">
      <div className="mb-6">
        <h2 className="font-display text-2xl font-bold tracking-[-0.025em] text-ink sm:text-3xl">
          About &amp; Introduction
        </h2>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left: About Me & Features */}
        <div className="space-y-6 lg:col-span-6">
          {bio ? (
            <div className="space-y-3 rounded-2xl border border-edge bg-surface p-6">
              <h3 className="font-display text-base font-bold text-ink">About Me</h3>
              <p className="max-w-[65ch] whitespace-pre-line text-body-md leading-relaxed text-ink-secondary">
                {bio}
              </p>
            </div>
          ) : null}

          {specialQualities ? (
            <div className="space-y-2 rounded-2xl border border-edge bg-surface-sunken p-5">
              <h3 className="font-display text-sm font-bold text-ink">Special Qualities</h3>
              <p className="max-w-[65ch] whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                {specialQualities}
              </p>
            </div>
          ) : null}
        </div>

        {/* Right: Introduction Video Player */}
        <div className="lg:col-span-6 print:hidden">
          <div className="space-y-4 rounded-2xl border border-edge bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <VideoIcon size={18} className="text-ink-brand" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-ink">Introduction Video</h3>
              </div>
              <span className="font-mono text-[11px] text-ink-muted">Faculty Verified</span>
            </div>

            {introVideo?.streamUrl ? (
              <div className="aspect-[4/3] min-h-[240px] w-full overflow-hidden rounded-xl border border-edge bg-surface-canvas shadow-sm sm:aspect-video sm:min-h-0">
                {introVideo.driveFileId && !introVideo.driveFileId.startsWith('mock_') ? (
                  <iframe
                    src={`https://drive.google.com/file/d/${introVideo.driveFileId}/preview`}
                    allow="autoplay; fullscreen"
                    className="h-full w-full rounded-xl border-0"
                    title={`${name}'s introduction video`}
                  />
                ) : (
                  <video
                    src={resolveMediaUrl(introVideo.streamUrl)}
                    poster={introVideo.thumbnailUrl ? resolveMediaUrl(introVideo.thumbnailUrl) : undefined}
                    controls
                    controlsList="nodownload"
                    onContextMenu={(e) => e.preventDefault()}
                    preload="metadata"
                    playsInline
                    aria-label={`${name}'s introduction video`}
                    className="h-full w-full object-contain"
                  >
                    Your browser does not support video playback.
                  </video>
                )}
              </div>
            ) : (
              <div className="space-y-2 rounded-xl border border-dashed border-edge bg-surface-canvas px-4 py-12 text-center">
                <VideoIcon size={28} className="mx-auto text-ink-muted" aria-hidden="true" />
                <h4 className="text-xs font-semibold text-ink-secondary">
                  No introduction video published yet
                </h4>
                <p className="mx-auto max-w-xs text-xs text-ink-muted">
                  A video preview appears here once faculty approve it.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
