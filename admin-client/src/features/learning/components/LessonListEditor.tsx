import React, { useEffect, useState } from 'react';
import {
  Video,
  ExternalLink,
  FileText,
  HelpCircle,
  ArrowUp,
  ArrowDown,
  Edit2,
  Trash2,
  Plus,
  ListVideo,
  UploadCloud,
  Link2,
  FolderOpen,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Zap,
  RotateCcw,
} from 'lucide-react';
import { Dialog } from '@/shared/ui/Dialog';
import { MorphFilterBar } from '@/shared/motion';
import { deriveTitleFromFilename, formatBytes, formatDuration } from '@/shared/api/driveUpload';
import { learningAdminApi } from '../api';
import {
  AdminLessonItem,
  DriveFolderVideoItem,
  DriveVideoProbeResult,
  LessonCacheStatus,
  LessonType,
} from '../types';
import { PlaylistImportModal } from './PlaylistImportModal';
import { DriveVideoUploader } from './DriveVideoUploader';

export interface LessonListEditorProps {
  courseId?: string;
  hasDriveFolder?: boolean;
  lessons: AdminLessonItem[];
  onReorder: (lessonIds: string[]) => void;
  onAddLesson: (lesson: Partial<AdminLessonItem>) => void | Promise<void>;
  onBulkAddLessons?: (lessons: Partial<AdminLessonItem>[]) => void | Promise<void>;
  onEditLesson: (lessonId: string, lesson: Partial<AdminLessonItem>) => void | Promise<void>;
  onDeleteLesson: (lessonId: string) => void | Promise<void>;
  onOpenQuizBuilder?: (lesson: AdminLessonItem) => void;
  onPrewarmLesson?: (lessonId: string) => void | Promise<void>;
  prewarmingLessonId?: string | null;
}

type VideoInputTab = 'upload' | 'link';

const typeIcon = (type: LessonType) => {
  if (type === 'VIDEO') {
    return (
      <span className="badge badge-review inline-flex items-center gap-1">
        <Video className="w-3 h-3 text-status-review" /> Drive Video
      </span>
    );
  }
  if (type === 'YOUTUBE') {
    return (
      <span className="badge badge-draft inline-flex items-center gap-1">
        <Video className="w-3 h-3" /> YouTube
      </span>
    );
  }
  if (type === 'LINK') {
    return (
      <span className="badge badge-draft inline-flex items-center gap-1">
        <ExternalLink className="w-3 h-3" /> Link
      </span>
    );
  }
  if (type === 'NOTES') {
    return (
      <span className="badge badge-draft inline-flex items-center gap-1">
        <FileText className="w-3 h-3" /> Notes
      </span>
    );
  }
  return (
    <span className="badge badge-approved inline-flex items-center gap-1">
      <HelpCircle className="w-3 h-3" /> Quiz
    </span>
  );
};

const renderCacheBadge = (
  hasVideo: boolean | undefined,
  cacheStatus: LessonCacheStatus | null | undefined,
  cacheSizeMb: number | null | undefined,
) => {
  if (!hasVideo && !cacheStatus) {
    return <span className="badge badge-pending">No video linked</span>;
  }
  if (cacheStatus === 'READY') {
    return (
      <span className="badge badge-approved">
        Cached{cacheSizeMb !== null && cacheSizeMb !== undefined ? ` · ${cacheSizeMb} MB` : ''}
      </span>
    );
  }
  if (cacheStatus === 'COPYING') {
    return <span className="badge badge-review">Copying...</span>;
  }
  if (cacheStatus === 'FAILED') {
    return <span className="badge badge-rejected">Failed</span>;
  }
  return <span className="badge badge-draft">Not cached yet</span>;
};

export const LessonListEditor: React.FC<LessonListEditorProps> = ({
  courseId,
  lessons,
  onReorder,
  onAddLesson,
  onBulkAddLessons,
  onEditLesson,
  onDeleteLesson,
  onOpenQuizBuilder,
  onPrewarmLesson,
  prewarmingLessonId,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [editingLesson, setEditingLesson] = useState<AdminLessonItem | null>(null);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<LessonType>('YOUTUBE');
  const [url, setUrl] = useState('');
  const [driveFileId, setDriveFileId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [durationSec, setDurationSec] = useState('');

  // Drive video modal tabs & probe state
  const [videoTab, setVideoTab] = useState<VideoInputTab>('upload');
  const [probing, setProbing] = useState(false);
  const [probeResult, setProbeResult] = useState<DriveVideoProbeResult | null>(null);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [uploadedInfo, setUploadedInfo] = useState<{
    driveFileId: string;
    fileName: string;
    durationSec: number | null;
  } | null>(null);

  // Inline course folder video picker (Tab B)
  const [folderPickerOpen, setFolderPickerOpen] = useState(false);
  const [folderLoading, setFolderLoading] = useState(false);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [folderVideos, setFolderVideos] = useState<DriveFolderVideoItem[]>([]);

  // Async save state
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const openModal = (lesson?: AdminLessonItem) => {
    setEditingLesson(lesson ?? null);
    setTitle(lesson?.title ?? '');
    setType(lesson?.type ?? 'YOUTUBE');
    setUrl(lesson?.url || lesson?.youtubeVideoId || '');
    setDriveFileId(lesson?.driveFileId ?? null);
    setNotes(lesson?.notes || '');
    setDurationSec(String(lesson?.durationSec ?? ''));
    setVideoTab(lesson?.type === 'VIDEO' && (lesson.hasVideo || lesson.url) ? 'link' : 'upload');
    setProbeResult(null);
    setProbeError(null);
    setProbing(false);
    setUploadedInfo(null);
    setFolderPickerOpen(false);
    setFolderError(null);
    setSaveError(null);
    setIsSaving(false);
    setModalOpen(true);
  };

  // Debounced probeDriveVideo for Tab B link input
  useEffect(() => {
    if (!modalOpen || type !== 'VIDEO' || videoTab !== 'link') {
      return;
    }

    const trimmed = url.trim();
    if (!trimmed) {
      setProbeResult(null);
      setProbeError(null);
      setProbing(false);
      return;
    }

    // If the input already came directly from picking a video in the folder, skip re-probing
    if (driveFileId && trimmed === driveFileId && probeResult?.valid && probeResult.driveFileId === driveFileId) {
      return;
    }

    let cancelled = false;
    setProbing(true);
    setProbeError(null);

    const timer = window.setTimeout(() => {
      void learningAdminApi
        .probeDriveVideo(trimmed)
        .then((res) => {
          if (cancelled) return;
          setProbeResult(res);
          if (res.valid) {
            setProbeError(null);
            if (res.driveFileId) {
              setDriveFileId(res.driveFileId);
            }
            if (res.durationSec !== null && res.durationSec !== undefined) {
              setDurationSec((prev) => (prev ? prev : String(res.durationSec)));
            }
            if (res.name) {
              setTitle((prev) => (prev.trim() ? prev : deriveTitleFromFilename(res.name!)));
            }
          } else {
            setDriveFileId(null);
            setProbeError(res.error || 'Drive file could not be verified.');
          }
        })
        .catch((err: any) => {
          if (cancelled) return;
          setProbeResult(null);
          setDriveFileId(null);
          setProbeError(err?.message || 'Failed to probe Google Drive video.');
        })
        .finally(() => {
          if (!cancelled) setProbing(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [modalOpen, type, videoTab, url]);

  const handleOpenFolderPicker = async () => {
    if (!courseId) return;
    const nextOpen = !folderPickerOpen;
    setFolderPickerOpen(nextOpen);
    if (!nextOpen) return;

    setFolderLoading(true);
    setFolderError(null);
    try {
      const res = await learningAdminApi.listCourseDriveVideos(courseId);
      setFolderVideos(res.videos || []);
    } catch (err: any) {
      setFolderError(err?.message || 'Failed to load course Drive folder videos.');
    } finally {
      setFolderLoading(false);
    }
  };

  const handlePickFolderVideo = (video: DriveFolderVideoItem) => {
    setDriveFileId(video.driveFileId);
    setUrl(video.driveFileId);
    setProbeError(null);
    setProbeResult({
      valid: true,
      driveFileId: video.driveFileId,
      name: video.name,
      mimeType: video.mimeType,
      sizeBytes: video.sizeBytes,
      durationSec: video.durationSec,
    });
    if (video.durationSec !== null && video.durationSec !== undefined) {
      setDurationSec((prev) => (prev ? prev : String(video.durationSec)));
    }
    if (!title.trim()) {
      setTitle(deriveTitleFromFilename(video.name) || video.name);
    }
    setFolderPickerOpen(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);

    if (!title.trim()) {
      setSaveError('Lesson title is required.');
      return;
    }

    const editingExistingDriveVideo =
      Boolean(editingLesson) && editingLesson?.type === 'VIDEO' && Boolean(editingLesson.hasVideo);

    if (type === 'VIDEO' && !driveFileId && !url.trim() && !editingExistingDriveVideo) {
      setSaveError('Please upload a video or provide a valid Google Drive video link.');
      return;
    }

    const data: Partial<AdminLessonItem> = {
      title: title.trim(),
      type,
      durationSec: durationSec ? Number(durationSec) : null,
      notes: type === 'NOTES' ? notes.trim() : null,
      youtubeVideoId: type === 'YOUTUBE' ? url.trim() : null,
      order: editingLesson ? editingLesson.order : lessons.length + 1,
    };

    if (type === 'VIDEO') {
      if (driveFileId) {
        data.driveFileId = driveFileId;
      } else if (url.trim()) {
        data.url = url.trim();
      }
    } else if (type === 'LINK') {
      data.url = url.trim();
    } else {
      data.url = null;
    }

    setIsSaving(true);
    try {
      if (editingLesson) {
        await onEditLesson(editingLesson.id, data);
      } else {
        await onAddLesson(data);
      }
      setModalOpen(false);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save lesson. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePlaylistImport = async (videos: import('../types').YouTubePlaylistItem[]) => {
    setIsImporting(true);
    try {
      const payloads: Partial<AdminLessonItem>[] = videos.map((v, i) => ({
        title: v.title,
        type: 'YOUTUBE' as LessonType,
        youtubeVideoId: v.videoId,
        durationSec: v.durationSec,
        order: lessons.length + i + 1,
      }));
      if (onBulkAddLessons) {
        await onBulkAddLessons(payloads);
      } else {
        for (const p of payloads) {
          await onAddLesson(p);
        }
      }
    } finally {
      setIsImporting(false);
    }
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= lessons.length) return;
    const reordered = [...lessons];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(target, 0, moved);
    onReorder(reordered.map((l) => l.id));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">Course Lessons ({lessons.length})</h3>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaylistModalOpen(true)}
            className="btn btn-secondary min-h-[44px] px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ListVideo className="w-3.5 h-3.5" /> Import Playlist
          </button>
          <button
            type="button"
            onClick={() => openModal()}
            className="btn btn-primary min-h-[44px] px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Lesson
          </button>
        </div>
      </div>

      <div className="divide-y divide-edge border border-edge rounded-lg surface overflow-hidden">
        {lessons.length === 0 ? (
          <div className="p-6 text-center text-xs text-ink-muted">
            No lessons yet. Add a lesson, upload a Drive lecture video, or import a YouTube playlist.
          </div>
        ) : (
          lessons.map((lesson, idx) => {
            const hasVideo = Boolean(lesson.hasVideo || lesson.driveFileId || lesson.url);
            const isPrewarming = prewarmingLessonId === lesson.id;
            const showPrewarmBtn =
              lesson.type === 'VIDEO' &&
              hasVideo &&
              Boolean(onPrewarmLesson) &&
              lesson.cacheStatus !== 'READY' &&
              lesson.cacheStatus !== 'COPYING';

            return (
              <div
                key={lesson.id}
                className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-sunken"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-mono text-ink-muted w-5 shrink-0">{idx + 1}.</span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{lesson.title}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      {typeIcon(lesson.type)}
                      {lesson.type === 'VIDEO' &&
                        renderCacheBadge(hasVideo, lesson.cacheStatus, lesson.cacheSizeMb)}
                      {lesson.durationSec !== null && lesson.durationSec !== undefined && lesson.durationSec > 0 && (
                        <span className="text-xs font-mono tabular-nums text-ink-muted">
                          {Math.max(1, Math.round(lesson.durationSec / 60))} min
                        </span>
                      )}
                      {lesson.youtubeVideoId && (
                        <span className="text-[11px] font-mono text-ink-muted truncate">
                          ID: {lesson.youtubeVideoId}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1 self-end sm:self-auto">
                  {showPrewarmBtn && (
                    <button
                      type="button"
                      onClick={() => void onPrewarmLesson?.(lesson.id)}
                      disabled={isPrewarming}
                      className="btn btn-secondary min-h-[44px] px-2.5 text-xs inline-flex items-center gap-1"
                    >
                      {isPrewarming ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : lesson.cacheStatus === 'FAILED' ? (
                        <RotateCcw className="w-3.5 h-3.5" />
                      ) : (
                        <Zap className="w-3.5 h-3.5 text-brand" />
                      )}
                      <span>{lesson.cacheStatus === 'FAILED' ? 'Retry' : 'Pre-warm'}</span>
                    </button>
                  )}
                  {lesson.type === 'QUIZ' && onOpenQuizBuilder && (
                    <button
                      type="button"
                      onClick={() => onOpenQuizBuilder(lesson)}
                      className="btn btn-ghost min-h-[44px] px-2.5 text-xs text-brand font-medium"
                    >
                      Quiz
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    className="btn btn-ghost min-h-[44px] min-w-[44px] p-2 text-xs disabled:opacity-30"
                    aria-label="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === lessons.length - 1}
                    onClick={() => move(idx, 1)}
                    className="btn btn-ghost min-h-[44px] min-w-[44px] p-2 text-xs disabled:opacity-30"
                    aria-label="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal(lesson)}
                    className="btn btn-ghost min-h-[44px] min-w-[44px] p-2 text-xs"
                    aria-label="Edit lesson"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteLesson(lesson.id)}
                    className="btn btn-ghost min-h-[44px] min-w-[44px] p-2 text-xs text-status-rejected"
                    aria-label="Delete lesson"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <Dialog
        open={modalOpen}
        onClose={() => {
          if (!isSaving) setModalOpen(false);
        }}
        title={editingLesson ? 'Edit Lesson' : 'Add Lesson'}
        size="lg"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1" htmlFor="l-title">
              Lesson Title *
            </label>
            <input
              id="l-title"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setSaveError(null);
              }}
              className="input text-sm min-h-[44px]"
              placeholder="e.g. Introduction to Distributed Caching"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1" htmlFor="l-type">
                Type
              </label>
              <select
                id="l-type"
                value={type}
                onChange={(e) => {
                  const nextType = e.target.value as LessonType;
                  setType(nextType);
                  setSaveError(null);
                }}
                className="select text-sm min-h-[44px]"
              >
                <option value="YOUTUBE">YouTube</option>
                <option value="VIDEO">Drive Video</option>
                <option value="LINK">Link</option>
                <option value="NOTES">Notes</option>
                <option value="QUIZ">Quiz</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1" htmlFor="l-dur">
                Duration (sec)
              </label>
              <input
                id="l-dur"
                type="number"
                min={0}
                value={durationSec}
                onChange={(e) => setDurationSec(e.target.value)}
                className="input text-sm min-h-[44px] font-mono tabular-nums"
                placeholder="600"
              />
            </div>
          </div>

          {type === 'NOTES' ? (
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1" htmlFor="l-notes">
                Notes (Markdown)
              </label>
              <textarea
                id="l-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="textarea text-sm"
                rows={4}
              />
            </div>
          ) : type === 'VIDEO' ? (
            <div className="space-y-3">
              {editingLesson?.type === 'VIDEO' && editingLesson.hasVideo && !uploadedInfo && !probeResult?.valid && (
                <div className="p-2.5 rounded-lg border border-edge bg-surface-sunken text-xs text-ink-secondary flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-status-approved shrink-0" />
                  <span>
                    A Google Drive video is currently linked. Upload or paste a new link below only if you want to replace it.
                  </span>
                </div>
              )}

              <MorphFilterBar<VideoInputTab>
                ariaLabel="Drive video input source"
                value={videoTab}
                onChange={(nextTab) => {
                  setVideoTab(nextTab);
                  setSaveError(null);
                }}
                options={[
                  {
                    id: 'upload',
                    label: 'Upload Video to Drive',
                    icon: <UploadCloud className="w-3.5 h-3.5" />,
                  },
                  {
                    id: 'link',
                    label: 'Paste Drive Link / Pick from Folder',
                    icon: <Link2 className="w-3.5 h-3.5" />,
                  },
                ]}
              />

              {videoTab === 'upload' ? (
                courseId ? (
                  <DriveVideoUploader
                    courseId={courseId}
                    lessonId={editingLesson?.id}
                    currentTitle={title}
                    onAutoFillTitle={(derived) => {
                      if (!title.trim()) setTitle(derived);
                    }}
                    onUploadComplete={(res) => {
                      setDriveFileId(res.driveFileId);
                      setUrl('');
                      setSaveError(null);
                      setUploadedInfo(res);
                      if (res.durationSec !== null && res.durationSec !== undefined) {
                        setDurationSec((prev) => (prev ? prev : String(res.durationSec)));
                      }
                    }}
                    disabled={isSaving}
                  />
                ) : (
                  <div className="p-3 rounded-lg border border-edge bg-surface-sunken text-xs text-ink-muted">
                    Save the course first to enable direct Drive uploads, or switch to the Paste Drive Link tab.
                  </div>
                )
              ) : (
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-medium text-ink-muted" htmlFor="l-url">
                        Google Drive Video Link or File ID *
                      </label>
                      {courseId && (
                        <button
                          type="button"
                          onClick={() => void handleOpenFolderPicker()}
                          className="btn btn-secondary min-h-[44px] px-3 text-xs inline-flex items-center gap-1.5"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-brand" />
                          Pick from Course Folder
                        </button>
                      )}
                    </div>
                    <input
                      id="l-url"
                      value={url}
                      onChange={(e) => {
                        setUrl(e.target.value);
                        setDriveFileId(null);
                        setUploadedInfo(null);
                        setSaveError(null);
                      }}
                      className="input text-sm min-h-[44px] font-mono"
                      placeholder="https://drive.google.com/file/d/... or File ID"
                    />
                  </div>

                  {probing && (
                    <div className="flex items-center gap-2 text-xs text-ink-muted">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-brand" />
                      <span>Verifying Drive video accessibility...</span>
                    </div>
                  )}

                  {!probing && probeResult?.valid && (
                    <div className="p-2.5 rounded-lg bg-status-bg-approved border border-status-approved/25 text-xs text-status-approved space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Accessible by service account</span>
                      </div>
                      <p className="text-[11px] font-mono tabular-nums text-ink-secondary">
                        {probeResult.name || 'Drive video'}
                        {probeResult.sizeBytes !== null && probeResult.sizeBytes !== undefined
                          ? ` · ${formatBytes(probeResult.sizeBytes)}`
                          : ''}
                        {probeResult.durationSec !== null && probeResult.durationSec !== undefined
                          ? ` · ${formatDuration(probeResult.durationSec)}`
                          : ''}
                      </p>
                    </div>
                  )}

                  {!probing && probeError && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-lg bg-status-bg-rejected border border-status-rejected/25 flex items-center gap-2 text-xs text-status-rejected"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{probeError}</span>
                    </div>
                  )}

                  {folderPickerOpen && (
                    <div className="border border-edge rounded-xl bg-surface-sunken p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-ink">
                        <span>Course Drive Folder Videos</span>
                        <button
                          type="button"
                          onClick={() => setFolderPickerOpen(false)}
                          className="text-ink-muted hover:text-ink text-xs px-2 py-1"
                        >
                          Close
                        </button>
                      </div>
                      {folderLoading ? (
                        <div className="py-4 text-center text-xs text-ink-muted flex items-center justify-center gap-2">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-brand" />
                          Loading folder videos...
                        </div>
                      ) : folderError ? (
                        <p className="text-xs text-status-rejected">{folderError}</p>
                      ) : folderVideos.length === 0 ? (
                        <p className="text-xs text-ink-muted py-2">
                          No videos found in this course&apos;s Drive folder.
                        </p>
                      ) : (
                        <div className="max-h-44 overflow-y-auto divide-y divide-edge border border-edge rounded-lg bg-surface">
                          {folderVideos.map((vid) => (
                            <button
                              key={vid.driveFileId}
                              type="button"
                              onClick={() => handlePickFolderVideo(vid)}
                              className="w-full text-left p-2.5 min-h-[44px] flex items-center justify-between gap-2 hover:bg-surface-sunken transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-ink truncate">{vid.name}</p>
                                <p className="text-[11px] font-mono tabular-nums text-ink-muted">
                                  {formatBytes(vid.sizeBytes)}
                                  {vid.durationSec !== null && vid.durationSec !== undefined
                                    ? ` · ${formatDuration(vid.durationSec)}`
                                    : ''}
                                </p>
                              </div>
                              {vid.alreadyLinked ? (
                                <span className="badge badge-draft shrink-0">Linked</span>
                              ) : (
                                <span className="text-xs font-semibold text-brand shrink-0">Select</span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <p className="text-[11px] text-ink-muted">
                    Students stream this video securely through Cloudflare R2 cache. Raw Drive links are never exposed.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1" htmlFor="l-url">
                {type === 'YOUTUBE' ? 'YouTube URL or Video ID' : 'Resource URL'}
              </label>
              <input
                id="l-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="input text-sm min-h-[44px]"
                placeholder="https://..."
              />
            </div>
          )}

          {saveError && (
            <div
              role="alert"
              className="p-2.5 rounded-lg bg-status-bg-rejected border border-status-rejected/25 flex items-center gap-2 text-xs text-status-rejected"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-edge">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={isSaving}
              className="btn btn-secondary min-h-[44px] px-4 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="btn btn-primary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isSaving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </Dialog>

      <PlaylistImportModal
        open={playlistModalOpen}
        onClose={() => setPlaylistModalOpen(false)}
        onImport={handlePlaylistImport}
        isImporting={isImporting}
      />
    </div>
  );
};

export default LessonListEditor;
