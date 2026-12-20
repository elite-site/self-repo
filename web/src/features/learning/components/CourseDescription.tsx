import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { safeUrl } from '@/shared/utils/safeUrl';

/**
 * Strips raw URLs, markdown syntax, and noisy boilerplate for compact card previews.
 */
export function formatDescriptionExcerpt(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = raw
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[#*_`>~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned;
}

/**
 * Splits a multi-line outcomes/prerequisites field into clean bullet items.
 */
export function parseDescriptionList(raw?: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•\-*\d.)]+/, '').trim())
    .filter(Boolean);
}

const URL_SPLIT_REGEX = /(https?:\/\/[^\s)<>]+)/g;

function renderInlineLinks(text: string): React.ReactNode[] {
  const parts = text.split(URL_SPLIT_REGEX);
  return parts.map((part, idx) => {
    if (URL_SPLIT_REGEX.test(part)) {
      URL_SPLIT_REGEX.lastIndex = 0;
      const href = safeUrl(part, { allowMailto: false });
      if (!href) return <React.Fragment key={idx}>{part}</React.Fragment>;
      let displayLabel = part;
      try {
        const parsed = new URL(href);
        displayLabel = parsed.hostname.replace(/^www\./, '');
      } catch {
        // Keep raw part
      }
      return (
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 font-medium text-brand underline decoration-brand/40 underline-offset-2 hover:decoration-brand"
        >
          <span>{displayLabel}</span>
          <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export interface CourseDescriptionProps {
  text?: string | null;
  fallback?: string;
  maxChars?: number;
  className?: string;
}

export const CourseDescription: React.FC<CourseDescriptionProps> = ({
  text,
  fallback = 'Structured course lessons curated by faculty. Open the syllabus below to start learning.',
  maxChars = 320,
  className,
}) => {
  const [expanded, setExpanded] = useState(false);

  const normalized = useMemo(() => {
    const trimmed = (text ?? '').trim();
    if (!trimmed) return '';
    // Collapse 3+ blank lines into a clean paragraph break
    return trimmed.replace(/\n{3,}/g, '\n\n');
  }, [text]);

  if (!normalized) {
    return (
      <p className={cn('text-sm leading-relaxed text-ink-muted italic max-w-[65ch]', className)}>
        {fallback}
      </p>
    );
  }

  const isLong = normalized.length > maxChars;
  const visibleText =
    isLong && !expanded ? `${normalized.slice(0, maxChars).replace(/\s+\S*$/, '')}…` : normalized;
  const paragraphs = visibleText.split(/\n{2,}/).filter((p) => p.trim().length > 0);

  return (
    <div className={cn('space-y-2.5 max-w-[68ch]', className)}>
      {paragraphs.map((paragraph, pIdx) => {
        const lines = paragraph.split(/\r?\n/).filter((l) => l.trim().length > 0);
        const looksLikeList =
          lines.length > 1 && lines.every((l) => /^\s*([•\-*]|\d+[.)])\s+/.test(l));

        if (looksLikeList) {
          return (
            <ul key={pIdx} className="space-y-1.5 pl-4 text-sm leading-relaxed text-ink-secondary list-disc marker:text-brand/70">
              {lines.map((item, iIdx) => (
                <li key={iIdx}>
                  {renderInlineLinks(item.replace(/^\s*([•\-*]|\d+[.)])\s+/, ''))}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={pIdx} className="text-sm leading-relaxed text-ink-secondary whitespace-pre-line">
            {renderInlineLinks(paragraph)}
          </p>
        );
      })}

      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-md text-xs font-semibold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {expanded ? (
            <>
              <span>Show less</span>
              <ChevronUp className="size-3.5" aria-hidden="true" />
            </>
          ) : (
            <>
              <span>Read full description</span>
              <ChevronDown className="size-3.5" aria-hidden="true" />
            </>
          )}
        </button>
      )}
    </div>
  );
};
