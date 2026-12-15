import React, { useMemo, useState } from 'react';
import { Trophy, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import type { CodeChefLeaderboardItem } from '../types';
import { MorphFilterBar, type MorphFilterOption } from '@/shared/motion';

interface CodeChefLeaderboardCardProps {
  leaderboard: CodeChefLeaderboardItem[];
  loading: boolean;
  selectedYear?: number;
  onSelectYear: (year?: number) => void;
  onSelectStudent: (id: string) => void;
}

type YearPillId = 'all' | '1' | '2' | '3' | '4';
type SortField = 'rank' | 'rating' | 'solved';
type SortDir = 'asc' | 'desc';

const YEAR_OPTIONS: MorphFilterOption<YearPillId>[] = [
  { id: 'all', label: 'All Years' },
  { id: '1', label: 'Year 1' },
  { id: '2', label: 'Year 2' },
  { id: '3', label: 'Year 3' },
  { id: '4', label: 'Year 4' },
];

export const CodeChefLeaderboardCard: React.FC<CodeChefLeaderboardCardProps> = ({
  leaderboard,
  loading,
  selectedYear,
  onSelectYear,
  onSelectStudent,
}) => {
  const [sortField, setSortField] = useState<SortField>('rank');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const activeYearId: YearPillId = selectedYear ? (String(selectedYear) as YearPillId) : 'all';

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'rank' ? 'asc' : 'desc');
    }
  };

  const sortedEntries = useMemo(() => {
    const indexed = leaderboard.map((item, idx) => ({
      item,
      baseRank: item.rank || idx + 1,
    }));

    indexed.sort((a, b) => {
      let diff: number;
      if (sortField === 'rank') {
        diff = a.baseRank - b.baseRank;
      } else if (sortField === 'rating') {
        diff = (a.item.currentRating ?? -1) - (b.item.currentRating ?? -1);
      } else {
        diff = (a.item.totalSolved ?? 0) - (b.item.totalSolved ?? 0);
      }
      return sortDir === 'asc' ? diff : -diff;
    });

    return indexed;
  }, [leaderboard, sortField, sortDir]);

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) return <ArrowUpDown className="w-3.5 h-3.5 opacity-50" aria-hidden="true" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
    );
  };

  const ariaSortFor = (field: SortField): 'ascending' | 'descending' | 'none' => {
    if (sortField !== field) return 'none';
    return sortDir === 'asc' ? 'ascending' : 'descending';
  };

  return (
    <div className="surface rounded-xl border border-edge overflow-hidden shadow-xs">
      <div className="p-5 border-b border-edge bg-surface-sunken flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-status-pending/10 text-status-pending flex items-center justify-center border border-status-pending/20">
            <Trophy className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-base text-ink">CodeChef Rating Leaderboard</h3>
            <p className="text-xs text-ink-muted">Highest competitive programming ratings in department</p>
          </div>
        </div>

        <MorphFilterBar<YearPillId>
          options={YEAR_OPTIONS}
          value={activeYearId}
          onChange={(val) => onSelectYear(val === 'all' ? undefined : Number(val))}
          layoutId="codechef-leaderboard-year"
          ariaLabel="Filter leaderboard by academic year"
        />
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-ink-muted">
          <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          Loading leaderboard...
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="py-12 text-center text-sm text-ink-muted">No verified CodeChef ratings found.</div>
      ) : (
        <div className="table-responsive max-h-[55vh]">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="sticky top-0 z-raised border-b border-edge bg-surface-sunken text-xs font-semibold text-ink-secondary">
                <th className="py-2.5 px-4 w-20 text-center" scope="col" aria-sort={ariaSortFor('rank')}>
                  <button
                    type="button"
                    onClick={() => handleSort('rank')}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1 font-semibold hover:text-ink cursor-pointer"
                  >
                    <span>Rank</span>
                    {renderSortIcon('rank')}
                  </button>
                </th>
                <th className="py-2.5 px-4" scope="col">Student</th>
                <th className="py-2.5 px-4" scope="col">Handle</th>
                <th className="py-2.5 px-4 text-right" scope="col" aria-sort={ariaSortFor('rating')}>
                  <button
                    type="button"
                    onClick={() => handleSort('rating')}
                    className="inline-flex min-h-[44px] items-center justify-end gap-1 font-semibold hover:text-ink cursor-pointer ml-auto"
                  >
                    <span>Rating</span>
                    {renderSortIcon('rating')}
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right" scope="col" aria-sort={ariaSortFor('solved')}>
                  <button
                    type="button"
                    onClick={() => handleSort('solved')}
                    className="inline-flex min-h-[44px] items-center justify-end gap-1 font-semibold hover:text-ink cursor-pointer ml-auto"
                  >
                    <span>Solved</span>
                    {renderSortIcon('solved')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {sortedEntries.map(({ item, baseRank }) => (
                <tr
                  key={item.studentId}
                  onClick={() => onSelectStudent(item.studentId)}
                  className="hover:bg-brand-soft/40 cursor-pointer transition-colors group"
                >
                  <td className="py-3.5 px-4 text-center font-mono tabular-nums font-bold text-xs">
                    {baseRank === 1 ? (
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-status-pending text-on-primary shadow-xs">
                        1
                      </span>
                    ) : baseRank === 2 ? (
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-surface-inverse text-ink-inverse shadow-xs">
                        2
                      </span>
                    ) : baseRank === 3 ? (
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-brand-soft text-brand-soft-text border border-brand/25 shadow-xs">
                        3
                      </span>
                    ) : (
                      <span className="text-ink-muted">{baseRank}</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-ink group-hover:text-brand transition-colors">
                      {item.name}
                    </div>
                    <div className="text-xs text-ink-muted font-mono tabular-nums">{item.rollNo}</div>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs">
                    <span className="text-brand font-semibold">@{item.handle}</span>
                    {item.stars && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-status-pending/10 text-status-pending border border-status-pending/20 tabular-nums">
                        {item.stars}★
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-ink tabular-nums">
                    {item.currentRating ?? '—'}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-ink-secondary tabular-nums">
                    {item.totalSolved ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default CodeChefLeaderboardCard;
