import React from 'react';
import { BookOpen } from 'lucide-react';
import { BentoCard } from '@/shared/motion';
import { ResourceItem } from './ResourceItem';
import type { StudyResource } from '@/shared/types';

interface SubjectCardProps {
  subject: string;
  items: StudyResource[];
}

export const SubjectCard: React.FC<SubjectCardProps> = ({ subject, items }) => {
  const headingId = `subject-${subject.replace(/\s+/g, '-').toLowerCase()}`;

  return (
    <section aria-labelledby={headingId}>
      <BentoCard interactive className="bg-surface-raised p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-edge pb-3 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-brand shrink-0">
              <BookOpen className="size-4" aria-hidden="true" />
            </span>
            <h3
              id={headingId}
              className="font-heading text-body-md sm:text-headline-md font-bold text-ink truncate"
            >
              {subject}
            </h3>
          </div>
          <span className="font-mono text-label-sm font-semibold text-ink-muted px-2.5 py-1 rounded-full bg-surface-sunken tabular-nums shrink-0">
            {items.length} {items.length === 1 ? 'material' : 'materials'}
          </span>
        </div>

        <div className="grid gap-3">
          {items.map((resource) => (
            <ResourceItem key={resource.id} resource={resource} />
          ))}
        </div>
      </BentoCard>
    </section>
  );
};
