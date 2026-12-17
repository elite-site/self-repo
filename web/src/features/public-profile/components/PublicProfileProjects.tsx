import React from 'react';
import { Link } from 'react-router-dom';
import { Github, FolderGit2, GitFork, Star, ExternalLink, Users } from 'lucide-react';
import { safeUrl } from '@/shared/utils/safeUrl';
import { ReadmeExcerptView } from '@/shared/ui/ReadmeExcerptView';
import { BentoCard, KineticHeading } from '@/shared/motion';
import { PublicProject } from '../types';

interface PublicProfileProjectsProps {
  projects: PublicProject[];
}

export const PublicProfileProjects: React.FC<PublicProfileProjectsProps> = ({ projects }) => {
  return (
    <section id="projects" className="scroll-mt-24 border-t border-edge pt-10">
      <div className="mb-6">
        <KineticHeading
          as="h2"
          kicker="Featured Work"
          className="text-2xl font-bold tracking-[-0.03em] sm:text-3xl"
        >
          Featured Projects
        </KineticHeading>
      </div>

      {projects.length > 0 ? (
        <div className="grid auto-rows-fr grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project, index) => (
            <BentoCard
              key={project.id}
              interactive
              className="flex h-full w-full flex-col justify-between p-5 print:break-inside-avoid print:border-edge"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="rounded-lg bg-brand-soft p-2 text-brand-soft-text">
                    {project.source === 'GITHUB' ? (
                      <Github size={17} aria-hidden="true" />
                    ) : (
                      <FolderGit2 size={17} aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {project.source === 'GITHUB' && project.isFork && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-edge bg-surface-sunken px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                        <GitFork size={10} aria-hidden="true" /> Fork
                      </span>
                    )}
                    {project.source === 'GITHUB' && typeof project.stars === 'number' && project.stars > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-edge bg-surface-sunken px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-ink-muted">
                        <Star size={10} aria-hidden="true" /> {project.stars}
                      </span>
                    )}
                    <span className="rounded-full border border-edge bg-surface-canvas px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                      {project.source === 'GITHUB' ? 'GitHub' : `#${index + 1}`}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="line-clamp-1 font-display text-base font-bold tracking-tight text-ink">
                    {project.title}
                  </h3>
                  {project.readmeExcerpt ? (
                    <div className="mt-2 text-xs">
                      <ReadmeExcerptView excerpt={project.readmeExcerpt} />
                    </div>
                  ) : project.description ? (
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-ink-secondary">
                      {project.description}
                    </p>
                  ) : null}
                </div>

                {project.techStack && project.techStack.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {project.techStack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-md border border-edge bg-surface-sunken px-2 py-0.5 text-xs font-semibold text-ink-secondary"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}
                {project.source === 'GITHUB' && project.primaryLanguage && !project.techStack?.length && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <span className="rounded-md border border-edge bg-surface-sunken px-2 py-0.5 text-xs font-semibold text-ink-secondary">
                      {project.primaryLanguage}
                    </span>
                  </div>
                )}

                {project.team && (
                  <div className="rounded-lg border border-edge bg-surface-sunken/70 p-2.5 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-ink">
                      <Users size={12} className="text-brand shrink-0" aria-hidden="true" />
                      <span>Team: {project.team.name}</span>
                    </div>
                    {project.team.members && project.team.members.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {project.team.members.map((m) => (
                          <Link
                            key={m.rollNo}
                            to={`/students/${encodeURIComponent(m.rollNo)}`}
                            className="rounded-full border border-edge bg-surface px-2 py-0.5 text-[10px] font-medium text-ink-secondary hover:text-ink-brand hover:border-brand-ring transition-colors"
                          >
                            {m.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {(safeUrl(project.githubUrl) || safeUrl(project.videoUrl)) && (
                <div className="mt-5 flex items-center gap-3 border-t border-edge pt-3">
                  {safeUrl(project.githubUrl) && (
                    <a
                      href={safeUrl(project.githubUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 px-1 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink"
                    >
                      <Github size={13} aria-hidden="true" />
                      <span>Source</span>
                    </a>
                  )}
                  {safeUrl(project.videoUrl) && (
                    <a
                      href={safeUrl(project.videoUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 px-1 py-2 text-xs font-semibold text-ink-brand transition-colors hover:underline"
                    >
                      <ExternalLink size={13} aria-hidden="true" />
                      <span>Live Demo</span>
                    </a>
                  )}
                </div>
              )}
            </BentoCard>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-edge p-8 text-center text-xs text-ink-muted">
          No portfolio projects published yet.
        </div>
      )}
    </section>
  );
};
