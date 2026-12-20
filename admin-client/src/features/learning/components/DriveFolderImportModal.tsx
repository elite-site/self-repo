import React, { useEffect, useState } from 'react';
import {
  FolderOpen,
  ExternalLink,
  Check,
  AlertCircle,
  Loader2,
  Video,
  RefreshCw,
} from 'lucide-react';
import { Dialog } from '@/shared/ui/Dialog';
import { safeUrl } from '@/shared/utils/safeUrl';
import { deriveTitleFromFilename, formatBytes, formatDuration } from '@/shared/api/driveUpload';
import { learningAdminApi } from '../api';
import { AdminLessonItem, DriveFolderVideoItem, LessonCacheStatus } from '../types';

export interface DriveFolderImportModalProps {
  open: boolean;
  onClose: () => void;
  courseId: string;
  existingLessonCount: number;
  onImport: (lessons: Partial<AdminLessonItem>[]) => void | Promise<void>;
  isImporting?: boolean;
}

const cacheBadge = (status: LessonCacheStatus | null, sizeMb: number | null) => {
  if (status === 'READY') {
    return (
      <span className="badge badge-approved">
        Cached{sizeMb !== null && sizeMb !== undefined ? ` · ${sizeMb} MB` : ''}
      </span>
    );
  }
  if (status === 'COPYING') {
    return <span className="badge badge-review">Copying...</span>;
  }
  if (status === 'FAILED') {
    return <span className="badge badge-rejected">Cache Failed</span>;
  }
  return null;
};

export const DriveFolderImportModal: React.FC<DriveFolderImportModalProps> = ({
  open,
  onClose,
  courseId,
  existingLessonCount,
  onImport,
  isImporting = false,
}) => {
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [folderUrl, setFolderUrl] = useState<string | null>(null);
  const [videos, setVideos] = useState<DriveFolderVideoItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const fetchVideos = async (pageToken?: string) => {
    if (!courseId) return;
    if (pageToken) {
      setLoadingMore(true);
    } else {
      setLoading(true);
      setError(null);
      setImportError(null);
    }

    try {
      const res = await learningAdminApi.listCourseDriveVideos(courseId, pageToken);
      setFolderUrl(res.driveFolderUrl);
      setNextPageToken(res.nextPageToken);
      if (pageToken) {
        setVideos((prev) => [...prev, ...(res.videos || [])]);
      } else {
        const list = res.videos || [];
        setVideos(list);
        setSelectedIds(new Set(list.filter((v) => !v.alreadyLinked).map((v) => v.driveFileId)));
      }
    } catch (err: any) {
      setError(err?.message || 'Could not load videos from the course Drive folder.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (open) {
      void fetchVideos();
    } else {
      setError(null);
      setImportError(null);
      setSelectedIds(new Set());
    }
  }, [open, courseId]);

  const unlinkedVideos = videos.filter((v) => !v.alreadyLinked);

  const toggleSelectAll = () => {
    if (selectedIds.size === unlinkedVideos.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(unlinkedVideos.map((v) => v.driveFileId)));
    }
  };

  const toggleVideo = (driveFileId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(driveFileId)) next.delete(driveFileId);
      else next.add(driveFileId);
      return next;
    });
  };

  const handleConfirmImport = async () => {
    const selected = unlinkedVideos.filter((v) => selectedIds.has(v.driveFileId));
    if (selected.length === 0) return;

    setImportError(null);
    try {
      const payloads: Partial<AdminLessonItem>[] = selected.map((v, idx) => ({
        title: deriveTitleFromFilename(v.name) || v.name,
        type: 'VIDEO',
        driveFileId: v.driveFileId,
        durationSec: v.durationSec ?? null,
        order: existingLessonCount + idx + 1,
      }));
      await onImport(payloads);
      onClose();
    } catch (err: any) {
      setImportError(err?.message || 'Failed to import selected Drive videos.');
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Browse Course Drive Folder" size="lg">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-edge bg-surface-sunken">
          <div className="flex items-center gap-2 min-w-0">
            <FolderOpen className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink">
                {videos.length} video{videos.length === 1 ? '' : 's'} found in Course Drive Vault
              </p>
              <p className="text-xs text-ink-muted">
                {unlinkedVideos.length} unlinked · {selectedIds.size} selected for import
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {safeUrl(folderUrl) && (
              <a
                href={safeUrl(folderUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary min-h-[44px] px-3 text-xs inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Open in Drive
              </a>
            )}
            <button
              type="button"
              onClick={() => void fetchVideos()}
              disabled={loading || isImporting}
              className="btn btn-ghost min-h-[44px] min-w-[44px] px-2.5 text-xs"
              aria-label="Refresh Drive folder"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-status-bg-rejected border border-status-rejected/25 flex items-center gap-2 text-xs text-status-rejected"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="py-10 text-center text-xs text-ink-muted flex flex-col items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-brand" />
            <span>Listing videos in course Google Drive folder...</span>
          </div>
        ) : videos.length === 0 && !error ? (
          <div className="py-10 px-4 text-center border border-edge rounded-xl bg-surface-sunken space-y-1">
            <Video className="w-6 h-6 text-ink-muted mx-auto" aria-hidden="true" />
            <p className="text-xs font-semibold text-ink">No videos in this Drive folder yet</p>
            <p className="text-xs text-ink-muted">
              Upload videos directly from Add Lesson or place MP4/MOV/WebM/MKV files into the Drive folder.
            </p>
          </div>
        ) : (
          <>
            {unlinkedVideos.length > 0 && (
              <div className="flex items-center justify-between text-xs text-ink-muted px-1">
                <span>Select videos to import as Drive Video lessons:</span>
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="text-brand font-semibold hover:underline cursor-pointer min-h-[44px] px-2 inline-flex items-center"
                >
                  {selectedIds.size === unlinkedVideos.length ? 'Deselect All' : 'Select All New'}
                </button>
              </div>
            )}

            <div className="max-h-72 overflow-y-auto divide-y divide-edge border border-edge rounded-xl surface">
              {videos.map((vid) => {
                const isLinked = vid.alreadyLinked;
                const isChecked = !isLinked && selectedIds.has(vid.driveFileId);
                return (
                  <label
                    key={vid.driveFileId}
                    className={`p-3 flex items-center gap-3 min-h-[44px] transition-colors ${
                      isLinked
                        ? 'bg-surface-sunken/60 opacity-75 cursor-not-allowed'
                        : 'hover:bg-surface-sunken cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={isLinked || isImporting}
                      onChange={() => !isLinked && toggleVideo(vid.driveFileId)}
                      className="rounded border-edge w-4 h-4 shrink-0"
                    />
                    {vid.thumbnailLink ? (
                      <img
                        src={vid.thumbnailLink}
                        alt=""
                        className="w-12 h-8 object-cover rounded border border-edge shrink-0" loading="lazy" decoding="async"
                      />
                    ) : (
                      <div className="w-12 h-8 rounded border border-edge bg-surface-sunken flex items-center justify-center shrink-0 text-ink-muted">
                        <Video className="w-4 h-4" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-ink truncate">{vid.name}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs font-mono tabular-nums text-ink-muted">
                        <span>{formatBytes(vid.sizeBytes)}</span>
                        {vid.durationSec !== null && vid.durationSec !== undefined && (
                          <span>· {formatDuration(vid.durationSec)}</span>
                        )}
                        {cacheBadge(vid.cacheStatus, vid.cacheSizeMb)}
                      </div>
                    </div>
                    {isLinked && (
                      <span className="badge badge-draft shrink-0">
                        Already linked{vid.linkedLessonTitle ? ` (${vid.linkedLessonTitle})` : ''}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            {nextPageToken && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => void fetchVideos(nextPageToken)}
                  disabled={loadingMore}
                  className="btn btn-secondary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5"
                >
                  {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Load More Videos
                </button>
              </div>
            )}
          </>
        )}

        {importError && (
          <div
            role="alert"
            className="p-2.5 rounded-lg bg-status-bg-rejected border border-status-rejected/25 flex items-center gap-2 text-xs text-status-rejected"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{importError}</span>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-edge">
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            className="btn btn-secondary min-h-[44px] px-4 text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirmImport()}
            disabled={isImporting || selectedIds.size === 0}
            className="btn btn-primary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5"
          >
            {isImporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            {isImporting ? 'Importing...' : `Import ${selectedIds.size} Video${selectedIds.size === 1 ? '' : 's'}`}
          </button>
        </div>
      </div>
    </Dialog>
  );
};

export default DriveFolderImportModal;
