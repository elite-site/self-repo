import React from 'react';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import type { ResumeFormData } from '../../hooks/useResumeBuilder';

const ACHIEVEMENT_TYPES: Array<{ value: ResumeFormData['achievements'][number]['type']; label: string }> = [
  { value: 'certification', label: 'Certification' },
  { value: 'competition', label: 'Competition' },
  { value: 'leadership', label: 'Leadership' },
  { value: 'event', label: 'Event' },
  { value: 'coursework', label: 'Coursework' },
];

interface AchievementItem {
  title: string;
  type: ResumeFormData['achievements'][number]['type'];
  organization: string;
  date: string;
  detail: string;
}

const EMPTY_ITEM: AchievementItem = {
  title: '', type: 'certification', organization: '', date: '', detail: '',
};

interface AchievementsStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
}

export default function AchievementsStep({
  value,
  onChange,
}: AchievementsStepProps) {
  const [items, setItems] = React.useState<AchievementItem[]>(value.achievements);

  React.useEffect(() => {
    setItems(value.achievements);
  }, [value.achievements]);

  const addItem = () => {
    const next = [...items, { ...EMPTY_ITEM }];
    setItems(next);
    onChange({ achievements: next });
  };

  const removeItem = (i: number) => {
    const next = items.filter((_, idx) => idx !== i);
    setItems(next);
    onChange({ achievements: next });
  };

  const updateItem = (i: number, patch: Partial<AchievementItem>) => {
    const next = items.map((it, idx) => (idx === i ? { ...it, ...patch } : it));
    setItems(next);
    onChange({ achievements: next });
  };

  return (
    <div className="space-y-5">
      <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
        <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-[11px] font-bold">7</span>
        Achievements
      </h2>
      <p className="text-xs text-ink-secondary">
        Optional. Certifications, competitions (e.g. CodeChef rating), leadership, events, coursework.
      </p>

      {items.map((item, i) => (
        <div key={i} className="border border-border rounded-xl p-4 space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-ui font-semibold text-ink-secondary">
              Achievement {i + 1}
            </span>
            <button
              type="button"
              onClick={() => removeItem(i)}
              disabled={items.length === 1}
              className="ml-auto text-xs text-ink-muted hover:text-status-rejected"
              aria-label="Remove achievement"
            >
              Remove
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-4">
            <div className="space-y-2 md:col-span-2">
              <Input
                label="Title"
                required
                value={item.title}
                placeholder="e.g. CodeChef 1300 rating"
                onChange={(ev) => updateItem(i, { title: ev.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Select
                id={`achievement-type-${i}`}
                label="Type"
                value={item.type}
                onChange={(ev) => updateItem(i, { type: ev.target.value as any })}
                options={ACHIEVEMENT_TYPES.map((t) => ({ value: t.value, label: t.label }))}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Input
                label="Organization"
                required
                value={item.organization}
                placeholder="e.g. CodeChef / College"
                onChange={(ev) => updateItem(i, { organization: ev.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Input
                label="Date"
                value={item.date}
                placeholder="2026-08"
                onChange={(ev) => updateItem(i, { date: ev.target.value })}
              />
            </div>
          </div>
          <div className="space-y-2 md:col-span-4">
            <Input
              label="Detail"
              value={item.detail}
              placeholder="e.g. Achieved 1300 rating through weekly contests"
              onChange={(ev) => updateItem(i, { detail: ev.target.value })}
            />
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={addItem}
        className="text-xs text-brand font-semibold underline underline-offset-4 hover:text-brand-hover"
      >
        + Add achievement
      </button>
      <p className="text-[10px] text-ink-muted">
        Optional — skip if you have none yet.
      </p>
    </div>
  );
}
