import { useMemo } from 'react';
import { QueryClient, useQuery } from '@tanstack/react-query';
import { studentsApi } from '../api/index';
import { AdminStudentIndexResponse, Student, StudentsResponse } from '../types';

export interface StudentsQueryParams {
  eventId: string;
  page: number;
  search: string;
  year: string;
  section: string;
  uploaded: string;
}

export const STUDENTS_QUERY_KEY = ['admin', 'students'] as const;
export const STUDENTS_INDEX_QUERY_KEY = ['admin', 'students', 'index'] as const;
export const getStudentsIndexQueryKey = (eventId: string) =>
  [...STUDENTS_INDEX_QUERY_KEY, eventId] as const;

const PAGE_SIZE = 25;

export function filterAndPaginateStudents(
  allStudents: Student[],
  params: StudentsQueryParams,
  limit = PAGE_SIZE,
): StudentsResponse {
  const yearNum = params.year ? parseInt(params.year, 10) : NaN;
  const hasYearFilter = !Number.isNaN(yearNum);
  const sectionFilter = params.section.trim();
  const uploadedFilter = params.uploaded;
  const searchLower = params.search.trim().toLowerCase();

  const filtered = allStudents.filter((student) => {
    if (hasYearFilter && student.year !== yearNum) return false;
    if (sectionFilter && student.section !== sectionFilter) return false;
    if (uploadedFilter === 'yes' && !student.hasUploaded) return false;
    if (uploadedFilter === 'no' && student.hasUploaded) return false;
    if (searchLower) {
      const nameMatch = student.name?.toLowerCase().includes(searchLower);
      const rollMatch = student.rollNo?.toLowerCase().includes(searchLower);
      if (!nameMatch && !rollMatch) return false;
    }
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.max(1, Math.min(params.page, totalPages));
  const start = (safePage - 1) * limit;

  return {
    eventId: params.eventId,
    data: filtered.slice(start, start + limit),
    pagination: {
      page: safePage,
      limit,
      total,
      totalPages,
      rosterTotal: allStudents.length,
    },
  };
}

/**
 * Updates matching rows inside any cached admin student index in-place so
 * approvals, reviews, and deletions reflect immediately without re-querying Postgres.
 */
export function patchCachedStudentIndex(
  queryClient: QueryClient,
  matcher: (student: Student) => boolean,
  updater: (student: Student) => Student,
): void {
  queryClient.setQueriesData<AdminStudentIndexResponse>(
    { queryKey: STUDENTS_INDEX_QUERY_KEY },
    (existing) => {
      if (!existing || !Array.isArray(existing.data)) return existing;
      let changed = false;
      const nextData = existing.data.map((student) => {
        if (!matcher(student)) return student;
        changed = true;
        return updater(student);
      });
      return changed ? { ...existing, data: nextData } : existing;
    },
  );
}

export const useStudents = (params: StudentsQueryParams) => {
  const query = useQuery<AdminStudentIndexResponse>({
    queryKey: getStudentsIndexQueryKey(params.eventId),
    queryFn: ({ signal }) => studentsApi.getStudentIndex(params.eventId, signal),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const data = useMemo(() => {
    if (!query.data) return null;
    return filterAndPaginateStudents(query.data.data ?? [], params);
  }, [
    query.data,
    params.eventId,
    params.page,
    params.search,
    params.year,
    params.section,
    params.uploaded,
  ]);

  return {
    data,
    loading: query.isPending,
    refreshing: query.isFetching && !query.isPending,
    error: query.isError ? 'Couldn’t reach the server. Please try again.' : null,
    refetch: query.refetch,
    exportUrl: studentsApi.getStudentsExportUrl(params.eventId),
  };
};
