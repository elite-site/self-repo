import React from 'react';
import LiteYouTube from 'react-lite-youtube-embed';
import 'react-lite-youtube-embed/dist/LiteYouTubeEmbed.css';
import { cn } from '@/shared/lib/cn';

export interface LiteYouTubeEmbedProps {
  /** YouTube video ID (e.g. "dQw4w9WgXcQ"). */
  videoId: string;
  /** Accessible title for the embedded video. */
  title: string;
  /** Thumbnail resolution (defaults to high-quality `hqdefault`). */
  poster?: 'default' | 'mqdefault' | 'hqdefault' | 'sddefault' | 'maxresdefault';
  /** Start playback in privacy-enhanced youtube-nocookie.com mode (default true). */
  noCookie?: boolean;
  /** Extra classes for the rounded container. */
  className?: string;
}

/**
 * Lightweight YouTube facade that renders only a thumbnail until the user clicks play,
 * avoiding the ~500KB+ upfront YouTube iframe download on card grids and previews.
 *
 * For interactive lessons that require transcript sync, hover previews, and server
 * progress tracking, continue using `YouTubePlayer`.
 */
export const LiteYouTubeEmbed: React.FC<LiteYouTubeEmbedProps> = ({
  videoId,
  title,
  poster = 'hqdefault',
  noCookie = true,
  className,
}) => {
  return (
    <div className={cn('overflow-hidden rounded-2xl border border-edge bg-surface-sunken', className)}>
      <LiteYouTube
        id={videoId}
        title={title}
        poster={poster}
        noCookie={noCookie}
        webp
      />
    </div>
  );
};

export default LiteYouTubeEmbed;
