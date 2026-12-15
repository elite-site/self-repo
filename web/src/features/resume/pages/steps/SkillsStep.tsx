import React from 'react';
import { Textarea } from '@/shared/ui/Textarea';
import type { ResumeFormData } from '../../hooks/useResumeBuilder';

const GROUPS: Array<{ key: keyof ResumeFormData['skills']; label: string; example: string }> = [
  { key: 'languages', label: 'Languages', example: 'C++, Python, Java, JavaScript, TypeScript, SQL' },
  { key: 'web', label: 'Web', example: 'React, Node.js, Fastify, HTML, CSS' },
  { key: 'databases', label: 'Databases', example: 'MySQL, Prisma, SQLite' },
  { key: 'tools', label: 'Tools', example: 'Linux, Git, GitHub, CMake, Qt/QML' },
  { key: 'ai', label: 'AI', example: 'Ollama, Whisper, local AI workflows' },
  { key: 'other', label: 'Other', example: 'Playwright, Vitest, modular architecture' },
];

function toCsv(arr: string[]): string {
  return arr.filter(Boolean).join(', ');
}

function toArray(csv: string): string[] {
  return csv.split(',').map((s) => s.trim()).filter(Boolean);
}

interface SkillsStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
}

export default function SkillsStep({
  value,
  onChange,
}: SkillsStepProps) {
  const skills = value.skills;
  const [csv, setCsv] = React.useState<Record<string, string>>(
    GROUPS.reduce((acc, g) => ({ ...acc, [g.key]: toCsv(skills[g.key]) }), {}),
  );

  // Persist comma entries back to the form data so autosave captures them.
  React.useEffect(() => {
    const nextSkills = GROUPS.reduce(
      (acc, g) => ({ ...acc, [g.key]: toArray(csv[g.key] ?? '') }),
      {} as ResumeFormData['skills'],
    );
    onChange({ skills: nextSkills });
  }, [csv, onChange]);

  const total = Object.values(csv).flatMap((s) => toArray(s)).length;

  return (
    <div className="space-y-5">
      <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
        <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-[11px] font-bold">4</span>
        Skills
      </h2>
      <p className="text-xs text-ink-secondary">
        Grouped chips. Pick at least {total < 3 ? 3 : total} skill total across the groups.
      </p>

      <div className="space-y-4">
        {GROUPS.map((g) => {
          const current = toArray(csv[g.key] ?? '');
          return (
            <div key={g.key} className="space-y-2">
              <Textarea
                label={g.label}
                value={csv[g.key] ?? ''}
                placeholder={g.example}
                rows={2}
                onChange={(ev) =>
                  setCsv((prev) => ({ ...prev, [g.key]: ev.target.value }))
                }
              />
              <div className="flex flex-wrap gap-1.5">
                {current.map((skill, i) => (
                  <span
                    key={i}
                    className="text-[10px] px-2 py-1 rounded border border-border bg-surface/50 text-ink-secondary"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="text-xs text-ink-muted">
        On save, each comma-separated entry becomes a skill chip.{' '}
        <span className="font-semibold text-ink">
          {total < 3 ? `Need {3 - total} more skill(s) to generate.` : 'Enough skills to generate.'}
        </span>
      </div>
    </div>
  );
}
