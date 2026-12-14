import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, ArrowUpRight } from 'lucide-react';
import { Badge } from '@/shared/ui/Badge';
import { resolveMediaUrl } from '@/shared/api';
import { DirectorySkill, DirectoryStudent } from '../types';
import { DirectoryPhoto } from './DirectoryPhoto';

interface DirectoryStudentCardProps {
  student: DirectoryStudent;
}

export const DirectoryStudentCard: React.FC<DirectoryStudentCardProps> = ({ student: st }) => {
  const photo = st.profile?.photoUrl || st.photoUrl || null;
  const resolvedPhoto = photo ? resolveMediaUrl(photo) : null;
  const rawSkills: Array<DirectorySkill | string> =
    (st.skills || st.profile?.skills || []) as Array<DirectorySkill | string>;
  const studentSkills = rawSkills
    .map((s) => (typeof s === 'string' ? s : (s.skill?.name || s.name)))
    .filter((n): n is string => Boolean(n));
  const isAlumni = st.status === 'GRADUATED';
  const hasResume = (st.resumes?.length ?? 0) > 0;
  const name = st.name || 'Student';

  return (
    <li className="list-none">
      <Link
        to={`/students/${st.rollNo}`}
        className="card-lift group flex h-full flex-col justify-between rounded-2xl border border-edge bg-surface p-5 transition-colors duration-quick hover:border-edge-strong"
      >
        <div>
          <div className="flex items-start gap-4">
            <DirectoryPhoto name={name} src={resolvedPhoto} profile={st.profile} />

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <h2 className="truncate font-display text-lg font-bold tracking-tight text-ink group-hover:text-ink-brand transition-colors">
                  {name}
                </h2>
                <ArrowUpRight
                  size={15}
                  strokeWidth={2}
                  className="mt-1 shrink-0 text-ink-muted opacity-0 transition-opacity duration-quick group-hover:opacity-100 group-hover:text-ink-brand"
                  aria-hidden="true"
                />
              </div>

              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <p className="font-mono text-xs tabular-nums text-ink-muted">
                  {st.rollNo}
                </p>
                {isAlumni && (
                  <Badge label="Alumni" variant="neutral" dot={false} />
                )}
              </div>

              <p className="mt-1.5 text-label-md text-ink-secondary">
                {st.year ? `Year ${st.year}` : 'Student'}
                {st.section ? ` · Sec ${st.section}` : ''}
              </p>
            </div>
          </div>
        </div>

        {(studentSkills.length > 0 || hasResume) && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-edge pt-3">
            {hasResume && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 font-ui text-xs font-semibold text-brand-soft-text">
                <FileText size={11} strokeWidth={2} aria-hidden="true" />
                <span>Resume</span>
              </span>
            )}
            {studentSkills.slice(0, hasResume ? 2 : 3).map((skill) => (
              <Badge key={skill} label={skill} variant="neutral" dot={false} />
            ))}
            {studentSkills.length > (hasResume ? 2 : 3) && (
              <span className="self-center font-mono text-[11px] tabular-nums text-ink-muted">
                +{studentSkills.length - (hasResume ? 2 : 3)}
              </span>
            )}
          </div>
        )}
      </Link>
    </li>
  );
};
