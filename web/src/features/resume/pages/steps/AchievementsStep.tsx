import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Minimize2,
  RefreshCw,
} from 'lucide-react';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import type { ResumeAchievementItem, ResumeFormData, ResumeSyncScope } from '../../types';
import { shortenToOneLine } from '../../utils/shortenDescription';
import { countWords, WORD_LIMITS } from '../../utils/resumeInsights';

const ACHIEVEMENT_TYPES: Array<{ value: ResumeAchievementItem['type']; label: string }> = [
  { value: 'certification', label: 'Certification' },
  { value: 'competition', label: 'Competition' },
  { value: 'leadership', label: 'Leadership' },
  { value: 'event', label: 'Event' },
  { value: 'coursework', label: 'Coursework' },
];

const EMPTY_ITEM: ResumeAchievementItem = {
  title: '',
  type: 'certification',
  organization: '',
  date: '',
  detail: '',
  included: true,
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
  const items = value.achievements;
  const [expanded, setExpanded] = React.useState<Set<number>>(() => {
    const initial = new Set<number>();
    const count = Math.min(4, items.length);
    for (let i = 0; i < count; i += 1) initial.add(i);
    return initial;
  });
  const [reorderNotice, setReorderNotice] = React.useState('');

  const includedCount = items.filter((it) => it.included !== false).length;

  const commit = (next: ResumeAchievementItem[]) => {
    onChange({ achievements: next });
  };

  const addItem = () => {
    const next = [...items, { ...EMPTY_ITEM }];
    setExpanded((prev) => new Set(prev).add(next.length - 1));
    commit(next);
  };

  const removeItem = (i: number) => {
    const next = items.filter((_, idx) => idx !== i);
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

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setExpanded((prev) => {
      const updated = new Set<number>();
      prev.forEach((idx) => {
        if (idx === from) updated.add(to);
        else if (idx === to) updated.add(from);
        else updated.add(idx);
      });
      return updated;
    });
    const movedTitle = moved.title.trim() || `Item ${from + 1}`;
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

  const toggleExpanded = (i: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const updateItem = (i: number, patch: Partial<ResumeAchievementItem>) => {
    commit(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  };

  const totalPortfolio =
    (portfolioCounts?.achievementsCount ?? 0) + (portfolioCounts?.certificatesCount ?? 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-label-xs font-bold tabular-nums">7</span>
          Achievements & Certifications
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {items.length > 0 && (
            <span className="badge badge-brand text-label-xs tabular-nums">
              {includedCount} / {items.length} on PDF
            </span>
          )}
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
      </div>

      <p className="text-xs text-ink-secondary">
        Optional. Toggle which achievements and certificates appear on your PDF without deleting them from your profile.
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

      <p role="status" aria-live="assertive" className="sr-only">
        {reorderNotice}
      </p>

      <div className="space-y-3">
        {items.map((item, i) => {
          const isIncluded = item.included !== false;
          const isOpen = expanded.has(i) || items.length <= 3;
          const canShorten = item.detail.length > 140 || /\r?\n/.test(item.detail);

          return (
            <div
              key={item.sourceKey ?? i}
              onKeyDown={(e) => handleCardKeyDown(e, i)}
              className={`border rounded-xl transition-colors ${
                isIncluded ? 'border-border bg-surface' : 'border-dashed border-edge bg-surface-sunken/50 opacity-80'
              }`}
            >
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
                    {item.title.trim() || `Item ${i + 1}`}
                  </span>
                  {item.sourceKey && (
                    <span className="badge badge-brand text-label-xs hidden sm:inline-flex shrink-0">
                      {item.sourceKey.startsWith('certificate:') ? 'Certificate' : 'Achievement'}
                    </span>
                  )}
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateItem(i, { included: !isIncluded })}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-label-xs font-ui font-semibold border transition-colors ${
                      isIncluded
                        ? 'border-status-approved/40 bg-status-approved/10 text-status-approved'
                        : 'border-edge bg-surface text-ink-muted hover:text-ink'
                    }`}
                    aria-label={isIncluded ? `Hide item ${i + 1} from PDF` : `Include item ${i + 1} on PDF`}
                  >
                    {isIncluded ? <Eye className="w-3 h-3" aria-hidden="true" /> : <EyeOff className="w-3 h-3" aria-hidden="true" />}
                    <span>{isIncluded ? 'On PDF' : 'Hidden'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(i, i - 1)}
                    disabled={i === 0}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                    aria-label={`Move item ${i + 1} up`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(i, i + 1)}
                    disabled={i === items.length - 1}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                    aria-label={`Move item ${i + 1} down`}
                  >
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(i)}
                    className="ml-1 text-xs text-ink-muted hover:text-status-rejected px-1.5 py-1"
                    aria-label="Remove achievement"
                  >
                    Remove
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-edge/60 space-y-4">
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
                        required
                        value={item.date}
                        placeholder="2026-08"
                        onChange={(ev) => updateItem(i, { date: ev.target.value })}
                      />
                    </div>
                  </div>
                  <div className="space-y-2 md:col-span-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-label-xs font-mono tabular-nums ${countWords(item.detail) > WORD_LIMITS.achievementDetail ? 'text-status-rejected font-semibold' : 'text-ink-muted'}`}>
                        {countWords(item.detail)}/{WORD_LIMITS.achievementDetail} words · {item.detail.length}/140 chars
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
              )}
            </div>
          );
        })}
      </div>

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
