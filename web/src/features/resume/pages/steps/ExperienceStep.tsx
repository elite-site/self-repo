import React from 'react';
import { Textarea } from '@/shared/ui/Textarea';
import { Input } from '@/shared/ui/Input';
import type { ResumeFormData } from '../../hooks/useResumeBuilder';

interface ExperienceItem {
  role: string;
  company: string;
  dates: string;
  bullets: string[];
}

const EMPTY_ITEM: ExperienceItem = {
  role: '', company: '', dates: '', bullets: [''],
};

interface ExperienceStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
}

export default function ExperienceStep({
  value,
  onChange,
}: ExperienceStepProps) {
  const [items, setItems] = React.useState<ExperienceItem[]>(value.experience);

  React.useEffect(() => {
    setItems(value.experience);
  }, [value.experience]);

  const addItem = () => {
    const next = [...items, { ...EMPTY_ITEM }];
    setItems(next);
    onChange({ experience: next });
  };

  const removeItem = (i: number) => {
    const next = items.filter((_, idx) => idx !== i);
    setItems(next);
    onChange({ experience: next });
  };

  const updateItem = (i: number, patch: Partial<ExperienceItem>) => {
    const next = items.map((it, idx) => (idx === i ? { ...it, ...patch } : it));
    setItems(next);
    onChange({ experience: next });
  };

  const updateBullets = (i: number, bullets: string[]) => {
    const next = items.map((it, idx) => (idx === i ? { ...it, bullets } : it));
    setItems(next);
    onChange({ experience: next });
  };

  return (
    <div className="space-y-5">
      <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
        <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-label-xs font-bold tabular-nums">6</span>
        Experience
      </h2>
      <p className="text-xs text-ink-secondary">
        Optional. Internships, jobs or freelance — role, company, dates, bullets.
      </p>

      {items.map((item, i) => (
        <div key={i} className="border border-border rounded-xl p-4 space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-ui font-semibold text-ink-secondary">
              Experience {i + 1}
            </span>
            <button
              type="button"
              onClick={() => removeItem(i)}
              disabled={items.length === 1}
              className="ml-auto text-xs text-ink-muted hover:text-status-rejected"
              aria-label="Remove experience"
            >
              Remove
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-4">
            <div className="space-y-2 md:col-span-2">
              <Input
                label="Role"
                required
                value={item.role}
                placeholder="e.g. Software Engineering Intern"
                onChange={(ev) => updateItem(i, { role: ev.target.value })}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Input
                label="Company"
                required
                value={item.company}
                placeholder="e.g. TechCorp"
                onChange={(ev) => updateItem(i, { company: ev.target.value })}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Input
                label="Dates"
                value={item.dates}
                placeholder="Jun 2025 – Present"
                onChange={(ev) => updateItem(i, { dates: ev.target.value })}
              />
            </div>
          </div>
          <div className="space-y-2 md:col-span-4">
            <Textarea
              label="Bullets"
              value={item.bullets.join('\n')}
              placeholder="Built a REST API with Fastify and MySQL, handling 500 requests/sec."
              rows={2}
              onChange={(ev) =>
                updateBullets(
                  i,
                  ev.target.value.split('\n').map((b) => b.trim()).filter(Boolean),
                )
              }
            />
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={addItem}
        className="text-xs text-brand font-semibold underline underline-offset-4 hover:text-brand-hover"
      >
        + Add experience
      </button>
      <p className="text-label-xs text-ink-muted">
        Optional — skip if you have none yet.
      </p>
    </div>
  );
}
