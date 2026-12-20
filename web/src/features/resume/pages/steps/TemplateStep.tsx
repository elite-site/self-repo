import { ArrowRight, CheckCircle2, FileText, Sparkles } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import type { ResumeFormData, ResumeSectionOrder } from '../../types';
import { TEMPLATE_SPECS } from '../../utils/resumeInsights';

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

interface TemplateStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
  onContinue: () => void;
}

export default function TemplateStep({
  value,
  onChange,
  onContinue,
}: TemplateStepProps) {
  const activeSpec =
    TEMPLATE_SPECS[value.template as keyof typeof TEMPLATE_SPECS] ?? TEMPLATE_SPECS['apex-1'];
  const sectionOrder: ResumeSectionOrder = value.sectionOrder ?? 'fresher';

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-label-xs font-bold">
            ★
          </span>
          Choose your template first
        </h2>
        <p className="text-xs text-ink-secondary">
          Pick a layout below — we’ll automatically show only the fields, photo option, and word limits that match your template.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {TEMPLATE_OPTIONS.map((tpl) => {
          const active = value.template === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onChange({ template: tpl.id })}
              aria-pressed={active}
              className={`p-3.5 rounded-xl border text-left transition-colors space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring ${
                active
                  ? 'border-brand bg-brand/5 ring-1 ring-brand/30'
                  : 'border-border bg-surface hover:border-brand/40'
              }`}
            >
              <div className="aspect-[3/4] w-full overflow-hidden rounded-lg border border-edge bg-surface-sunken">
                {tpl.previewImage ? (
                  <img
                    src={tpl.previewImage}
                    alt={`${tpl.name} template preview`}
                    loading="lazy"
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div
                    className="h-full w-full p-3 flex flex-col gap-2 bg-white text-neutral-800"
                    aria-hidden="true"
                  >
                    <div className="h-2.5 w-2/3 mx-auto rounded-sm bg-neutral-800" />
                    <div className="h-1.5 w-1/2 mx-auto rounded-sm bg-neutral-400" />
                    <div className="h-px w-full bg-neutral-300 mt-1" />
                    <div className="h-1.5 w-1/3 rounded-sm bg-neutral-700" />
                    <div className="h-1 w-full rounded-sm bg-neutral-200" />
                    <div className="h-1 w-5/6 rounded-sm bg-neutral-200" />
                    <div className="h-px w-full bg-neutral-300 mt-1" />
                    <div className="h-1.5 w-1/3 rounded-sm bg-neutral-700" />
                    <div className="h-1 w-full rounded-sm bg-neutral-200" />
                    <div className="h-1 w-4/5 rounded-sm bg-neutral-200" />
                    <div className="h-1 w-11/12 rounded-sm bg-neutral-200" />
                  </div>
                )}
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-ui font-bold text-ink">
                  {tpl.id === 'apex-1' ? (
                    <Sparkles className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                  )}
                  <span>{tpl.name}</span>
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
                {tpl.wordLimit} words · {tpl.atsSafe ? 'ATS-safe' : 'Direct send'} · {tpl.supportsPhoto ? 'Photo supported' : 'No photo'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Section order */}
      <div className="space-y-2">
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
                className={`p-3 rounded-xl border text-left transition-colors space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring ${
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

      {/* What this template will ask for */}
      <div className="rounded-xl border border-brand/20 bg-brand/5 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 text-xs text-ink-secondary min-w-[220px] flex-1">
          <p className="font-ui font-semibold text-ink">
            Questions unlocked for <span className="text-brand">{activeSpec.name}</span>
          </p>
          <p className="text-label-xs">
            Contact details{activeSpec.supportsPhoto ? ' + Optional Profile Photo' : ' (photo hidden for ATS safety)'} · Summary · Education · Skills (min. 3) · Projects (rec. 2–3) · Experience · Achievements · Target budget: <strong>{activeSpec.wordLimit} words</strong>.
          </p>
        </div>
        <Button type="button" onClick={onContinue} className="min-h-[44px] px-5 text-xs shrink-0">
          Start with {activeSpec.name}
          <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
