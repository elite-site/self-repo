import { Textarea } from '@/shared/ui/Textarea';
import type { ResumeFormData } from '../../hooks/useResumeBuilder';
import { countWords, WORD_LIMITS } from '../../utils/resumeInsights';

interface SummaryStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
  maxWords?: number;
}

export default function SummaryStep({
  value,
  onChange,
  maxWords = WORD_LIMITS.summary,
}: SummaryStepProps) {
  const s = value.summary;
  const words = countWords(s.careerObjective);
  const overWords = words > maxWords;
  return (
    <div className="space-y-5">
      <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
        <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-label-xs font-bold tabular-nums">2</span>
        Career objective
      </h2>
      <p className="text-xs text-ink-secondary">
        Optional. Keep it concise (under {maxWords} words / 2–3 lines) so it never pushes your resume past 1 page.
      </p>
      <div className="space-y-2">
        <Textarea
          label="Career objective"
          value={s.careerObjective}
          placeholder="Built a REST API with Fastify and MySQL, handling 500 requests/sec. Seeking a backend internship to contribute to real-world engineering teams."
          rows={4}
          onChange={(e) => onChange({ summary: { careerObjective: e.target.value } })}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-label-xs font-mono tabular-nums">
          <span className={overWords ? 'text-status-rejected font-semibold' : 'text-ink-muted'}>
            {words}/{maxWords} words{overWords ? ' — tighten to avoid page overflow' : ''}
          </span>
          <span className={s.careerObjective.length > 500 ? 'text-status-rejected font-semibold' : 'text-ink-muted'}>
            {s.careerObjective.length}/500 chars
          </span>
        </div>
      </div>
      <p className="text-xs text-ink-secondary">
        Leave blank to skip — the Profile section can be empty on the PDF.
      </p>
    </div>
  );
}
