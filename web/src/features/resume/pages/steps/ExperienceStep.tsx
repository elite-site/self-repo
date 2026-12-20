import React from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff } from 'lucide-react';
import { Textarea } from '@/shared/ui/Textarea';
import { Input } from '@/shared/ui/Input';
import type { ResumeFormData } from '../../hooks/useResumeBuilder';
import { countWords, WORD_LIMITS } from '../../utils/resumeInsights';

type ExperienceItem = ResumeFormData['experience'][number];

const EMPTY_ITEM: ExperienceItem = {
  role: '',
  company: '',
  dates: '',
  bullets: [''],
  included: true,
};

interface ExperienceStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
}

export default function ExperienceStep({
  value,
  onChange,
}: ExperienceStepProps) {
  const items = value.experience;
  const [rawBullets, setRawBullets] = React.useState<Record<number, string>>({});
  const [reorderNotice, setReorderNotice] = React.useState('');

  React.useEffect(() => {
    setRawBullets((prev) => {
      const next: Record<number, string> = {};
      items.forEach((it, idx) => {
        if (prev[idx] !== undefined) {
          const prevLines = prev[idx].split('\n').map((s) => s.trim()).filter(Boolean);
          const curLines = it.bullets.map((s) => s.trim()).filter(Boolean);
          if (JSON.stringify(prevLines) === JSON.stringify(curLines)) {
            next[idx] = prev[idx];
            return;
          }
        }
        next[idx] = it.bullets.join('\n');
      });
      return next;
    });
  }, [items]);

  const includedCount = items.filter((it) => it.included !== false).length;

  const commit = (next: ExperienceItem[]) => {
    onChange({ experience: next });
  };

  const addItem = () => {
    commit([...items, { ...EMPTY_ITEM }]);
  };

  const removeItem = (i: number) => {
    setRawBullets({});
    commit(items.filter((_, idx) => idx !== i));
  };

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setRawBullets({});
    const movedTitle = moved.role.trim() || `Experience ${from + 1}`;
    setReorderNotice(`${movedTitle} moved to position ${to + 1} of ${items.length}.`);
    commit(next);
  };

  const handleCardKeyDown = (e: React.KeyboardEvent, i: number) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'ArrowUp' && i > 0) {
      e.preventDefault();
      moveItem(i, i - 1);
    } else if (e.key === 'ArrowDown' && i < items.length - 1) {
      e.preventDefault();
      moveItem(i, i + 1);
    }
  };

  const updateItem = (i: number, patch: Partial<ExperienceItem>) => {
    commit(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  };

  const handleBulletsChange = (i: number, text: string) => {
    setRawBullets((prev) => ({ ...prev, [i]: text }));
    const parsed = text.split('\n').map((b) => b.trim()).filter(Boolean);
    updateItem(i, { bullets: parsed });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-label-xs font-bold tabular-nums">6</span>
          Experience
        </h2>
        {items.length > 0 && (
          <span className="badge badge-brand text-label-xs tabular-nums">
            {includedCount} / {items.length} on PDF
          </span>
        )}
      </div>
      <p className="text-xs text-ink-secondary">
        Optional. Internships, jobs, or freelance — toggle which roles appear on your PDF and reorder them anytime.
      </p>

      <p role="status" aria-live="assertive" className="sr-only">
        {reorderNotice}
      </p>

      <div className="space-y-3">
        {items.map((item, i) => {
          const isIncluded = item.included !== false;
          const bulletLines = (rawBullets[i] ?? item.bullets.join('\n'))
            .split('\n')
            .map((b) => b.trim())
            .filter(Boolean);
          const overBulletLimit = bulletLines.length > 3;
          const bulletWordCount = countWords(bulletLines.join(' '));
          const overWordLimit = bulletWordCount > WORD_LIMITS.experienceBullets;

          return (
            <div
              key={i}
              onKeyDown={(e) => handleCardKeyDown(e, i)}
              className={`border rounded-xl p-4 space-y-4 transition-colors ${
                isIncluded ? 'border-border bg-surface' : 'border-dashed border-edge bg-surface-sunken/50 opacity-80'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-ui font-semibold text-ink-secondary">
                  {item.role.trim() || `Experience ${i + 1}`}
                </span>
                <div className="ml-auto flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateItem(i, { included: !isIncluded })}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-label-xs font-ui font-semibold border transition-colors ${
                      isIncluded
                        ? 'border-status-approved/40 bg-status-approved/10 text-status-approved'
                        : 'border-edge bg-surface text-ink-muted hover:text-ink'
                    }`}
                    aria-label={isIncluded ? `Hide experience ${i + 1} from PDF` : `Include experience ${i + 1} on PDF`}
                  >
                    {isIncluded ? <Eye className="w-3 h-3" aria-hidden="true" /> : <EyeOff className="w-3 h-3" aria-hidden="true" />}
                    <span>{isIncluded ? 'On PDF' : 'Hidden'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(i, i - 1)}
                    disabled={i === 0}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                    aria-label={`Move experience ${i + 1} up`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(i, i + 1)}
                    disabled={i === items.length - 1}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                    aria-label={`Move experience ${i + 1} down`}
                  >
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(i)}
                    className="ml-1 text-xs text-ink-muted hover:text-status-rejected min-h-[36px] px-2"
                    aria-label="Remove experience"
                  >
                    Remove
                  </button>
                </div>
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
                    required
                    value={item.dates}
                    placeholder="Jun 2025 – Present"
                    onChange={(ev) => updateItem(i, { dates: ev.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-2 md:col-span-4">
                <Textarea
                  label="Bullets"
                  value={rawBullets[i] ?? item.bullets.join('\n')}
                  placeholder={'Built a REST API with Fastify and MySQL, handling 500 requests/sec.\nAutomated CI checks, cutting deployment time by 35%.'}
                  rows={2}
                  onChange={(ev) => handleBulletsChange(i, ev.target.value)}
                />
                <div className="flex flex-wrap items-center gap-3 text-label-xs font-mono tabular-nums">
                  <span className={overBulletLimit ? 'text-status-rejected font-semibold' : 'text-ink-muted'}>
                    {bulletLines.length}/3 bullets{overBulletLimit ? ' — trim to 3' : ''}
                  </span>
                  <span className={overWordLimit ? 'text-status-rejected font-semibold' : 'text-ink-muted'}>
                    {bulletWordCount}/{WORD_LIMITS.experienceBullets} words{overWordLimit ? ' — keep concise' : ''}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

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
