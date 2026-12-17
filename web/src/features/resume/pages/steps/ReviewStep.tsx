import { Input } from '@/shared/ui/Input';
import type { ResumeFormData } from '../../hooks/useResumeBuilder';

interface ReviewStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
  goTo?: (step: number) => void;
  missing?: string[];
}

const FIELD_TO_STEP: Record<string, number> = {
  fullName: 1, rollNumber: 1, collegeEmail: 1, phone: 1, city: 1,
  skills: 4, projects: 5,
};

const FIELD_LABEL: Record<string, string> = {
  fullName: 'Full name', rollNumber: 'Roll number', collegeEmail: 'Email',
  phone: 'Phone', city: 'City', skills: 'Skills (add at least 3)',
  projects: 'Add at least one project',
};

const skillCount = (d: ResumeFormData) =>
  d.skills.languages.length +
  d.skills.web.length +
  d.skills.databases.length +
  d.skills.tools.length +
  d.skills.ai.length +
  d.skills.other.length;

export default function ReviewStep({
  value,
  onChange,
  goTo,
  missing,
}: ReviewStepProps) {
  const p = value.personal;
  const e = value.education;
  const skills = skillCount(value);

  return (
    <div className="space-y-5">
      <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
        <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-label-xs font-bold tabular-nums">8</span>
        Review & template
      </h2>
      <p className="text-xs text-ink-secondary">
        Preview what will appear on the PDF, pick a template, then generate.
      </p>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="p-3 rounded-xl border border-border bg-surface/40">
          <p className="text-label-xs text-ink-muted uppercase tracking-wider mb-1">Name</p>
          <p className="font-body text-sm text-ink">{p.fullName || '—'}</p>
        </div>
        <div className="p-3 rounded-xl border border-border bg-surface/40">
          <p className="text-label-xs text-ink-muted uppercase tracking-wider mb-1">College</p>
          <p className="font-body text-sm text-ink">{e.college || '—'}</p>
        </div>
        <div className="p-3 rounded-xl border border-border bg-surface/40">
          <p className="text-label-xs text-ink-muted uppercase tracking-wider mb-1">Skills</p>
          <p className="font-body text-sm text-ink">{skills} added</p>
        </div>
        <div className="p-3 rounded-xl border border-border bg-surface/40">
          <p className="text-label-xs text-ink-muted uppercase tracking-wider mb-1">Projects</p>
          <p className="font-body text-sm text-ink">{value.projects.length}</p>
        </div>
      </div>

      {(missing ?? []).length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-ui font-semibold text-status-rejected flex items-center gap-1">
            ⚠ Fix before generating:
          </p>
          {(missing ?? []).map((field) => (
            <button
              key={field}
              type="button"
              onClick={() => goTo?.(FIELD_TO_STEP[field] ?? 8)}
              className="text-xs text-brand flex items-center justify-between underline underline-offset-4 hover:text-brand-hover"
            >
              <span>{FIELD_LABEL[field] ?? field}</span>
              <span>Fix →</span>
            </button>
          ))}
        </div>
      )}

      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Input
            label="Template"
            value={value.template}
            onChange={(ev) => onChange({ template: ev.target.value })}
            readOnly
            className="bg-transparent border-0 p-0 text-sm text-ink w-32"
          />
          <span className="text-label-xs text-ink-muted">ATS-friendly single column (more coming soon)</span>
        </div>
      </div>

      <div className="mt-2 p-3 rounded-xl border border-brand/20 bg-brand/5">
        <p className="text-xs font-ui font-semibold text-brand mb-1">
          Ready to generate
        </p>
        <p className="text-xs text-ink-secondary">
          Click <strong>Generate PDF</strong> above. Your drafts are saved. After generation, you can choose to use it as your official showcase resume or just keep the emailed copy.
        </p>
      </div>
    </div>
  );
}
