import React from 'react';
import { Star, GitFork, ExternalLink, Check, Plus, ArrowUp, ArrowDown } from 'lucide-react';
import { BentoCard } from '@/shared/motion';
import { cn } from '@/shared/lib/cn';
import { safeUrl } from '@/shared/utils/safeUrl';
import { GithubRepoItem } from '../types';

interface GithubRepoRowProps {
  repo: GithubRepoItem;
  isShowcased: boolean;
  showcaseRank?: number;
  onToggleShowcase: (id: string) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
}

export const GithubRepoRow: React.FC<GithubRepoRowProps> = ({
  repo: r,
  isShowcased,
  showcaseRank,
  onToggleShowcase,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
}) => {
  return (
    <BentoCard
      interactive
      spotlight
      className={cn(
        'p-4 sm:p-5 transition-colors',
        isShowcased
          ? 'border-brand bg-brand-soft/20'
          : 'border-edge hover:border-brand-hover bg-surface',
      )}
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {isShowcased && typeof showcaseRank === 'number' && showcaseRank >= 0 && (
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-brand font-mono text-[11px] font-bold tabular-nums text-on-primary">
                #{showcaseRank + 1}
              </span>
            )}
            {(() => {
              const safeRepoHref = safeUrl(r.htmlUrl, { allowRelative: false, allowMailto: false });
              return safeRepoHref ? (
                <a
                  href={safeRepoHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-heading text-body-md font-bold text-ink transition-colors hover:text-ink-brand"
                >
                  <span className="truncate">{r.name}</span>
                  <ExternalLink size={13} className="shrink-0 text-ink-muted" aria-hidden="true" />
                </a>
              ) : (
                <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-heading text-body-md font-bold text-ink">
                  <span className="truncate">{r.name}</span>
                </span>
              );
            })()}
            {r.isFork && <span className="badge badge-draft text-xs">Fork</span>}
            {r.language && <span className="badge badge-neutral text-xs">{r.language}</span>}
          </div>

          {r.description && (
            <p className="line-clamp-2 text-body-sm text-ink-secondary">{r.description}</p>
          )}

          <div className="flex items-center gap-3 font-mono text-label-xs tabular-nums text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <Star size={12} className="text-award-gold" aria-hidden="true" /> {r.stargazersCount || 0}
            </span>
            <span className="inline-flex items-center gap-1">
              <GitFork size={12} aria-hidden="true" /> {r.forksCount || 0}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isShowcased && onMoveUp && onMoveDown && (
            <div className="mr-1 flex items-center gap-1">
              <button
                type="button"
                onClick={onMoveUp}
                disabled={!canMoveUp}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-sunken disabled:opacity-30"
                aria-label="Move up in showcase"
              >
                <ArrowUp size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onMoveDown}
                disabled={!canMoveDown}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-sunken disabled:opacity-30"
                aria-label="Move down in showcase"
              >
                <ArrowDown size={15} aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onToggleShowcase(r.id)}
            className={`btn min-h-[44px] ${isShowcased ? 'btn-primary' : 'btn-secondary'} inline-flex items-center gap-1.5 px-3.5 py-2 text-xs`}
          >
            {isShowcased ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
            <span>{isShowcased ? 'Showcased' : 'Add to showcase'}</span>
          </button>
        </div>
      </div>
    </BentoCard>
  );
};
