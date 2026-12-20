import { RefreshCw } from 'lucide-react';
import { Input } from '@/shared/ui/Input';
import type { ResumeFormData, ResumeSyncScope } from '../../types';

interface PersonalStepProps {
  value: ResumeFormData;
  onChange: (patch: Partial<ResumeFormData>) => void;
  onSync?: (scopes?: ResumeSyncScope[]) => void;
  newLinksCount?: number;
  templateSupportsPhoto?: boolean;
  templateName?: string;
}

export default function PersonalStep({
  value,
  onChange,
  onSync,
  newLinksCount = 0,
  templateSupportsPhoto = false,
  templateName,
}: PersonalStepProps) {
  const p = value.personal;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-brand/10 text-brand flex items-center justify-center text-label-xs font-bold tabular-nums">1</span>
          Personal details
        </h2>
        {onSync && (
          <button
            type="button"
            onClick={() => onSync(['personal'])}
            className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface-sunken px-3 py-1.5 text-xs font-ui font-semibold text-ink hover:border-brand hover:text-brand transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {newLinksCount > 0 ? `Grab ${newLinksCount} saved link${newLinksCount > 1 ? 's' : ''}` : 'Sync from Profile'}
            </span>
          </button>
        )}
      </div>
      <p className="text-xs text-ink-secondary">
        Name, roll number, email, and saved profile links are automatically grabbed from your profile — verify them and add phone & city.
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
        <div className="space-y-2">
          <Input
            label="LinkedIn"
            value={p.linkedin}
            placeholder="https://www.linkedin.com/in/yourname"
            onChange={(e) => onChange({ personal: { ...p, linkedin: e.target.value } })}
          />
        </div>
        <div className="space-y-2">
          <Input
            label="GitHub"
            value={p.github}
            placeholder="https://github.com/yourname"
            onChange={(e) => onChange({ personal: { ...p, github: e.target.value } })}
          />
        </div>
        <div className="space-y-2">
          <Input
            label="LeetCode"
            value={p.leetcode ?? ''}
            placeholder="https://leetcode.com/u/yourname"
            onChange={(e) => onChange({ personal: { ...p, leetcode: e.target.value } })}
          />
        </div>
        <div className="space-y-2">
          <Input
            label="CodeChef"
            value={p.codechef ?? ''}
            placeholder="https://www.codechef.com/users/yourname"
            onChange={(e) => onChange({ personal: { ...p, codechef: e.target.value } })}
          />
        </div>
        <div className="space-y-2">
          <Input
            label="HackerRank"
            value={p.hackerrank ?? ''}
            placeholder="https://www.hackerrank.com/profile/yourname"
            onChange={(e) => onChange({ personal: { ...p, hackerrank: e.target.value } })}
          />
        </div>
        <div className="space-y-2">
          <Input
            label="Codeforces"
            value={p.codeforces ?? ''}
            placeholder="https://codeforces.com/profile/yourname"
            onChange={(e) => onChange({ personal: { ...p, codeforces: e.target.value } })}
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

        {/* Optional Student Profile Photo — ONLY visible when selected template supports photos */}
        {templateSupportsPhoto && (
          <div className="md:col-span-2 rounded-xl border border-edge bg-surface-sunken/60 p-3.5 flex flex-wrap items-center gap-3.5">
            {p.photoUrl ? (
              <img
                src={p.photoUrl}
                alt="Student profile preview"
                className="w-12 h-12 rounded-xl object-cover border border-edge shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div
                className="w-12 h-12 rounded-xl border border-dashed border-edge-strong flex items-center justify-center text-label-xs text-ink-muted shrink-0"
                aria-hidden="true"
              >
                No pic
              </div>
            )}
            <div className="flex-1 min-w-[200px] space-y-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-ui font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={Boolean(p.includePhoto)}
                  onChange={(e) =>
                    onChange({ personal: { ...p, includePhoto: e.target.checked } })
                  }
                  className="h-4 w-4 rounded border-edge text-brand focus:ring-brand-ring"
                />
                <span>Include my profile photo{templateName ? ` in ${templateName}` : ''}</span>
              </label>
              <p className="text-label-xs text-ink-muted">
                Optional (not recommended for MNC / ATS portals).
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
