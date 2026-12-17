import React from 'react';
import { RefreshCw } from 'lucide-react';
import { Textarea } from '@/shared/ui/Textarea';
import type { ResumeFormData, ResumeSyncScope } from '../../types';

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

function buildCsvMap(skills: ResumeFormData['skills']): Record<string, string> {
  return GROUPS.reduce((acc, g) => ({ ...acc, [g.key]: toCsv(skills[g.key] ?? []) }), {});
}

interface SkillsStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
  onSync?: (scopes?: ResumeSyncScope[]) => void;
  newSkillsCount?: number;
}

export default function SkillsStep({
  value,
  onChange,
  onSync,
  newSkillsCount = 0,
}: SkillsStepProps) {
  const skills = value.skills;
  const [csv, setCsv] = React.useState<Record<string, string>>(() => buildCsvMap(skills));

  // Sync local CSV inputs only when value.skills changes externally (e.g. auto-grab or Sync button).
  const serializedSkills = JSON.stringify(skills);
  const lastSerializedRef = React.useRef(serializedSkills);
  React.useEffect(() => {
    if (serializedSkills !== lastSerializedRef.current) {
      lastSerializedRef.current = serializedSkills;
      setCsv(buildCsvMap(skills));
    }
  }, [serializedSkills, skills]);

  const handleGroupChange = (key: keyof ResumeFormData['skills'], nextCsv: string) => {
    const updatedCsv = { ...csv, [key]: nextCsv };
    setCsv(updatedCsv);
    const nextSkills = GROUPS.reduce(
      (acc, g) => ({ ...acc, [g.key]: toArray(updatedCsv[g.key] ?? '') }),
      {} as ResumeFormData['skills'],
    );
    lastSerializedRef.current = JSON.stringify(nextSkills);
    onChange({ skills: nextSkills });
  };

  const total = Object.values(csv).flatMap((s) => toArray(s)).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-label-xs font-bold tabular-nums">4</span>
          Skills
        </h2>
        {onSync && (
          <button
            type="button"
            onClick={() => onSync(['skills'])}
            className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface-sunken px-3 py-1.5 text-xs font-ui font-semibold text-ink hover:border-brand hover:text-brand transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {newSkillsCount > 0 ? `Grab ${newSkillsCount} skill${newSkillsCount > 1 ? 's' : ''}` : 'Sync from Profile & GitHub'}
            </span>
          </button>
        )}
      </div>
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
                onChange={(ev) => handleGroupChange(g.key, ev.target.value)}
              />
              <div className="flex flex-wrap gap-1.5">
                {current.map((skill, i) => (
                  <span
                    key={i}
                    className="text-label-xs px-2 py-1 rounded border border-border bg-surface/50 text-ink-secondary"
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
          {total < 3 ? `Need ${3 - total} more skill(s) to generate.` : 'Enough skills to generate.'}
        </span>
      </div>
    </div>
  );
}
