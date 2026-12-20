import React from 'react';
import { Input } from '@/shared/ui/Input';
import type { ResumeFormData } from '../../hooks/useResumeBuilder';

interface EducationStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
}

export default function EducationStep({
  value,
  onChange,
}: EducationStepProps) {
  const e = value.education;
  const [cgpas, setCgpas] = React.useState(e.cgpas);

  React.useEffect(() => {
    setCgpas(e.cgpas);
  }, [e.cgpas]);

  const addCgpa = () => {
    const next = [...cgpas, { value: '', max: '' }];
    setCgpas(next);
    onChange({ education: { ...e, cgpas: next } });
  };

  const removeCgpa = (i: number) => {
    const next = cgpas.filter((_, idx) => idx !== i);
    setCgpas(next);
    onChange({ education: { ...e, cgpas: next } });
  };

  return (
    <div className="space-y-5">
      <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
        <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-label-xs font-bold tabular-nums">3</span>
        Education
      </h2>
      <p className="text-xs text-ink-secondary">
        Degree, college and CGPAs are required.
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2">
          <Input
            label="Degree"
            required
            value={e.degree}
            placeholder="e.g. B.Tech"
            onChange={(ev) =>
              onChange({ education: { ...e, degree: ev.target.value } })
            }
          />
        </div>
        <div className="space-y-2">
          <Input
            label="Specialization"
            required
            value={e.specialization}
            placeholder="e.g. Information Technology"
            onChange={(ev) =>
              onChange({ education: { ...e, specialization: ev.target.value } })
            }
          />
        </div>
        <div className="space-y-2">
          <Input
            label="College"
            required
            value={e.college}
            placeholder="e.g. Sasi Institute of Technology"
            onChange={(ev) =>
              onChange({ education: { ...e, college: ev.target.value } })
            }
          />
        </div>
        <div className="space-y-2">
          <Input
            label="Start year"
            required
            value={e.startYear}
            placeholder="2024"
            onChange={(ev) =>
              onChange({ education: { ...e, startYear: ev.target.value } })
            }
          />
        </div>
        <div className="space-y-2">
          <Input
            label="End year"
            required
            value={e.endYear}
            placeholder="2028"
            onChange={(ev) =>
              onChange({ education: { ...e, endYear: ev.target.value } })
            }
          />
        </div>
        <div className="space-y-2">
          <Input
            label="Current semester"
            type="number"
            required
            value={e.currentSemester}
            placeholder="5"
            onChange={(ev) =>
              onChange({ education: { ...e, currentSemester: ev.target.value } })
            }
          />
        </div>
      </div>

      <div className="space-y-2">
        <label className="font-ui text-label-sm font-semibold text-ink">
          Semester CGPAs
        </label>
        <div className="space-y-2">
          {cgpas.map((c, i) => (
            <div key={i} className="grid grid-cols-[auto_1fr_auto] items-end gap-2">
              <div className="text-xs font-ui font-semibold text-ink-muted pb-3 whitespace-nowrap">
                Sem {i + 1}
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    label={`Sem ${i + 1} CGPA`}
                    value={c.value}
                    placeholder="8.01"
                    onChange={(ev) => {
                      const next = [...cgpas];
                      next[i] = { ...next[i], value: ev.target.value };
                      setCgpas(next);
                      onChange({ education: { ...e, cgpas: next } });
                    }}
                  />
                </div>
                <span className="text-label-xs text-ink-muted pb-3">/</span>
                <div className="w-20 sm:w-24">
                  <Input
                    label={`Sem ${i + 1} max`}
                    value={c.max}
                    placeholder="10"
                    onChange={(ev) => {
                      const next = [...cgpas];
                      next[i] = { ...next[i], max: ev.target.value };
                      setCgpas(next);
                      onChange({ education: { ...e, cgpas: next } });
                    }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => removeCgpa(i)}
                disabled={cgpas.length === 1}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-sm text-ink-muted hover:text-status-rejected disabled:opacity-30"
                aria-label={`Remove semester ${i + 1} CGPA`}
              >
                −
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addCgpa}
            className="text-xs text-brand font-semibold underline underline-offset-4 hover:text-brand-hover"
          >
            + Add semester
          </button>
          <p className="text-label-xs text-ink-muted">
            Add Sem 1 through your current semester.
          </p>
        </div>
      </div>
    </div>
  );
}
