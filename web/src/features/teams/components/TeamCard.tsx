import React from 'react';
import { motion } from 'framer-motion';
import { UserPlus, Trash2, Loader2, Users } from 'lucide-react';
import { MorphAccordionItem } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionReduced } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/cn';
import { Team, TeamMember } from '../types';

interface TeamCardProps {
  team: Team;
  removing: boolean;
  onInvite: (teamId: string) => void;
  onRemove: (team: Team) => void;
  layoutMode?: 'grid' | 'list';
}

export const TeamCard: React.FC<TeamCardProps> = ({
  team: t,
  removing,
  onInvite,
  onRemove,
  layoutMode = 'grid',
}) => {
  const shouldReduce = useReducedMotion();
  const memberList: TeamMember[] = t.members ?? [];
  const memberCount = memberList.length || 1;

  return (
    <motion.div
      layout={!shouldReduce}
      transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
      className={cn(
        'surface rounded-2xl border border-edge overflow-hidden hover:border-brand-hover hover:shadow-card-hover transition-colors flex flex-col justify-between',
        layoutMode === 'list' && 'w-full',
      )}
      role="listitem"
    >
      <div className="p-5 border-b border-edge flex items-center justify-between gap-2 bg-surface-sunken">
        <div className="min-w-0">
          <h3 className="font-bold text-body-sm text-ink font-heading truncate">{t.name}</h3>
          <p className="text-label-sm text-ink-secondary truncate">
            {t.event?.name || 'Independent Team'}
          </p>
        </div>
        {t.isLeader && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onInvite(t.id)}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-edge bg-surface text-ink-secondary hover:text-ink-brand hover:bg-brand-soft transition-colors cursor-pointer"
              aria-label={`Invite member to ${t.name}`}
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onRemove(t)}
              disabled={removing}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-edge bg-surface text-ink-muted hover:text-status-rejected hover:bg-status-bg-rejected transition-colors cursor-pointer disabled:opacity-50"
              aria-label={`Remove team ${t.name}`}
            >
              {removing ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </div>

      <div className="p-3">
        <MorphAccordionItem
          defaultOpen
          title={
            <span className="inline-flex items-center gap-2 text-label-sm">
              <Users className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              <span>Roster</span>
            </span>
          }
          badge={
            <span className="badge badge-brand font-mono text-[11px] tabular-nums">
              {memberCount}
            </span>
          }
          className="border-0 shadow-none"
        >
          <ul className="space-y-2.5">
            {memberList.length > 0 ? (
              memberList.map((m, i) => {
                const name = m.student?.name || m.name || 'Member';
                const roll = m.student?.rollNo || m.rollNo || '';
                return (
                  <li key={m.student?.id ?? `${name}-${i}`} className="flex items-center justify-between text-body-sm text-ink-secondary">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-brand text-ink-inverse flex items-center justify-center text-label-xs font-bold font-heading shrink-0">
                        {name.charAt(0)}
                      </div>
                      <span className="font-semibold text-ink truncate">{name}</span>
                    </div>
                    {roll && <span className="font-mono text-label-xs text-ink-muted tabular-nums shrink-0">{roll}</span>}
                  </li>
                );
              })
            ) : (
              <li className="text-body-sm text-ink-muted italic">No members yet.</li>
            )}
          </ul>
        </MorphAccordionItem>
      </div>
    </motion.div>
  );
};
