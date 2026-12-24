import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, ExternalLink, RefreshCw, Search, Users } from 'lucide-react';
import { safeUrl } from '@/shared/utils/safeUrl';
import { Modal } from '@/shared/ui/Modal';
import { SkeletonCard } from '@/shared/ui/Skeleton';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { getStoredAdminToken } from './api';
import {
  teacherApi,
  type TeacherStudentDetail,
  type TeacherStudentRow,
} from './teacherApi';
import { formatLastUpdated, useRefreshOnFocus } from './useFreshData';

export const TeacherStudentsView: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const [scope, setScope] = useState<'class' | 'all'>('class');
  const [year, setYear] = useState('');
  const [section, setSection] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [uploaded, setUploaded] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  const [rows, setRows] = useState<TeacherStudentRow[]>([]);
  const [assignedClass, setAssignedClass] = useState<{ year: number | null; section: string | null }>({
    year: null,
    section: null,
  });
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<TeacherStudentDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await teacherApi.getStudents({ scope, year, section, search: debouncedSearch, uploaded });
      setRows(res.data);
      setAssignedClass(res.assignedClass);
      if (res.scope !== scope) setScope(res.scope);
      setLastUpdated(res.updatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load students.');
    } finally {
      setLoading(false);
    }
  }, [scope, year, section, debouncedSearch, uploaded]);

  const handleExportCsv = async () => {
    setExporting(true);
    setError(null);
    try {
      const token = getStoredAdminToken();
      const url = teacherApi.getExportUrl({ scope, year, section, search: debouncedSearch, uploaded });
      const res = await fetch(url, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error('Unable to export CSV.');
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `students-${scope}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export CSV.');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    void load();
  }, [load]);

  useRefreshOnFocus(() => void load());

  const openDetail = async (id: string) => {
    setLoadingDetail(true);
    setDetailError(null);
    setSelected(null);
    try {
      const detail = await teacherApi.getStudentDetail(id);
      setSelected(detail);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to load student profile.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeDetail = useCallback(() => {
    setSelected(null);
    setDetailError(null);
    setLoadingDetail(false);
  }, []);

  const hasClass = assignedClass.year !== null || Boolean(assignedClass.section);
  const classLabel = hasClass
    ? `Year ${assignedClass.year ?? 'All'}${assignedClass.section ? ` · Sec ${assignedClass.section}` : ''}`
    : 'No class assigned';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-edge pb-4">
        <div>
          <h2 className="font-heading text-xl font-bold text-ink">Students</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            {classLabel} · Email only (phone numbers hidden) · Last updated {formatLastUpdated(lastUpdated)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportCsv()}
            className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-full border border-edge bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface-sunken cursor-pointer disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{exporting ? 'Exporting…' : 'Export filtered CSV'}</span>
          </button>
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Refresh students"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-full border border-edge bg-surface text-ink-muted hover:text-ink cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-brand' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {hasClass && (
          <div className="inline-flex rounded-full border border-edge bg-surface-sunken p-1">
            <button
              type="button"
              onClick={() => setScope('class')}
              className={`min-h-[44px] sm:min-h-[36px] rounded-full px-3.5 text-xs font-semibold cursor-pointer ${
                scope === 'class' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
              }`}
            >
              My class
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`min-h-[44px] sm:min-h-[36px] rounded-full px-3.5 text-xs font-semibold cursor-pointer ${
                scope === 'all' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
              }`}
            >
              All students
            </button>
          </div>
        )}

        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, roll no, or email…"
            className="w-full min-h-[40px] rounded-xl border border-edge bg-surface pl-9 pr-3 text-xs text-ink"
          />
        </div>

        {scope === 'all' && (
          <>
            <select
              aria-label="Filter by year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs text-ink"
            >
              <option value="">All years</option>
              <option value="1">Year 1</option>
              <option value="2">Year 2</option>
              <option value="3">Year 3</option>
              <option value="4">Year 4</option>
            </select>
            <select
              aria-label="Filter by section"
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs text-ink"
            >
              <option value="">All sections</option>
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </select>
          </>
        )}

        <select
          aria-label="Filter by video status"
          value={uploaded}
          onChange={(e) => setUploaded(e.target.value)}
          className="min-h-[40px] rounded-xl border border-edge bg-surface px-3 text-xs text-ink"
        >
          <option value="">All videos</option>
          <option value="yes">Has video</option>
          <option value="no">No video</option>
        </select>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
          {error}
        </div>
      )}

      {/* Responsive Cards (mobile) + Table (desktop) */}
      {loading && rows.length === 0 ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading students">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-edge p-10 text-center">
          <Users className="mx-auto h-7 w-7 text-ink-muted" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-ink">No students match this filter</p>
        </div>
      ) : (
        <motion.div
          initial={shouldReduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduce ? { duration: 0 } : { duration: 0.22 }}
          className="rounded-2xl border border-edge bg-surface overflow-hidden"
        >
          <div className="divide-y divide-edge md:hidden">
            {rows.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => void openDetail(s.id)}
                className="w-full p-4 text-left space-y-1 hover:bg-surface-sunken cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-ink truncate">{s.name}</span>
                  <span className="font-mono text-xs text-ink-muted shrink-0">
                    Y{s.year}-{s.section}
                  </span>
                </div>
                <div className="font-mono text-xs text-ink-muted">{s.rollNo}</div>
                <div className="text-xs text-ink-secondary truncate">{s.email || 'No email'}</div>
              </button>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-surface-sunken border-b border-edge text-ink-muted uppercase font-semibold">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Video</th>
                  <th className="px-4 py-3">Resume</th>
                  <th className="px-4 py-3 text-right">Projects</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge">
                {rows.map((s) => (
                  <tr
                    key={s.id}
                    tabIndex={0}
                    role="button"
                    onClick={() => void openDetail(s.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void openDetail(s.id);
                      }
                    }}
                    className="hover:bg-surface-sunken/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40 cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{s.name}</div>
                      <div className="font-mono text-ink-muted">{s.rollNo}</div>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">{s.email || '—'}</td>
                    <td className="px-4 py-3 font-mono">Year {s.year} · {s.section}</td>
                    <td className="px-4 py-3">{s.videoStatus || 'None'}</td>
                    <td className="px-4 py-3">{s.resumeStatus || 'None'}</td>
                    <td className="px-4 py-3 text-right font-mono">{s.projectCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* Student Detail Modal (Read-only GitHub, LeetCode, CodeChef — no resync, no phone) */}
      <Modal
        open={Boolean(selected || loadingDetail || detailError)}
        onClose={closeDetail}
        title={selected?.name || (detailError ? 'Unable to load profile' : 'Loading student…')}
        description={
          selected
            ? `${selected.rollNo} · Year ${selected.year} Sec ${selected.section} · ${selected.email || 'No email'}`
            : undefined
        }
        size="lg"
      >
        {loadingDetail && (
          <div className="space-y-3" aria-busy="true">
            <SkeletonCard />
          </div>
        )}

        {detailError && !loadingDetail && (
          <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
            {detailError}
          </div>
        )}

        {selected && (
          <div className="space-y-4 text-xs">
            {/* Read-only Integrations */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-edge bg-surface-sunken p-3">
                <div className="font-semibold text-ink">GitHub (read-only)</div>
                {selected.integrations.github ? (
                  <>
                    <div className="font-mono text-ink-secondary mt-1">@{selected.integrations.github.login}</div>
                    <div className="text-ink-muted mt-1">
                      Synced: {selected.integrations.github.lastSyncedAt ? new Date(selected.integrations.github.lastSyncedAt).toLocaleString() : 'Never'}
                    </div>
                  </>
                ) : (
                  <div className="text-ink-muted mt-1">Not linked</div>
                )}
              </div>
              <div className="rounded-xl border border-edge bg-surface-sunken p-3">
                <div className="font-semibold text-ink">LeetCode (read-only)</div>
                {selected.integrations.leetcode ? (
                  <>
                    <div className="font-mono text-ink-secondary mt-1">
                      {selected.integrations.leetcode.totalSolved} solved
                    </div>
                    <div className="text-ink-muted mt-1">
                      Synced: {selected.integrations.leetcode.lastSyncedAt ? new Date(selected.integrations.leetcode.lastSyncedAt).toLocaleString() : 'Never'}
                    </div>
                  </>
                ) : (
                  <div className="text-ink-muted mt-1">Not linked</div>
                )}
              </div>
              <div className="rounded-xl border border-edge bg-surface-sunken p-3">
                <div className="font-semibold text-ink">CodeChef (read-only)</div>
                {selected.integrations.codechef ? (
                  <>
                    <div className="font-mono text-ink-secondary mt-1">
                      Rating: {selected.integrations.codechef.currentRating ?? '—'}
                    </div>
                    <div className="text-ink-muted mt-1">
                      Synced: {selected.integrations.codechef.lastSyncedAt ? new Date(selected.integrations.codechef.lastSyncedAt).toLocaleString() : 'Never'}
                    </div>
                  </>
                ) : (
                  <div className="text-ink-muted mt-1">Not linked</div>
                )}
              </div>
            </div>

            {/* Artifacts */}
            <div className="space-y-2">
              <h4 className="font-semibold text-ink">Intro Videos ({selected.introVideos.length})</h4>
              {selected.introVideos.map((v) => (
                <div key={v.id} className="flex items-center justify-between rounded-lg border border-edge p-2.5">
                  <span>{v.filename || 'Intro video'} · <strong>{v.status}</strong></span>
                  {v.streamUrl && safeUrl(v.streamUrl) && (
                    <a href={safeUrl(v.streamUrl)} target="_blank" rel="noopener noreferrer" className="text-brand inline-flex items-center gap-1 hover:underline">
                      Open <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h4 className="font-semibold text-ink">Resumes ({selected.resumes.length})</h4>
              {selected.resumes.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-lg border border-edge p-2.5">
                  <span>{r.filename || 'Resume.pdf'} · <strong>{r.status}</strong></span>
                  {r.fileUrl && safeUrl(r.fileUrl) && (
                    <a href={safeUrl(r.fileUrl)} target="_blank" rel="noopener noreferrer" className="text-brand inline-flex items-center gap-1 hover:underline">
                      Open <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h4 className="font-semibold text-ink">Projects ({selected.projects.length})</h4>
              {selected.projects.map((p) => (
                <div key={p.id} className="rounded-lg border border-edge p-2.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-ink">{p.title}</span>
                    <span className="font-mono text-ink-muted">{p.status}</span>
                  </div>
                  {p.description && <p className="text-ink-secondary">{p.description}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
