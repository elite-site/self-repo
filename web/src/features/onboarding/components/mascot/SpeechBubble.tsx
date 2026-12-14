import React from 'react';
import { TypewriterText } from '@/shared/ui/TypewriterText';

export interface SpeechBubbleProps {
  message: string;
  animate?: boolean;
  tailPosition?: 'top' | 'left' | 'none';
  className?: string;
}

export const SpeechBubble: React.FC<SpeechBubbleProps> = ({
  message,
  animate = true,
  tailPosition = 'top',
  className = '',
}) => {
  const tailClasses =
    tailPosition === 'left'
      ? '-left-1.5 top-5 border-b border-l'
      : 'left-1/2 -top-1.5 -translate-x-1/2 border-l border-t';

  return (
    <div
      className={`relative rounded-2xl border border-brand-ring bg-surface px-4 py-3 text-ink shadow-card ${className}`}
    >
      {tailPosition !== 'none' && (
        <span
          aria-hidden="true"
          className={`absolute h-3 w-3 rotate-45 border-brand-ring bg-surface ${tailClasses}`}
        />
      )}
      <p
        aria-live="polite"
        aria-atomic="true"
        className="relative text-sm font-medium leading-relaxed text-ink"
      >
        <TypewriterText text={message} animate={animate} />
      </p>
    </div>
  );
};
