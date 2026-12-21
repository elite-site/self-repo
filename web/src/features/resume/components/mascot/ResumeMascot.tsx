import { useEffect, useState } from 'react';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

/**
 * Resume builder mascot.
 *
 * A small, non-blocking companion beside the form. Speech is a live region
 * (role="status", aria-live="polite") so screen readers announce each change.
 * All animation is disabled under prefers-reduced-motion.
 *
 * Moods:
 *  - idle        : waiting for input
 *  - saving      : autosave in flight
 *  - happy       : step saved
 *  - worried     : a required field is missing
 *  - celebrating : review complete / PDF ready
 */
export interface ResumeMascotProps {
  mood: 'idle' | 'saving' | 'happy' | 'worried' | 'celebrating';
  step: number;
  stepLabel: string;
  message: string;
  tip?: string;
}

const TIPS: Record<number, string> = {
  1: 'Your name, roll number, email and saved links are pre-filled — verify them and add phone & city.',
  2: 'Keep the career objective to 2–3 lines about the role you want.',
  3: 'Add every semester CGPA you have; recruiters look for consistency.',
  4: 'Pick at least 3 skills across the groups.',
  5: 'One strong project beats three vague ones. Add a link.',
  6: 'Experience is optional — internships, freelance or projects all count.',
  7: 'Certifications, CodeChef rating, and leadership all belong here — grab them from your portfolio.',
  8: 'Pick the template, preview, then Generate PDF.',
};

const MOOD_EYE_BG: Record<ResumeMascotProps['mood'], string> = {
  idle: 'bg-brand',
  saving: 'bg-brand',
  happy: 'bg-status-approved',
  worried: 'bg-warning',
  celebrating: 'bg-status-approved',
};

const MOOD_ANIMATION: Record<ResumeMascotProps['mood'], string> = {
  idle: '',
  saving: 'animate-pulse',
  happy: 'scale-105 transition-transform duration-200 ease-out',
  worried: 'animate-pulse',
  celebrating: 'scale-110 transition-transform duration-300 ease-out',
};

export function ResumeMascot({
  mood = 'idle',
  step,
  stepLabel,
  message,
  tip,
}: ResumeMascotProps) {
  const shouldReduce = useReducedMotion();
  const [announce, setAnnounce] = useState(message);

  useEffect(() => {
    setAnnounce(message);
  }, [message]);

  const currentTip = tip ?? TIPS[step] ?? 'Fill in each step at your own pace.';
  const eyeBgClass = MOOD_EYE_BG[mood];
  const eyeAnimationClass = shouldReduce ? '' : MOOD_ANIMATION[mood];

  return (
    <section
      className="resume-mascot flex flex-col items-center gap-2.5 w-full"
      aria-label="Resume builder mascot"
    >
      {/* Live region: announced to screen readers, never visually intrusive. */}
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {announce}
      </p>

      <div
        className={[
          'relative inline-flex items-center justify-center',
          'w-24 h-24 rounded-full border-2 border-brand/20 bg-surface shadow-card',
          shouldReduce ? '' : 'transition-colors duration-500',
        ].join(' ')}
        aria-hidden="true"
      >
        <div
          className={[
            'absolute inset-0 rounded-full border-2',
            'animate-pulse',
            shouldReduce ? 'opacity-40 animate-none' : 'border-brand opacity-60',
          ].join(' ')}
        />
        <div className="relative z-10 flex flex-col items-center gap-1">
          <div
            className={['flex gap-1', eyeAnimationClass].filter(Boolean).join(' ')}
          >
            <div
              className={`w-2.5 h-2.5 rounded-full ${eyeBgClass}`}
              aria-hidden="true"
            />
            <div
              className={`w-2.5 h-2.5 rounded-full ${eyeBgClass}`}
              aria-hidden="true"
            />
          </div>
          <div
            className={[
              'w-6 h-1 rounded-full',
              mood === 'celebrating' ? 'bg-status-approved' : 'bg-border',
            ].join(' ')}
          />
        </div>
      </div>

      <div
        className={[
          'resume-mascot__bubble w-full text-xs leading-relaxed',
          'bg-surface border border-border rounded-xl p-2.5 shadow-sm',
          shouldReduce ? '' : 'transition-colors duration-300',
        ].join(' ')}
      >
        {stepLabel && (
          <span className="resume-mascot__step block font-ui text-label-xs font-semibold text-ink-secondary mb-0.5">
            Step {step} of 8 · {stepLabel}
          </span>
        )}
        <span className="resume-mascot__message block font-body text-sm text-ink">
          {message}
        </span>
        {currentTip && (
          <span className="resume-mascot__tip block mt-1 font-ui text-label-xs text-ink-muted">
            💡 {currentTip}
          </span>
        )}
      </div>
    </section>
  );
}

export default ResumeMascot;
