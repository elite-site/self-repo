import React from 'react';
import { Video as VideoIcon } from 'lucide-react';
import { resolveMediaUrl } from '@/shared/api';
import { safeUrl } from '@/shared/utils/safeUrl';
import { BentoCard, KineticHeading } from '@/shared/motion';
import { PublicIntroVideo } from '../types';

type PublicIntroVideoLike = PublicIntroVideo & {
  id?: string | null;
  viewUrl?: string | null;
};

function resolveSafeMedia(url: string | null | undefined): string | undefined {
  const preSanitized = safeUrl(url, { allowRelative: true, allowMailto: false });
  if (!preSanitized) return undefined;
  return safeUrl(resolveMediaUrl(preSanitized), { allowRelative: true, allowMailto: false });
}

interface PublicProfileAboutProps {
  name: string;
  bio: string;
  specialQualities: string;
  introVideo: PublicIntroVideo | null;
  rollNo?: string | null;
}

export const PublicProfileAbout: React.FC<PublicProfileAboutProps> = ({
  name,
  bio,
  specialQualities,
  introVideo,
  rollNo,
}) => {
  const videoMeta = introVideo as PublicIntroVideoLike | null;
  const rawVideoSrc = videoMeta
    ? videoMeta.viewUrl ||
      videoMeta.streamUrl ||
      (videoMeta.id ? `/api/public/media/video/${encodeURIComponent(videoMeta.id)}` : null) ||
      (rollNo ? `/api/public/media/video/${encodeURIComponent(rollNo)}` : null)
    : null;
  const safeVideoSrc = resolveSafeMedia(rawVideoSrc);
  const safePosterSrc = resolveSafeMedia(videoMeta?.thumbnailUrl);
  return (
    <section id="about" className="scroll-mt-24 border-t border-edge pt-10">
      <div className="mb-6">
        <KineticHeading
          as="h2"
          kicker="Narrative & Video"
          className="text-2xl font-bold tracking-[-0.03em] sm:text-3xl"
        >
          About &amp; Introduction
        </KineticHeading>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left: About Me & Features */}
        <div className="space-y-6 lg:col-span-6">
          {bio ? (
            <BentoCard className="space-y-3 p-6">
              <h3 className="font-display text-base font-bold text-ink">About Me</h3>
              <p className="max-w-[65ch] whitespace-pre-line text-body-md leading-relaxed text-ink-secondary">
                {bio}
              </p>
            </BentoCard>
          ) : null}

          {specialQualities ? (
            <BentoCard className="space-y-2 bg-surface-sunken p-5">
              <h3 className="font-display text-sm font-bold text-ink">Special Qualities</h3>
              <p className="max-w-[65ch] whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                {specialQualities}
              </p>
            </BentoCard>
          ) : null}
        </div>

        {/* Right: Introduction Video Player */}
        <div className="lg:col-span-6 print:hidden">
          <BentoCard className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <VideoIcon size={18} className="text-ink-brand" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-ink">Introduction Video</h3>
              </div>
              <span className="font-mono text-[11px] text-ink-muted">60s Pitch</span>
            </div>

            {safeVideoSrc ? (
              <div className="aspect-[4/3] min-h-[240px] w-full overflow-hidden rounded-xl border border-edge bg-surface-canvas shadow-sm sm:aspect-video sm:min-h-0">
                <video
                  src={safeVideoSrc}
                  poster={safePosterSrc}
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
          </BentoCard>
        </div>
      </div>
    </section>
  );
};
