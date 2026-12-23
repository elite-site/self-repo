import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { safeUrl } from '@/shared/utils/safeUrl';
import {
  ArrowLeft,
  Users,
  Edit3,
  Calendar,
  Sparkles,
  FolderOpen,
  ExternalLink,
  Zap,
  Link2,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  useAdminCourseDetailQuery,
  useAddLessonMutation,
  useBulkAddLessonsMutation,
  useUpdateLessonMutation,
  useDeleteLessonMutation,
  useReorderLessonsMutation,
  usePrewarmLessonVideoMutation,
} from '../hooks/useAdminLessons';
import {
  useUpdateCourseMutation,
  useBindCourseDriveFolderMutation,
  usePrewarmCourseVideosMutation,
} from '../hooks/useAdminCourses';
import { useSaveQuizMutation } from '../hooks/useAdminQuiz';
import { CourseFormModal } from '../components/CourseFormModal';
import { LessonListEditor } from '../components/LessonListEditor';
import { AssignModal } from '../components/AssignModal';
import { InlineQuizBuilder } from '../components/InlineQuizBuilder';
import { DriveFolderImportModal } from '../components/DriveFolderImportModal';
import { AdminLessonItem, CoursePrewarmResult } from '../types';
import { BentoCard, CountUpNumber, KineticHeading, MorphAccordion } from '@/shared/motion';

export const AdminCourseEditPage: React.FC = () => {
  const { id: paramId, courseId: paramCourseId } = useParams<{ id?: string; courseId?: string }>();
  const courseId = paramId || paramCourseId || '';
  const navigate = useNavigate();
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [driveBrowserOpen, setDriveBrowserOpen] = useState(false);
  const [quizLesson, setQuizLesson] = useState<AdminLessonItem | null>(null);

  // Course Drive Folder controls
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [folderUrlInput, setFolderUrlInput] = useState('');
  const [folderError, setFolderError] = useState<string | null>(null);
  const [prewarmResult, setPrewarmResult] = useState<CoursePrewarmResult | null>(null);
  const [prewarmError, setPrewarmError] = useState<string | null>(null);
  const [prewarmingLessonId, setPrewarmingLessonId] = useState<string | null>(null);

  const { data: course, isLoading, isError, refetch } = useAdminCourseDetailQuery(courseId);
  const updateCourseMutation = useUpdateCourseMutation();
  const bindDriveFolderMutation = useBindCourseDriveFolderMutation(courseId);
  const prewarmCourseMutation = usePrewarmCourseVideosMutation(courseId);
  const prewarmLessonMutation = usePrewarmLessonVideoMutation(courseId);

  const addLessonMutation = useAddLessonMutation(courseId);
  const bulkAddLessonsMutation = useBulkAddLessonsMutation(courseId);
  const updateLessonMutation = useUpdateLessonMutation(courseId);
  const deleteLessonMutation = useDeleteLessonMutation(courseId);
  const reorderLessonsMutation = useReorderLessonsMutation(courseId);
  const saveQuizMutation = useSaveQuizMutation(courseId);

  if (isError) {
    return (
      <div role="alert" className="p-8 text-center space-y-3">
        <p className="text-sm text-status-rejected">Failed to load course details.</p>
        <button type="button" onClick={() => void refetch()} className="btn btn-secondary min-h-[44px] px-4 text-xs">
          Retry
        </button>
      </div>
    );
  }

  if (isLoading || !course) {
    return <div className="p-8 text-center text-xs text-ink-muted">Loading course details...</div>;
  }

  const isOverdue = course.dueAt && new Date(course.dueAt) < new Date();
  const lessonCount = course.lessons?.length ?? course.lessonCount ?? 0;
  const hasDriveFolder = Boolean(course.hasDriveFolder || course.driveFolderId);
  const driveVideoCount = (course.lessons ?? []).filter((l) => l.type === 'VIDEO' && l.hasVideo).length;

  const handleCreateFolder = async () => {
    setFolderError(null);
    try {
      await bindDriveFolderMutation.mutateAsync({});
      setShowLinkInput(false);
      setFolderUrlInput('');
    } catch (err: any) {
      setFolderError(err?.message || 'Failed to create course Google Drive folder.');
    }
  };

  const handleLinkExistingFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderUrlInput.trim()) return;
    setFolderError(null);
    try {
      await bindDriveFolderMutation.mutateAsync({ driveFolderUrl: folderUrlInput.trim() });
      setShowLinkInput(false);
      setFolderUrlInput('');
    } catch (err: any) {
      setFolderError(err?.message || 'Failed to link Google Drive folder.');
    }
  };

  const handlePrewarmAll = async () => {
    setPrewarmError(null);
    setPrewarmResult(null);
    try {
      const res = await prewarmCourseMutation.mutateAsync({ limit: 50 });
      setPrewarmResult(res);
    } catch (err: any) {
      setPrewarmError(err?.message || 'Failed to pre-warm course videos to R2.');
    }
  };

  const handlePrewarmSingleLesson = async (lessonId: string) => {
    setPrewarmError(null);
    setPrewarmingLessonId(lessonId);
    try {
      await prewarmLessonMutation.mutateAsync(lessonId);
    } catch (err: any) {
      setPrewarmError(err?.message || 'Failed to pre-warm lesson video.');
    } finally {
      setPrewarmingLessonId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-edge pb-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => navigate('/admin/learning')}
            className="btn btn-ghost min-h-[44px] min-w-[44px] p-2 shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <KineticHeading
            kicker="CURRICULUM STUDIO"
            subtitle={
              <span>
                {course.category || 'General'} • {course.level || 'Beginner'} •{' '}
                <span className="font-semibold text-ink">{course.status}</span>
                {course.instructor && ` • Instructor: ${course.instructor}`}
              </span>
            }
          >
            {course.title}
          </KineticHeading>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCourseModalOpen(true)}
            className="btn btn-secondary min-h-[44px] px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" /> Edit Metadata &amp; Options
          </button>
          <button
            type="button"
            onClick={() => setAssignModalOpen(true)}
            className="btn btn-primary min-h-[44px] px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" /> Assign Course
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <BentoCard className="p-4">
          <span className="text-xs text-ink-muted block">Lessons</span>
          <CountUpNumber value={lessonCount} className="mt-1 block text-xl font-bold text-ink" />
        </BentoCard>
        <BentoCard className="p-4">
          <span className="text-xs text-ink-muted block">Enrolled</span>
          <CountUpNumber value={course.enrollmentCount ?? 0} className="mt-1 block text-xl font-bold text-brand" />
        </BentoCard>
        <BentoCard className="p-4">
          <span className="text-xs text-ink-muted block">Estimated Hours</span>
          <span className="mt-1 block font-mono tabular-nums text-xl font-bold text-ink">
            {course.estimatedHours ?? '—'}h
          </span>
        </BentoCard>
        <BentoCard className="p-4">
          <span className="text-xs text-ink-muted block">Enrolment Mode</span>
          <span className="mt-1 block font-ui text-sm font-bold text-ink">
            {course.enrolment === 'ASSIGNED_ONLY' ? 'Assigned Only' : 'Open Enrolment'}
          </span>
        </BentoCard>
      </div>

      {/* Course Drive Folder Vault Bar */}
      <BentoCard className="p-4 space-y-3" hoverLift={false}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-brand">
                DRIVE LECTURE VAULT
              </span>
              {hasDriveFolder ? (
                <span className="badge badge-approved">Folder Connected</span>
              ) : (
                <span className="badge badge-draft">Not Linked</span>
              )}
              {course.driveFolderId && (
                <span className="font-mono text-xs text-ink-muted truncate">
                  ID: {course.driveFolderId}
                </span>
              )}
            </div>
            <p className="text-xs text-ink-secondary">
              {hasDriveFolder
                ? `Dedicated Google Drive folder for ${course.slug} lecture videos (${driveVideoCount} linked in syllabus).`
                : `Create a Courses/${course.slug} folder in Google Drive or link an existing shared folder.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasDriveFolder ? (
              <>
                {safeUrl(course.driveFolderUrl) && (
                  <a
                    href={safeUrl(course.driveFolderUrl)!}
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
                  onClick={() => setDriveBrowserOpen(true)}
                  className="btn btn-secondary min-h-[44px] px-3 text-xs inline-flex items-center gap-1.5"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                  Browse Drive Folder
                </button>
                <button
                  type="button"
                  onClick={() => void handlePrewarmAll()}
                  disabled={prewarmCourseMutation.isPending || driveVideoCount === 0}
                  className="btn btn-primary min-h-[44px] px-3 text-xs inline-flex items-center gap-1.5"
                >
                  {prewarmCourseMutation.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  Pre-warm All Videos to R2
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowLinkInput((prev) => !prev);
                    setFolderError(null);
                  }}
                  className="btn btn-ghost min-h-[44px] px-3 text-xs inline-flex items-center gap-1.5"
                >
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {showLinkInput ? 'Hide Link' : 'Change Folder'}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void handleCreateFolder()}
                  disabled={bindDriveFolderMutation.isPending}
                  className="btn btn-primary min-h-[44px] px-3.5 text-xs inline-flex items-center gap-1.5"
                >
                  {bindDriveFolderMutation.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  Create / Link Folder
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowLinkInput((prev) => !prev);
                    setFolderError(null);
                  }}
                  className="btn btn-secondary min-h-[44px] px-3.5 text-xs inline-flex items-center gap-1.5"
                >
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Link Existing URL
                </button>
              </>
            )}
          </div>
        </div>

        {showLinkInput && (
          <form
            onSubmit={(e) => void handleLinkExistingFolder(e)}
            className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-edge"
          >
            <input
              type="text"
              value={folderUrlInput}
              onChange={(e) => {
                setFolderUrlInput(e.target.value);
                setFolderError(null);
              }}
              placeholder="Paste shared Google Drive folder URL or ID..."
              className="input text-xs font-mono flex-1 min-h-[44px]"
              aria-label="Google Drive Folder URL or ID"
            />
            <button
              type="submit"
              disabled={bindDriveFolderMutation.isPending || !folderUrlInput.trim()}
              className="btn btn-primary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5 shrink-0"
            >
              {bindDriveFolderMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Bind Folder
            </button>
          </form>
        )}

        {(folderError || prewarmError) && (
          <div
            role="alert"
            className="p-2.5 rounded-lg bg-status-bg-rejected border border-status-rejected/25 flex items-center gap-2 text-xs text-status-rejected"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{folderError || prewarmError}</span>
          </div>
        )}

        {prewarmResult && (
          <div className="p-2.5 rounded-lg bg-status-bg-approved border border-status-approved/25 flex flex-wrap items-center gap-2 text-xs text-status-approved font-mono tabular-nums">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Pre-warm queued for {prewarmResult.totalTargeted} lesson(s): {prewarmResult.readyCount} ready,{' '}
              {prewarmResult.preparingCount} preparing, {prewarmResult.skippedCount} skipped.
            </span>
          </div>
        )}
      </BentoCard>

      <MorphAccordion
        title="Course Overview & Syllabus Metadata"
        subtitle={`Slug: ${course.slug}`}
        badge={<span className="badge badge-draft font-mono text-xs">{course.status}</span>}
        defaultOpen
      >
        <div className="space-y-3">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div className="flex-1">
              <p className="text-xs text-ink-secondary leading-relaxed">{course.description || 'No description provided.'}</p>
            </div>
            {course.thumbnailUrl && (
              <img src={course.thumbnailUrl} alt={course.title} className="w-32 h-20 object-cover rounded-lg border border-edge shrink-0" loading="lazy" decoding="async" />
            )}
          </div>

          {course.skills && course.skills.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-xs font-medium text-ink-muted flex items-center gap-1"><Sparkles className="w-3 h-3 text-brand" /> Skills:</span>
              {course.skills.map((s, i) => (
                <span key={i} className="badge badge-draft text-xs font-mono">{s}</span>
              ))}
            </div>
          )}

          {(course.outcomes || course.prerequisites) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-edge text-xs">
              {course.outcomes && (
                <div>
                  <strong className="text-ink font-semibold block mb-0.5">What Students Will Learn:</strong>
                  <p className="text-ink-muted whitespace-pre-line text-xs">{course.outcomes}</p>
                </div>
              )}
              {course.prerequisites && (
                <div>
                  <strong className="text-ink font-semibold block mb-0.5">Prerequisites:</strong>
                  <p className="text-ink-muted whitespace-pre-line text-xs">{course.prerequisites}</p>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted border-t border-edge pt-2 font-mono tabular-nums">
            <span>Slug: <strong className="text-ink">{course.slug}</strong></span>
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              Deadline: {course.dueAt ? (
                <strong className={isOverdue ? 'text-status-rejected font-semibold' : 'text-ink'}>
                  {new Date(course.dueAt).toLocaleString()} {isOverdue && '(Overdue)'}
                </strong>
              ) : (
                <span>No deadline set</span>
              )}
            </span>
          </div>
        </div>
      </MorphAccordion>

      {quizLesson ? (
        <InlineQuizBuilder
          quiz={quizLesson.quiz}
          lessonId={quizLesson.id}
          courseId={courseId}
          onSave={async (q) => { await saveQuizMutation.mutateAsync(q); setQuizLesson(null); }}
          onCancel={() => setQuizLesson(null)}
          isSaving={saveQuizMutation.isPending}
        />
      ) : (
        <MorphAccordion
          title="Curriculum Modules & Lessons"
          subtitle="Reorder sequence, upload Drive lectures, import playlists, or open inline quiz builder"
          badge={<span className="badge badge-approved font-mono text-xs">{lessonCount} items</span>}
          defaultOpen
        >
          <LessonListEditor
            courseId={course.id}
            hasDriveFolder={hasDriveFolder}
            lessons={course.lessons ?? []}
            onReorder={(ids) => reorderLessonsMutation.mutate(ids)}
            onAddLesson={async (data) => {
              await addLessonMutation.mutateAsync(data);
            }}
            onBulkAddLessons={async (lessons) => {
              await bulkAddLessonsMutation.mutateAsync(lessons);
            }}
            onEditLesson={async (id, data) => {
              await updateLessonMutation.mutateAsync({ lessonId: id, data });
            }}
            onDeleteLesson={async (id) => {
              await deleteLessonMutation.mutateAsync(id);
            }}
            onOpenQuizBuilder={(lesson) => setQuizLesson(lesson)}
            onPrewarmLesson={handlePrewarmSingleLesson}
            prewarmingLessonId={prewarmingLessonId}
          />
        </MorphAccordion>
      )}

      <CourseFormModal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        course={course}
        onSubmit={async (data) => { await updateCourseMutation.mutateAsync({ id: course.id, data }); setCourseModalOpen(false); }}
        isSubmitting={updateCourseMutation.isPending}
      />
      <AssignModal open={assignModalOpen} onClose={() => setAssignModalOpen(false)} courseId={course.id} courseTitle={course.title} />
      <DriveFolderImportModal
        open={driveBrowserOpen}
        onClose={() => setDriveBrowserOpen(false)}
        courseId={course.id}
        existingLessonCount={lessonCount}
        onImport={async (importedLessons) => {
          await bulkAddLessonsMutation.mutateAsync(importedLessons);
        }}
        isImporting={bulkAddLessonsMutation.isPending}
      />
    </div>
  );
};

export default AdminCourseEditPage;
