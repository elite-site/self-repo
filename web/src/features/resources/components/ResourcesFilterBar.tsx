import React from 'react';
import { Search, X } from 'lucide-react';
import { MorphFilterBar, type MorphFilterItem } from '@/shared/motion';
import type { ResourceType } from '@/shared/types';

interface ResourcesFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedType: ResourceType | 'ALL';
  onTypeChange: (type: ResourceType | 'ALL') => void;
}

const TYPE_OPTIONS: MorphFilterItem<ResourceType | 'ALL'>[] = [
  { value: 'ALL', label: 'All Types' },
  { value: 'NOTES', label: 'Notes' },
  { value: 'PPT', label: 'PPT' },
  { value: 'QUESTION_PAPER', label: 'Question Paper' },
  { value: 'LAB_MANUAL', label: 'Lab Manual' },
  { value: 'SYLLABUS', label: 'Syllabus' },
  { value: 'OTHER', label: 'Other' },
];

export const ResourcesFilterBar: React.FC<ResourcesFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  selectedType,
  onTypeChange,
}) => {
  return (
    <div className="flex flex-col gap-3.5 select-none">
      {/* Search Bar */}
      <div className="relative max-w-md">
        <label htmlFor="resource-search" className="sr-only">
          Search materials by title or subject
        </label>
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-ink-muted">
          <Search className="size-4" aria-hidden="true" />
        </div>
        <input
          id="resource-search"
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by title or subject..."
          className="input min-h-[44px] pl-10 pr-10"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute inset-y-0 right-0 flex min-w-[44px] items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
            aria-label="Clear search"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Liquid Morph Filter Pills */}
      <MorphFilterBar
        items={TYPE_OPTIONS}
        value={selectedType}
        onChange={onTypeChange}
        ariaLabel="Filter resources by type"
      />
    </div>
  );
};
