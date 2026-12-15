import React from 'react';
import { MorphFilterBar } from '@/shared/motion';
import { StatusFilter, SkillItem } from '../types';

export type ProofFilter = 'ALL' | 'RESUME' | 'SKILLS' | 'PHOTO';
export type BranchFilter = 'ALL' | 'IT';

export const STATUS_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'GRADUATED', label: 'Alumni' },
] as const;

export const YEAR_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: '1', label: 'Y1' },
  { value: '2', label: 'Y2' },
  { value: '3', label: 'Y3' },
  { value: '4', label: 'Y4' },
] as const;

export const BRANCH_FILTERS: ReadonlyArray<{ value: BranchFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'IT', label: 'IT' },
];

export const SECTION_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'A', label: 'Sec A' },
  { value: 'B', label: 'Sec B' },
  { value: 'C', label: 'Sec C' },
] as const;

export const PROOF_FILTERS: ReadonlyArray<{ value: ProofFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'RESUME', label: 'Resume' },
  { value: 'SKILLS', label: 'Skills' },
  { value: 'PHOTO', label: 'Photo' },
];

interface FilterControlsProps {
  idPrefix: string;
  yearFilter: string;
  setYearFilter: (value: string) => void;
  branchFilter?: BranchFilter;
  setBranchFilter?: (value: BranchFilter) => void;
  sectionFilter: string;
  setSectionFilter: (value: string) => void;
  proofFilter?: ProofFilter;
  setProofFilter?: (value: ProofFilter) => void;
  skillFilter: string;
  setSkillFilter: (value: string) => void;
  statusFilter: StatusFilter;
  setStatusFilter: (value: StatusFilter) => void;
  availableSkills: SkillItem[];
}

export const FilterControls: React.FC<FilterControlsProps> = ({
  idPrefix,
  yearFilter,
  setYearFilter,
  branchFilter = 'ALL',
  setBranchFilter,
  sectionFilter,
  setSectionFilter,
  proofFilter = 'ALL',
  setProofFilter,
  skillFilter,
  setSkillFilter,
  statusFilter,
  setStatusFilter,
  availableSkills,
}) => (
  <div className="space-y-4">
    <div>
      <span className="label">Status</span>
      <MorphFilterBar
        items={STATUS_FILTERS}
        value={statusFilter}
        onChange={setStatusFilter}
        layoutId={`${idPrefix}-status-filter`}
        ariaLabel="Student status"
        showActiveCheck={false}
        className="w-full"
      />
    </div>

    <div>
      <span className="label">Year of study</span>
      <MorphFilterBar
        items={YEAR_FILTERS}
        value={yearFilter}
        onChange={setYearFilter}
        layoutId={`${idPrefix}-year-filter`}
        ariaLabel="Year of study"
        showActiveCheck={false}
        className="w-full"
      />
    </div>

    {setBranchFilter && (
      <div>
        <span className="label">Branch</span>
        <MorphFilterBar
          items={BRANCH_FILTERS}
          value={branchFilter}
          onChange={setBranchFilter}
          layoutId={`${idPrefix}-branch-filter`}
          ariaLabel="Branch"
          showActiveCheck={false}
          className="w-full"
        />
      </div>
    )}

    <div>
      <span className="label">Section</span>
      <MorphFilterBar
        items={SECTION_FILTERS}
        value={sectionFilter}
        onChange={setSectionFilter}
        layoutId={`${idPrefix}-section-filter`}
        ariaLabel="Section"
        showActiveCheck={false}
        className="w-full"
      />
    </div>

    {setProofFilter && (
      <div>
        <span className="label">Verified Proofs</span>
        <MorphFilterBar
          items={PROOF_FILTERS}
          value={proofFilter}
          onChange={setProofFilter}
          layoutId={`${idPrefix}-proof-filter`}
          ariaLabel="Verified proofs"
          showActiveCheck
          className="w-full"
        />
      </div>
    )}

    <div>
      <label htmlFor={`${idPrefix}-skill`} className="label">
        Skill
      </label>
      <select
        id={`${idPrefix}-skill`}
        value={skillFilter}
        onChange={(e) => setSkillFilter(e.target.value)}
        className="select min-h-[44px]"
      >
        <option value="">All technical skills</option>
        {availableSkills.map((sk) => (
          <option key={sk.id} value={sk.name}>
            {sk.name}
          </option>
        ))}
      </select>
    </div>
  </div>
);
