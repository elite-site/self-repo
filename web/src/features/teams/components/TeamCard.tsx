import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  UserPlus,
  Trash2,
  Loader2,
  Users,
  FolderGit2,
  LogOut,
  UserMinus,
  Clock,
  ExternalLink,
  Plus,
} from 'lucide-react';
import { MorphAccordionItem } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionReduced } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/cn';
import { safeUrl } from '@/shared/utils/safeUrl';
import {
  DEFAULT_TEAM_MAX,
  DEFAULT_TEAM_MIN,
  Team,
  TeamMember,
} from '../types';

interface TeamCardProps {
  team: Team;
  removing: boolean;
  removingMemberKey?: string | null;
  highlighted?: boolean;
  onInvite: (teamId: string) => void;
  onRemove: (team: Team) => void;
  onLeave: (team: Team) => void;
  onRemoveMember: (teamId: string, studentId: string, memberName: string) => void;
  layoutMode?: 'grid' | 'list';
}

export const TeamCard: React.FC<TeamCardProps> = ({
  team: t,
  removing,
  removingMemberKey = null,
  highlighted = false,
  onInvite,
  onRemove,
  onLeave,
  onRemoveMember,
  layoutMode = 'grid',
}) => {
  const shouldReduce = useReducedMotion();
  const memberList: TeamMember[] = t.members ?? [];
  const memberCount = memberList.length;
  const minMembers = t.minMembers ?? t.event?.teamMin ?? DEFAULT_TEAM_MIN;
  const maxMembers = t.maxMembers ?? t.event?.teamMax ?? DEFAULT_TEAM_MAX;
  const eventLabel = t.event?.name || t.event?.title;
  const isStandalone = t.isStandalone ?? (!t.eventId && !t.event);
  const projects = t.projects ?? [];
  const pendingInvites = t.invitations ?? [];

  return (
    <motion.div
      id={`team-${t.id}`}
      layout={!shouldReduce}
      transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
      className={cn(
        'surface rounded-2xl border overflow-hidden hover:border-brand-hover hover:shadow-card-hover transition-colors flex flex-col justify-between',
        highlighted ? 'border-brand ring-2 ring-brand' : 'border-edge',
        layoutMode === 'list' && 'w-full',
      )}
      role="listitem"
    >
      <div className="p-5 border-b border-edge flex items-start justify-between gap-2 bg-surface-sunken">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={cn('badge text-label-xs', isStandalone ? 'badge-approved' : 'badge-brand')}>
              {eventLabel ? eventLabel : isStandalone ? 'Standalone Project Team' : 'Event Team'}
            </span>
            {t.status && (
              <span className="badge badge-draft text-label-xs font-mono">
                {t.status}
              </span>
            )}
          </div>
          <h3 className="font-bold text-body-sm text-ink font-heading truncate">{t.name}</h3>
          {t.description && (
            <p className="text-body-xs text-ink-secondary line-clamp-2">{t.description}</p>
          )}
        </div>

        {t.isLeader ? (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onInvite(t.id)}
              disabled={memberCount >= maxMembers}
              title={memberCount >= maxMembers ? `Team full (${maxMembers} max)` : 'Invite member'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-edge bg-surface text-ink-secondary hover:text-ink-brand hover:bg-brand-soft transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
        ) : (
          <button
            type="button"
            onClick={() => onLeave(t)}
            disabled={removing}
            title="Leave team"
            className="min-h-[44px] px-2.5 inline-flex items-center gap-1 rounded-xl border border-edge bg-surface text-label-xs text-ink-muted hover:text-status-rejected hover:bg-status-bg-rejected transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            aria-label={`Leave team ${t.name}`}
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Leave</span>
          </button>
        )}
      </div>

      <div className="p-3 space-y-2">
        <MorphAccordionItem
          defaultOpen
          title={
            <span className="inline-flex items-center gap-2 text-label-sm">
              <Users className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              <span>Roster</span>
            </span>
          }
          badge={
            <span className="badge badge-brand font-mono text-label-xs tabular-nums">
              {memberCount}/{maxMembers} (min {minMembers})
            </span>
          }
          className="border-0 shadow-none"
        >
          <ul className="space-y-2">
            {memberList.length > 0 ? (
              memberList.map((m, i) => {
                const sid = m.student?.id || m.studentId || '';
                const name = m.student?.name || m.name || 'Member';
                const roll = m.student?.rollNo || m.rollNo || '';
                const isMemberLeader = Boolean(sid && t.leaderId && sid === t.leaderId);
                return (
                  <li key={sid || `${name}-${i}`} className="flex items-center justify-between gap-2 text-body-sm text-ink-secondary">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-brand text-ink-inverse flex items-center justify-center text-label-xs font-bold font-heading shrink-0">
                        {name.charAt(0)}
                      </div>
                      <span className="font-semibold text-ink truncate">{name}</span>
                      {isMemberLeader && (
                        <span className="badge badge-review text-label-xs px-1.5 py-0">Lead</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {roll && <span className="font-mono text-label-xs text-ink-muted tabular-nums">{roll}</span>}
                      {t.isLeader && sid && !isMemberLeader && (
                        <button
                          type="button"
                          disabled={removingMemberKey === `${t.id}:${sid}`}
                          onClick={() => onRemoveMember(t.id, sid, name)}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-ink-muted hover:text-status-rejected rounded-lg cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          title={`Remove ${name}`}
                          aria-label={`Remove ${name} from ${t.name}`}
                        >
                          {removingMemberKey === `${t.id}:${sid}` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })
            ) : (
              <li className="text-body-sm text-ink-muted italic">No members yet.</li>
            )}
          </ul>

          {t.isLeader && pendingInvites.length > 0 && (
            <div className="mt-3 pt-2 border-t border-edge space-y-1">
              <div className="text-label-xs font-semibold text-ink-muted flex items-center gap-1">
                <Clock className="w-3 h-3" aria-hidden="true" />
                <span>Pending invites ({pendingInvites.length})</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {pendingInvites.map((inv) => (
                  <span key={inv.id} className="badge badge-pending text-label-xs font-mono tabular-nums">
                    {inv.student?.rollNo || inv.student?.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </MorphAccordionItem>

        {/* Linked Projects */}
        <div className="px-2 pt-2 border-t border-edge space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-label-xs font-bold text-ink-secondary">
              <FolderGit2 className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              <span>Linked Projects ({projects.length})</span>
            </span>
            <Link
              to={`/portfolio/projects?teamId=${encodeURIComponent(t.id)}`}
              className="inline-flex min-h-[44px] items-center gap-1 text-label-xs font-semibold text-ink-brand hover:underline"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>Add / Manage</span>
            </Link>
          </div>

          {projects.length > 0 ? (
            <ul className="space-y-1.5">
              {projects.map((p) => {
                const safeGithubUrl = safeUrl(p.githubUrl, {
                  allowRelative: false,
                  allowMailto: false,
                });
                return (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-edge bg-surface-sunken px-2.5 py-1.5 text-label-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-ink truncate">{p.title}</div>
                      <div className="text-label-xs font-mono text-ink-muted">{p.status}</div>
                    </div>
                    {safeGithubUrl && (
                      <a
                        href={safeGithubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] min-w-[44px] text-ink-brand hover:underline shrink-0 inline-flex items-center justify-center"
                        aria-label={`Open ${p.title} repository`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-label-xs text-ink-muted">No projects linked to this team yet.</p>
          )}
        </div>
      </div>
    </motion.div>
  );
};
