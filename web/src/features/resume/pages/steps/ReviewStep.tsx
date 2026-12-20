import { CheckCircle2, FileText, Sparkles } from 'lucide-react';
import type { ResumeFormData, ResumeSectionOrder } from '../../types';
import { estimateResumePages, TEMPLATE_SPECS, WORD_LIMITS, countWords } from '../../utils/resumeInsights';

interface ReviewStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
  goTo?: (step: number) => void;
  missing?: string[];
}

const FIELD_TO_STEP: Record<string, number> = {
  fullName: 1,
  rollNumber: 1,
  collegeEmail: 1,
  phone: 1,
  city: 1,
  links: 1,
  education: 3,
  skills: 4,
  projects: 5,
};

const FIELD_LABEL: Record<string, string> = {
  fullName: 'Full name',
  rollNumber: 'Roll number',
  collegeEmail: 'Email',
  phone: 'Phone',
  city: 'City',
  links: 'Check profile links (must start with http:// or https://)',
  education: 'Complete education details (degree, college, 4-digit years, semester & CGPA)',
  skills: 'Skills (add at least 3)',
  projects: 'Include at least one project, experience, or achievement',
};

const TEMPLATE_OPTIONS = Object.values(TEMPLATE_SPECS);

const ORDER_OPTIONS: Array<{
  id: ResumeSectionOrder;
  label: string;
  flow: string;
}> = [
  {
    id: 'fresher',
    label: 'Fresher / Student',
    flow: 'Education → Skills → Projects → Experience → Certifications',
  },
  {
    id: 'experienced',
    label: 'Experience First',
    flow: 'Summary → Skills → Experience → Projects → Education',
  },
];

export default function ReviewStep({
  value,
  onChange,
  goTo,
  missing,
}: ReviewStepProps) {
  const p = value.personal;
  const e = value.education;
  const estimate = estimateResumePages(value);
  const sectionOrder: ResumeSectionOrder = value.sectionOrder ?? 'fresher';
  const hiddenProjects = value.projects.length - estimate.includedProjects;
  const hiddenExperience = value.experience.length - estimate.includedExperience;
  const hiddenAchievements = value.achievements.length - estimate.includedAchievements;

  const pageBadgeClass =
    estimate.status === 'fit'
      ? 'badge-approved'
      : estimate.status === 'tight'
        ? 'badge-pending'
        : 'badge-rejected';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-label-xs font-bold tabular-nums">8</span>
          Review & template
        </h2>
        <span className={`badge ${pageBadgeClass} text-label-xs tabular-nums`}>
          {estimate.label}
        </span>
      </div>
      <p className="text-xs text-ink-secondary">
        Confirm which items are included on your PDF, choose a template and section order, then generate.
      </p>

      {/* Selective summary grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="p-3 rounded-xl border border-border bg-surface/40">
          <p className="text-label-xs text-ink-muted uppercase tracking-wider mb-1">Header</p>
          <p className="font-body text-sm text-ink truncate">{p.fullName || '—'}</p>
          <p className="text-label-xs text-ink-muted truncate">{e.college || '—'}</p>
        </div>
        <button
          type="button"
          onClick={() => goTo?.(4)}
          className="p-3 rounded-xl border border-border bg-surface/40 text-left hover:border-brand/50 transition-colors"
        >
          <p className="text-label-xs text-ink-muted uppercase tracking-wider mb-1">Skills</p>
          <p className="font-body text-sm text-ink tabular-nums">{estimate.totalSkills} grouped</p>
        </button>
        <button
          type="button"
          onClick={() => goTo?.(5)}
          className="p-3 rounded-xl border border-border bg-surface/40 text-left hover:border-brand/50 transition-colors"
        >
          <p className="text-label-xs text-ink-muted uppercase tracking-wider mb-1">Projects</p>
          <p className="font-body text-sm text-ink tabular-nums">
            {estimate.includedProjects} on PDF
            {hiddenProjects > 0 ? ` · ${hiddenProjects} hidden` : ''}
          </p>
        </button>
        <button
          type="button"
          onClick={() => goTo?.(6)}
          className="p-3 rounded-xl border border-border bg-surface/40 text-left hover:border-brand/50 transition-colors"
        >
          <p className="text-label-xs text-ink-muted uppercase tracking-wider mb-1">Experience</p>
          <p className="font-body text-sm text-ink tabular-nums">
            {estimate.includedExperience} on PDF
            {hiddenExperience > 0 ? ` · ${hiddenExperience} hidden` : ''}
          </p>
        </button>
        <button
          type="button"
          onClick={() => goTo?.(7)}
          className="p-3 rounded-xl border border-border bg-surface/40 text-left hover:border-brand/50 transition-colors"
        >
          <p className="text-label-xs text-ink-muted uppercase tracking-wider mb-1">Achievements</p>
          <p className="font-body text-sm text-ink tabular-nums">
            {estimate.includedAchievements} on PDF
            {hiddenAchievements > 0 ? ` · ${hiddenAchievements} hidden` : ''}
          </p>
        </button>
      </div>

      {(missing ?? []).length > 0 && (
        <div className="p-3.5 rounded-xl border border-status-rejected/40 bg-status-bg-rejected/50 space-y-2">
          <p className="text-xs font-ui font-semibold text-status-rejected">
            Fix before generating:
          </p>
          <div className="flex flex-col gap-1.5">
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
        </div>
      )}

      {/* Template selector */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-ui text-label-sm font-semibold text-ink">
            Template ({TEMPLATE_OPTIONS.length} available)
          </p>
          <span className="text-label-xs text-ink-muted">
            Single-column templates are safest for MNC ATS parsers
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {TEMPLATE_OPTIONS.map((tpl) => {
            const active = value.template === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onChange({ template: tpl.id })}
                aria-pressed={active}
                className={`p-3.5 rounded-xl border text-left transition-colors space-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring ${
                  active
                    ? 'border-brand bg-brand/5'
                    : 'border-border bg-surface hover:border-brand/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-14 aspect-[3/4] shrink-0 overflow-hidden rounded-md border border-edge bg-surface-sunken">
                    {tpl.previewImage ? (
                      <img
                        src={tpl.previewImage}
                        alt={`${tpl.name} preview`}
                        loading="lazy"
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="h-full w-full p-1.5 flex flex-col gap-1 bg-white" aria-hidden="true">
                        <div className="h-1.5 w-2/3 mx-auto rounded-sm bg-neutral-800" />
                        <div className="h-px w-full bg-neutral-300" />
                        <div className="h-1 w-full rounded-sm bg-neutral-200" />
                        <div className="h-1 w-4/5 rounded-sm bg-neutral-200" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-ui font-bold text-ink truncate">
                        {tpl.id === 'apex-1' ? (
                          <Sparkles className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
                        ) : (
                          <FileText className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{tpl.name}</span>
                      </span>
                      <span
                        className={`badge text-label-xs shrink-0 ${
                          active ? 'badge-approved' : tpl.atsSafe ? 'badge-brand' : 'badge-pending'
                        }`}
                      >
                        {active ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> Selected
                          </span>
                        ) : (
                          tpl.badge
                        )}
                      </span>
                    </div>
                    <p className="text-label-xs text-ink-secondary leading-relaxed">
                      {tpl.description}
                    </p>
                    <p className="text-label-xs font-mono tabular-nums text-ink-muted">
                      Budget: {tpl.wordLimit} words · {tpl.atsSafe ? 'ATS-safe' : 'Direct send'} · {tpl.supportsPhoto ? 'Photo OK' : 'No photo'}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        {value.personal.includePhoto && !(TEMPLATE_SPECS[value.template as keyof typeof TEMPLATE_SPECS]?.supportsPhoto) && (
          <p className="text-label-xs text-warning font-ui">
            Profile photo is enabled, but this template stays photo-free for ATS safety. Switch to Classic CV, Modern, Two Column, or Sidebar to include your photo.
          </p>
        )}
      </div>

      {/* Required-fields & length cross-check */}
      <div className="p-3.5 rounded-xl border border-edge bg-surface-sunken/60 space-y-2 text-xs">
        <p className="font-ui font-semibold text-ink">Length & required-field cross-check</p>
        <div className="grid gap-1.5 sm:grid-cols-2 text-label-xs font-mono tabular-nums text-ink-secondary">
          <span>Summary: {countWords(value.summary.careerObjective)}/{WORD_LIMITS.summary} words</span>
          <span>Total resume: {estimate.totalWords}/{estimate.wordLimit} words</span>
          <span>Projects on PDF: {estimate.includedProjects} (rec. 2–3)</span>
          <span>Skills: {estimate.totalSkills} (min. 3)</span>
        </div>
      </div>

      {/* Section order selector */}
      <div className="space-y-2.5">
        <p className="font-ui text-label-sm font-semibold text-ink">Section order</p>
        <div className="grid gap-3 md:grid-cols-2">
          {ORDER_OPTIONS.map((opt) => {
            const active = sectionOrder === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ sectionOrder: opt.id })}
                aria-pressed={active}
                className={`p-3 rounded-xl border text-left transition-colors space-y-1 ${
                  active
                    ? 'border-brand bg-brand/5'
                    : 'border-border bg-surface hover:border-brand/40'
                }`}
              >
                <p className="text-xs font-ui font-bold text-ink">{opt.label}</p>
                <p className="text-label-xs text-ink-secondary">{opt.flow}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-3 rounded-xl border border-brand/20 bg-brand/5">
        <p className="text-xs font-ui font-semibold text-brand mb-1">
          Ready to generate
        </p>
        <p className="text-xs text-ink-secondary">
          Click <strong>Generate PDF</strong> in the pinned bar below. Hidden items stay safely in your draft bank for future resumes.
        </p>
      </div>
    </div>
  );
}
