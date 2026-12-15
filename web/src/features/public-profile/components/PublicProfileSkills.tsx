import React from 'react';
import { Github } from 'lucide-react';
import { KineticHeading } from '@/shared/motion';
import { GithubSkill } from '../types';

interface PublicProfileSkillsProps {
  skills: GithubSkill[];
}

export const PublicProfileSkills: React.FC<PublicProfileSkillsProps> = ({ skills }) => {
  return (
    <section id="skills" className="scroll-mt-24 border-t border-edge pt-10">
      <div className="mb-6">
        <KineticHeading
          as="h2"
          kicker="Technical Stack"
          className="text-2xl font-bold tracking-[-0.03em] sm:text-3xl"
        >
          Skills &amp; Technologies
        </KineticHeading>
      </div>

      {skills.length > 0 ? (
        <div className="flex flex-wrap gap-2.5">
          {skills.map((skill, index) => (
            <span
              key={`${skill.name}-${index}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-edge bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition-colors duration-fast hover:border-edge-strong"
            >
              <Github size={13} className="shrink-0 text-ink-muted" aria-hidden="true" />
              <span>{skill.name}</span>
              <span className="rounded-md bg-surface-sunken px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
                {skill.repoCount} {skill.repoCount === 1 ? 'repo' : 'repos'}
              </span>
            </span>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-edge p-8 text-center text-xs text-ink-muted">
          No technical skills synced from GitHub yet.
        </div>
      )}
    </section>
  );
};
