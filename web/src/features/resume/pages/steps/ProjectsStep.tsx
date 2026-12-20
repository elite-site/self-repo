import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Minimize2,
  RefreshCw,
} from 'lucide-react';
import { Textarea } from '@/shared/ui/Textarea';
import { Input } from '@/shared/ui/Input';
import type { ResumeFormData, ResumeSyncScope } from '../../types';
import { shortenToOneLine } from '../../utils/shortenDescription';
import { countWords, WORD_LIMITS } from '../../utils/resumeInsights';

function toCsv(arr: string[]): string {
  return arr.filter(Boolean).join(', ');
}
function toArray(csv: string): string[] {
  return csv.split(',').map((s) => s.trim()).filter(Boolean);
}

type ProjectForm = ResumeFormData['projects'][number];

const EMPTY_PROJECT: ProjectForm = {
  title: '',
  techStack: [],
  bullets: [''],
  link: '',
  startDate: '',
  endDate: '',
  included: true,
};

interface ProjectsStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
  onSync?: (scopes?: ResumeSyncScope[]) => void;
  newProjectsCount?: number;
}

export default function ProjectsStep({
  value,
  onChange,
  onSync,
  newProjectsCount = 0,
}: ProjectsStepProps) {
  const projects = value.projects;
  // Auto-expand the first 3 projects; keep extras collapsed by default for clean scrolling with >5 items.
  const [expanded, setExpanded] = React.useState<Set<number>>(() => {
    const initial = new Set<number>();
    const count = Math.min(3, projects.length);
    for (let i = 0; i < count; i += 1) initial.add(i);
    return initial;
  });

  // Preserve raw textarea text per project so pressing Enter never gets eaten by .trim().filter(Boolean).
  const [rawBullets, setRawBullets] = React.useState<Record<number, string>>({});
  const [reorderNotice, setReorderNotice] = React.useState('');

  React.useEffect(() => {
    setRawBullets((prev) => {
      const next: Record<number, string> = {};
      projects.forEach((p, idx) => {
        if (prev[idx] !== undefined) {
          const prevLines = prev[idx].split('\n').map((s) => s.trim()).filter(Boolean);
          const curLines = p.bullets.map((s) => s.trim()).filter(Boolean);
          if (JSON.stringify(prevLines) === JSON.stringify(curLines)) {
            next[idx] = prev[idx];
            return;
          }
        }
        next[idx] = p.bullets.join('\n');
      });
      return next;
    });
  }, [projects]);

  const includedCount = projects.filter((p) => p.included !== false).length;

  const commit = (next: ProjectForm[]) => {
    onChange({ projects: next });
  };

  const addProject = () => {
    const next = [...projects, { ...EMPTY_PROJECT }];
    setExpanded((prev) => new Set(prev).add(next.length - 1));
    commit(next);
  };

  const removeProject = (i: number) => {
    const next = projects.filter((_, idx) => idx !== i);
    setRawBullets({});
    setExpanded((prev) => {
      const updated = new Set<number>();
      prev.forEach((idx) => {
        if (idx < i) updated.add(idx);
        else if (idx > i) updated.add(idx - 1);
      });
      return updated;
    });
    commit(next);
  };

  const moveProject = (from: number, to: number) => {
    if (to < 0 || to >= projects.length) return;
    const next = [...projects];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setRawBullets({});
    setExpanded((prev) => {
      const updated = new Set<number>();
      prev.forEach((idx) => {
        if (idx === from) updated.add(to);
        else if (idx === to) updated.add(from);
        else updated.add(idx);
      });
      return updated;
    });
    const movedTitle = moved.title.trim() || `Project ${from + 1}`;
    setReorderNotice(`${movedTitle} moved to position ${to + 1} of ${projects.length}.`);
    commit(next);
  };

  const handleCardKeyDown = (e: React.KeyboardEvent, i: number) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'ArrowUp' && i > 0) {
      e.preventDefault();
      moveProject(i, i - 1);
    } else if (e.key === 'ArrowDown' && i < projects.length - 1) {
      e.preventDefault();
      moveProject(i, i + 1);
    }
  };

  const toggleExpanded = (i: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const updateProject = (i: number, patch: Partial<ProjectForm>) => {
    const next = projects.map((p, idx) => (idx === i ? { ...p, ...patch } : p));
    commit(next);
  };

  const handleBulletsChange = (i: number, text: string) => {
    setRawBullets((prev) => ({ ...prev, [i]: text }));
    const parsed = text.split('\n').map((b) => b.trim()).filter(Boolean);
    updateProject(i, { bullets: parsed.length > 0 ? parsed : [''] });
  };

  const shortenProjectBullets = (i: number) => {
    const target = projects[i];
    if (!target) return;
    const compacted = target.bullets
      .map((b) => shortenToOneLine(b, 140))
      .filter(Boolean)
      .slice(0, 3);
    const finalBullets = compacted.length > 0 ? compacted : [''];
    setRawBullets((prev) => ({ ...prev, [i]: finalBullets.join('\n') }));
    updateProject(i, { bullets: finalBullets });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-label-xs font-bold tabular-nums">5</span>
          Projects
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge badge-brand text-label-xs tabular-nums">
            {includedCount} / {projects.length} on PDF
          </span>
          {onSync && (
            <button
              type="button"
              onClick={() => onSync(['projects'])}
              className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface-sunken px-3 py-1.5 text-xs font-ui font-semibold text-ink hover:border-brand hover:text-brand transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {newProjectsCount > 0 ? `Grab ${newProjectsCount} project${newProjectsCount > 1 ? 's' : ''}` : 'Sync from Portfolio & GitHub'}
              </span>
            </button>
          )}
        </div>
      </div>

      <p className="text-xs text-ink-secondary">
        Keep all your projects in the bank and use the <strong>eye toggle</strong> to choose which ones appear on your PDF. MNC recruiters prefer <strong>2–3 strong projects</strong> on a 1-page resume.
      </p>

      {includedCount > 3 && (
        <div className="rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs text-ink">
          <strong>{includedCount} projects included on PDF.</strong> This may spill past 1 page — toggle off lower-priority projects instead of deleting them.
        </div>
      )}

      <p role="status" aria-live="assertive" className="sr-only">
        {reorderNotice}
      </p>

      <div className="space-y-3">
        {projects.map((proj, i) => {
          const isIncluded = proj.included !== false;
          const isOpen = expanded.has(i) || projects.length <= 2;
          const bulletLines = (rawBullets[i] ?? proj.bullets.join('\n'))
            .split('\n')
            .map((b) => b.trim())
            .filter(Boolean);
          const overBulletLimit = bulletLines.length > 3;
          const bulletWordCount = countWords(bulletLines.join(' '));
          const overWordLimit = bulletWordCount > WORD_LIMITS.projectBullets;
          const hasLongBullet = proj.bullets.some((b) => b.length > 140);

          return (
            <div
              key={i}
              onKeyDown={(e) => handleCardKeyDown(e, i)}
              className={`border rounded-xl transition-colors ${
                isIncluded ? 'border-border bg-surface' : 'border-dashed border-edge bg-surface-sunken/50 opacity-80'
              }`}
            >
              {/* Card header (always visible) */}
              <div className="flex flex-wrap items-center gap-2 px-3.5 py-2.5">
                <button
                  type="button"
                  onClick={() => toggleExpanded(i)}
                  className="flex items-center gap-2 text-left min-w-0 flex-1"
                  aria-expanded={isOpen}
                >
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                  )}
                  <span className="text-xs font-ui font-semibold text-ink truncate">
                    {proj.title.trim() || `Project ${i + 1}`}
                  </span>
                  {proj.techStack.length > 0 && !isOpen && (
                    <span className="text-label-xs text-ink-muted truncate hidden sm:inline">
                      · {proj.techStack.slice(0, 3).join(', ')}
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateProject(i, { included: !isIncluded })}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-label-xs font-ui font-semibold border transition-colors ${
                      isIncluded
                        ? 'border-status-approved/40 bg-status-approved/10 text-status-approved'
                        : 'border-edge bg-surface text-ink-muted hover:text-ink'
                    }`}
                    aria-label={isIncluded ? `Hide project ${i + 1} from PDF` : `Include project ${i + 1} on PDF`}
                  >
                    {isIncluded ? <Eye className="w-3 h-3" aria-hidden="true" /> : <EyeOff className="w-3 h-3" aria-hidden="true" />}
                    <span>{isIncluded ? 'On PDF' : 'Hidden'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => moveProject(i, i - 1)}
                    disabled={i === 0}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                    aria-label={`Move project ${i + 1} up`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveProject(i, i + 1)}
                    disabled={i === projects.length - 1}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                    aria-label={`Move project ${i + 1} down`}
                  >
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeProject(i)}
                    className="ml-1 text-xs text-ink-muted hover:text-status-rejected px-1.5 py-1"
                    aria-label={`Remove project ${i + 1}`}
                  >
                    Remove
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-edge/60 space-y-4">
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="space-y-2 md:col-span-2">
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
                        required
                        value={proj.startDate}
                        placeholder="2026-01"
                        onChange={(ev) => updateProject(i, { startDate: ev.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Input
                        label="End date"
                        required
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
                    <div className="flex items-center justify-end gap-2">
                      {hasLongBullet && (
                        <button
                          type="button"
                          onClick={() => shortenProjectBullets(i)}
                          className="inline-flex items-center gap-1 text-label-xs font-semibold text-brand hover:text-brand-hover"
                        >
                          <Minimize2 className="w-3 h-3" aria-hidden="true" />
                          <span>Shorten bullets to 1 line</span>
                        </button>
                      )}
                    </div>
                    <Textarea
                      label="Bullets (1–3)"
                      value={rawBullets[i] ?? proj.bullets.join('\n')}
                      placeholder={'Built a REST API with Fastify and MySQL, handling 500 req/s.\nReduced average query latency by 42% using indexed lookups.'}
                      rows={3}
                      onChange={(ev) => handleBulletsChange(i, ev.target.value)}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-3 text-label-xs font-mono tabular-nums">
                        <span className={overBulletLimit ? 'text-status-rejected font-semibold' : 'text-ink-muted'}>
                          {bulletLines.length}/3 bullets{overBulletLimit ? ' — trim to 3' : ''}
                        </span>
                        <span className={overWordLimit ? 'text-status-rejected font-semibold' : 'text-ink-muted'}>
                          {bulletWordCount}/{WORD_LIMITS.projectBullets} words{overWordLimit ? ' — keep concise' : ''}
                        </span>
                      </div>
                      <span className="text-label-xs text-ink-muted">
                        Tip: Press Enter for a new bullet (Built X using Y, achieving Z).
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={addProject}
          className="text-xs text-brand font-semibold underline underline-offset-4 hover:text-brand-hover"
        >
          + Add another project
        </button>
        <p className="text-label-xs text-ink-muted tabular-nums">
          {projects.length} in bank · {includedCount} selected for PDF
        </p>
      </div>
    </div>
  );
}
