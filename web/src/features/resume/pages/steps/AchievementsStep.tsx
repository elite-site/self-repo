import React from 'react';
import { Award, Minimize2, RefreshCw } from 'lucide-react';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import type { ResumeAchievementItem, ResumeFormData, ResumeSyncScope } from '../../types';
import { shortenToOneLine } from '../../utils/shortenDescription';

const ACHIEVEMENT_TYPES: Array<{ value: ResumeAchievementItem['type']; label: string }> = [
  { value: 'certification', label: 'Certification' },
  { value: 'competition', label: 'Competition' },
  { value: 'leadership', label: 'Leadership' },
  { value: 'event', label: 'Event' },
  { value: 'coursework', label: 'Coursework' },
];

const EMPTY_ITEM: ResumeAchievementItem = {
  title: '', type: 'certification', organization: '', date: '', detail: '',
};

interface AchievementsStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
  onSync?: (scopes?: ResumeSyncScope[]) => void;
  newAchievementsCount?: number;
  portfolioCounts?: { achievementsCount: number; certificatesCount: number };
}

export default function AchievementsStep({
  value,
  onChange,
  onSync,
  newAchievementsCount = 0,
  portfolioCounts,
}: AchievementsStepProps) {
  const [items, setItems] = React.useState<ResumeAchievementItem[]>(value.achievements);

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

  const updateItem = (i: number, patch: Partial<ResumeAchievementItem>) => {
    const next = items.map((it, idx) => (idx === i ? { ...it, ...patch } : it));
    setItems(next);
    onChange({ achievements: next });
  };

  const totalPortfolio =
    (portfolioCounts?.achievementsCount ?? 0) + (portfolioCounts?.certificatesCount ?? 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-label-xs font-bold tabular-nums">7</span>
          Achievements & Certifications
        </h2>
        {onSync && (
          <button
            type="button"
            onClick={() => onSync(['achievements'])}
            className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface-sunken px-3 py-1.5 text-xs font-ui font-semibold text-ink hover:border-brand hover:text-brand transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {newAchievementsCount > 0
                ? `Grab ${newAchievementsCount} from Portfolio`
                : 'Sync Achievements & Certificates'}
            </span>
          </button>
        )}
      </div>

      <p className="text-xs text-ink-secondary">
        Optional. Automatically includes your portfolio achievements and certificates with one-line descriptions.
      </p>

      {totalPortfolio > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/20 bg-brand/5 px-3.5 py-2.5 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-2">
            <Award className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <span>
              Found <strong className="text-ink">{portfolioCounts?.achievementsCount ?? 0}</strong> achievement(s) and{' '}
              <strong className="text-ink">{portfolioCounts?.certificatesCount ?? 0}</strong> certificate(s) in your portfolio.
            </span>
          </span>
          {onSync && newAchievementsCount > 0 && (
            <button
              type="button"
              onClick={() => onSync(['achievements'])}
              className="font-semibold text-brand underline underline-offset-4 hover:text-brand-hover"
            >
              Grab {newAchievementsCount} missing
            </button>
          )}
        </div>
      )}

      {items.map((item, i) => {
        const canShorten = item.detail.length > 140 || /\r?\n/.test(item.detail);
        return (
          <div key={item.sourceKey ?? i} className="border border-border rounded-xl p-4 space-y-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-ui font-semibold text-ink-secondary">
                Item {i + 1}
              </span>
              {item.sourceKey && (
                <span className="badge badge-brand text-label-xs">
                  {item.sourceKey.startsWith('certificate:') ? 'From Certificate' : 'From Achievement'}
                </span>
              )}
              <button
                type="button"
                onClick={() => removeItem(i)}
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
                  placeholder="e.g. AWS Certified Cloud Practitioner"
                  onChange={(ev) => updateItem(i, { title: ev.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Select
                  id={`achievement-type-${i}`}
                  label="Type"
                  value={item.type}
                  onChange={(ev) => updateItem(i, { type: ev.target.value as ResumeAchievementItem['type'] })}
                  options={ACHIEVEMENT_TYPES.map((t) => ({ value: t.value, label: t.label }))}
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Input
                  label="Organization"
                  required
                  value={item.organization}
                  placeholder="e.g. Amazon Web Services / CodeChef"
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
              <div className="flex items-center justify-between gap-2">
                <span className="text-label-xs font-ui tabular-nums text-ink-muted">
                  One-line summary ({item.detail.length}/140)
                </span>
                {canShorten && (
                  <button
                    type="button"
                    onClick={() => updateItem(i, { detail: shortenToOneLine(item.detail, 140) })}
                    className="inline-flex items-center gap-1 text-label-xs font-semibold text-brand hover:text-brand-hover"
                  >
                    <Minimize2 className="w-3 h-3" aria-hidden="true" />
                    <span>Shorten to 1 line</span>
                  </button>
                )}
              </div>
              <Input
                label="Detail (one line)"
                value={item.detail}
                placeholder="e.g. Achieved 1300 rating through weekly contests"
                onChange={(ev) => updateItem(i, { detail: ev.target.value })}
              />
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={addItem}
        className="text-xs text-brand font-semibold underline underline-offset-4 hover:text-brand-hover"
      >
        + Add achievement or certificate
      </button>
      <p className="text-label-xs text-ink-muted">
        Optional — skip if you have none yet.
      </p>
    </div>
  );
}
