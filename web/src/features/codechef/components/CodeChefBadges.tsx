import React from 'react';
import { Award } from 'lucide-react';
import { BentoCard, CountUpNumber } from '@/shared/motion';
import { safeUrl } from '@/shared/utils/safeUrl';
import type { CodeChefDetails } from '../types';

interface CodeChefBadgesProps {
  badges: CodeChefDetails['badges'];
}

export const CodeChefBadges: React.FC<CodeChefBadgesProps> = ({ badges }) => {
  if (!badges || badges.length === 0) {
    return null;
  }

  return (
    <BentoCard spotlight className="p-5 text-ink">
      <div className="mb-4 flex items-center gap-2">
        <Award className="h-5 w-5 text-award-gold" aria-hidden="true" />
        <div>
          <h3 className="font-heading text-base font-bold text-ink">Earned Badges</h3>
          <p className="font-mono text-xs text-ink-muted">
            <CountUpNumber value={badges.length} /> CodeChef achievement badges
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {badges.map((b, idx) => {
          const safeIcon = safeUrl(b.icon, { allowRelative: false, allowMailto: false });
          const safeHttpsIcon = safeIcon && /^https:\/\//i.test(safeIcon) ? safeIcon : undefined;
          return (
            <div
              key={b.title || b.name || idx}
              className="flex flex-col items-center rounded-xl border border-edge bg-surface-sunken/50 p-3 text-center transition-colors hover:bg-surface-sunken"
            >
              {safeHttpsIcon ? (
                <img src={safeHttpsIcon} alt={b.title || 'Badge'} className="mb-2 h-12 w-12 object-contain" loading="lazy" decoding="async" />
              ) : (
                <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-2xl text-ink-brand">
                  {b.icon || '🏅'}
                </div>
              )}
              <h4 className="w-full truncate font-ui text-xs font-bold text-ink">{b.title || b.name || 'Achievement'}</h4>
              {b.description && (
                <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">{b.description}</p>
              )}
            </div>
          );
        })}
      </div>
    </BentoCard>
  );
};
