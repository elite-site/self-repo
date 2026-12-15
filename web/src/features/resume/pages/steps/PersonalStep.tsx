import { Input } from '@/shared/ui/Input';
import type { ResumeFormData } from '../../hooks/useResumeBuilder';

interface PersonalStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
}

export default function PersonalStep({
  value,
  onChange,
}: PersonalStepProps) {
  const p = value.personal;
  return (
    <div className="space-y-5">
      <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
        <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-[11px] font-bold">1</span>
        Personal details
      </h2>
      <p className="text-xs text-ink-secondary">
        Name, roll number and email are pre-filled from your SSO profile — verify them.
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Input
            label="Full name"
            required
            value={p.fullName}
            placeholder="e.g. Hemanth Naga Venkata PhaniKumar"
            onChange={(e) => onChange({ personal: { ...p, fullName: e.target.value } })}
          />
        </div>
        <div className="space-y-2">
          <Input
            label="Roll number"
            required
            value={p.rollNumber}
            placeholder="e.g. 23K61A1201"
            onChange={(e) => onChange({ personal: { ...p, rollNumber: e.target.value } })}
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Input
            label="College email"
            type="email"
            required
            value={p.collegeEmail}
            placeholder="name@sasi.ac.in"
            onChange={(e) => onChange({ personal: { ...p, collegeEmail: e.target.value } })}
          />
        </div>
        <div className="space-y-2">
          <Input
            label="Phone"
            required
            value={p.phone}
            placeholder="e.g. +91 93984 59542"
            onChange={(e) => onChange({ personal: { ...p, phone: e.target.value } })}
          />
        </div>
        <div className="space-y-2">
          <Input
            label="City"
            required
            value={p.city}
            placeholder="e.g. Hyderabad"
            onChange={(e) => onChange({ personal: { ...p, city: e.target.value } })}
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Input
            label="LinkedIn"
            value={p.linkedin}
            placeholder="linkedin.com/in/yourname"
            onChange={(e) => onChange({ personal: { ...p, linkedin: e.target.value } })}
          />
        </div>
        <div className="space-y-2">
          <Input
            label="GitHub"
            value={p.github}
            placeholder="github.com/yourname"
            onChange={(e) => onChange({ personal: { ...p, github: e.target.value } })}
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Input
            label="Portfolio URL"
            value={p.portfolioUrl}
            placeholder="https://yourname.example.com"
            onChange={(e) => onChange({ personal: { ...p, portfolioUrl: e.target.value } })}
          />
        </div>
      </div>
    </div>
  );
}
