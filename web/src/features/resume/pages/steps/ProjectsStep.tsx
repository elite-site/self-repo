import React from 'react';
import { Textarea } from '@/shared/ui/Textarea';
import { Input } from '@/shared/ui/Input';
import type { ResumeFormData } from '../../hooks/useResumeBuilder';

function toCsv(arr: string[]): string {
  return arr.filter(Boolean).join(', ');
}
function toArray(csv: string): string[] {
  return csv.split(',').map((s) => s.trim()).filter(Boolean);
}

interface ProjectForm {
  title: string;
  techStack: string[];
  bullets: string[];
  link: string;
  startDate: string;
  endDate: string;
}

const EMPTY_PROJECT: ProjectForm = {
  title: '', techStack: [], bullets: [''], link: '', startDate: '', endDate: '',
};

interface ProjectsStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
}

export default function ProjectsStep({
  value,
  onChange,
}: ProjectsStepProps) {
  const [projects, setProjects] = React.useState<ProjectForm[]>(value.projects);

  React.useEffect(() => {
    setProjects(value.projects);
  }, [value.projects]);

  const addProject = () => {
    const next = [...projects, { ...EMPTY_PROJECT }];
    setProjects(next);
    onChange({ projects: next });
  };

  const removeProject = (i: number) => {
    const next = projects.filter((_, idx) => idx !== i);
    setProjects(next);
    onChange({ projects: next });
  };

  const updateProject = (i: number, patch: Partial<ProjectForm>) => {
    const next = projects.map((p, idx) => (idx === i ? { ...p, ...patch } : p));
    setProjects(next);
    onChange({ projects: next });
  };

  const updateBullets = (i: number, bullets: string[]) => {
    const next = projects.map((p, idx) => (idx === i ? { ...p, bullets } : p));
    setProjects(next);
    onChange({ projects: next });
  };

  return (
    <div className="space-y-5">
      <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
        <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-[11px] font-bold">5</span>
        Projects
      </h2>
      <p className="text-xs text-ink-secondary">
        At least one project is required to generate a PDF. Add up to three bullets each.
      </p>

      {projects.map((proj, i) => (
        <div key={i} className="border border-border rounded-xl p-4 space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-ui font-semibold text-ink-secondary">
              Project {i + 1}
            </span>
            <button
              type="button"
              onClick={() => removeProject(i)}
              disabled={projects.length === 1}
              className="ml-auto text-xs text-ink-muted hover:text-status-rejected"
              aria-label="Remove project"
            >
              Remove
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Input
                label="Title"
                required
                value={proj.title}
                placeholder="e.g. Engineers Day Platform"
                onChange={(ev) => updateProject(i, { title: ev.target.value })}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Textarea
                label="Tech stack"
                value={toCsv(proj.techStack)}
                placeholder="React, Node.js, MySQL"
                rows={1}
                onChange={(ev) =>
                  updateProject(i, { techStack: toArray(ev.target.value) })
                }
              />
            </div>
            <div className="space-y-2">
              <Input
                label="Start date"
                value={proj.startDate}
                placeholder="2026-01"
                onChange={(ev) => updateProject(i, { startDate: ev.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Input
                label="End date"
                value={proj.endDate}
                placeholder="Present"
                onChange={(ev) => updateProject(i, { endDate: ev.target.value })}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Input
                label="Link"
                value={proj.link}
                placeholder="https://github.com/you/project"
                onChange={(ev) => updateProject(i, { link: ev.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="font-ui text-label-sm font-semibold text-ink flex items-center gap-1">
              Bullets (1–3)
            </label>
            <Textarea
              label="Bullets"
              value={proj.bullets.join('\n')}
              placeholder="Built a REST API with Fastify and MySQL, handling 500 requests/sec."
              rows={3}
              onChange={(ev) =>
                updateBullets(
                  i,
                  ev.target.value.split('\n').map((b) => b.trim()).filter(Boolean),
                )
              }
            />
            <p className="text-[10px] text-ink-muted">
              {proj.bullets.filter(Boolean).length}/3 bullets
            </p>
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={addProject}
        className="text-xs text-brand font-semibold underline underline-offset-4 hover:text-brand-hover"
      >
        + Add another project
      </button>
      <p className="text-[10px] text-ink-muted">
        {projects.length} project{projects.length !== 1 ? 's' : ''} added.
      </p>
    </div>
  );
}
