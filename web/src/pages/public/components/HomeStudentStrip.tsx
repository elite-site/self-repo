import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { resolveMediaUrl } from '@/shared/api';
import { Skeleton } from '@/shared/ui';

interface StudentChip {
  id: string;
  name: string;
  rollNo?: string;
  year?: number;
  section?: string;
  profile?: { photoUrl?: string };
}

interface HomeStudentStripProps {
  students: StudentChip[];
  loading: boolean;
}

const PLACEHOLDER_COUNT = 10;

const AvatarChip: React.FC<{ student: StudentChip }> = ({ student }) => {
  const initials = student.name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const photoUrl = student.profile?.photoUrl
    ? resolveMediaUrl(student.profile.photoUrl)
    : null;

  const target = `/students/${student.rollNo || student.id}`;

  return (
    <Link
      to={target}
      tabIndex={-1}
      aria-hidden="true"
      className="group flex shrink-0 items-center gap-2.5 rounded-full border border-edge bg-surface px-3.5 py-2 shadow-xs transition-colors duration-200 hover:border-edge-strong hover:bg-surface-raised"
    >
      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft text-label-md font-semibold text-brand-soft-text">
        {photoUrl ? (
          <img
            src={photoUrl}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <span aria-hidden="true">{initials}</span>
        )}
      </span>

      <span className="max-w-[120px] truncate text-label-md font-semibold text-ink group-hover:text-ink-brand transition-colors">
        {student.name.split(' ')[0]}
      </span>

      {student.year && (
        <span className="font-mono text-[11px] tabular-nums text-ink-muted">
          Y{student.year}
        </span>
      )}
    </Link>
  );
};

export const HomeStudentStrip: React.FC<HomeStudentStripProps> = ({ students, loading }) => {
  const doubled = useMemo(() => {
    if (students.length === 0) return [];
    const repeats = Math.max(1, Math.ceil(12 / students.length));
    const chunk: StudentChip[] = [];
    for (let r = 0; r < repeats; r++) {
      chunk.push(...students);
    }
    return [...chunk, ...chunk];
  }, [students]);

  if (loading) {
    return (
      <div className="border-b border-edge bg-surface-sunken py-4" aria-hidden="true">
        <div className="flex gap-3 overflow-hidden px-6">
          {Array.from({ length: PLACEHOLDER_COUNT }).map((_, i) => (
            <div
              key={i}
              className="flex shrink-0 items-center gap-2 rounded-full border border-edge bg-surface px-3.5 py-2"
            >
              <Skeleton className="h-8 w-8 rounded-full" />
              <Skeleton className="h-3.5 w-20 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (students.length === 0) return null;

  return (
    <div
      className="relative overflow-hidden border-b border-edge bg-surface-sunken py-4 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]"
      aria-hidden="true"
    >
      <div className="animate-marquee flex w-max gap-3 will-change-transform">
        {doubled.map((student, i) => (
          <AvatarChip key={`${student.id}-${i}`} student={student} />
        ))}
      </div>
    </div>
  );
};
