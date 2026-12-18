import React, { useState, useMemo, useEffect } from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { BentoCard, CountUpNumber } from '@/shared/motion';
import type { CodeChefContestEntry } from '../types';

interface CodeChefContestTableProps {
  contests: CodeChefContestEntry[];
}

export const CodeChefContestTable: React.FC<CodeChefContestTableProps> = ({ contests = [] }) => {
  const [page, setPage] = useState(1);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const pageSize = 10;

  useEffect(() => {
    setPage(1);
  }, [sortOrder, contests.length]);

  const sorted = useMemo(() => {
    return [...(contests || [])].sort((a, b) => {
      const timeA = a.timestamp || 0;
      const timeB = b.timestamp || 0;
      return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
    });
  }, [contests, sortOrder]);

  const totalPages = Math.ceil(sorted.length / pageSize) || 1;
  const pageItems = sorted.slice((page - 1) * pageSize, page * pageSize);

  if (!contests || contests.length === 0) {
    return null;
  }

  return (
    <BentoCard spotlight className="p-5 text-ink">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-heading text-base font-bold text-ink">Contest History</h3>
          <p className="font-mono text-xs text-ink-muted">
            Last <CountUpNumber value={contests.length} /> rated CodeChef contests
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}
          className="flex min-h-[44px] items-center gap-1 text-xs"
        >
          <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          {sortOrder === 'desc' ? 'Newest first' : 'Oldest first'}
        </Button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-edge text-xs uppercase text-ink-muted">
              <th className="px-3 py-2.5">Contest</th>
              <th className="px-3 py-2.5">Date</th>
              <th className="px-3 py-2.5 text-right">Rating</th>
              <th className="px-3 py-2.5 text-right">Rank</th>
              <th className="px-3 py-2.5 text-right">Solved</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge">
            {pageItems.map((c, i) => (
              <tr key={`${c.name}-${i}`} className="transition-colors hover:bg-surface-sunken/50">
                <td className="max-w-xs truncate px-3 py-2.5 font-medium text-ink">{c.name}</td>
                <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-ink-muted">{c.date || '—'}</td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-ink-brand">
                  {c.rating ?? '—'}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink-muted">
                  {c.ranking ? `#${c.ranking.toLocaleString()}` : '—'}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink-muted">
                  {c.problemsSolved !== null ? `${c.problemsSolved}${c.totalProblems ? `/${c.totalProblems}` : ''}` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between border-t border-edge pt-3 font-mono text-xs text-ink-muted">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1}
              aria-label="Previous contest page"
              className="min-h-[44px] min-w-[44px]"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page === totalPages}
              aria-label="Next contest page"
              className="min-h-[44px] min-w-[44px]"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </BentoCard>
  );
};
