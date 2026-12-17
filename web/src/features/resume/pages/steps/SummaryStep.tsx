import { Textarea } from '@/shared/ui/Textarea';
import type { ResumeFormData } from '../../hooks/useResumeBuilder';

interface SummaryStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
}

export default function SummaryStep({
  value,
  onChange,
}: SummaryStepProps) {
  const s = value.summary;
  return (
    <div className="space-y-5">
      <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
        <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-label-xs font-bold tabular-nums">2</span>
        Career objective
      </h2>
      <p className="text-xs text-ink-secondary">
        Optional. Two to three lines about the role you want and what you offer.
      </p>
      <div className="space-y-2">
        <Textarea
          label="Career objective"
          value={s.careerObjective}
          placeholder="Built a REST API with Fastify and MySQL, handling 500 requests/sec. Seeking a backend internship to contribute to real-world engineering teams."
          rows={4}
          onChange={(e) => onChange({ summary: { careerObjective: e.target.value } })}
        />
        <p className="text-label-xs font-mono tabular-nums text-ink-muted">
          {s.careerObjective.length}/500 characters
        </p>
      </div>
      <p className="text-xs text-ink-secondary">
        Leave blank to skip — the Profile section can be empty on the PDF.
      </p>
    </div>
  );
}
