import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import {
  useLessonQuery,
  useCourseDetailQuery,
  useLessonProgressMutation,
  useLessonTranscriptQuery,
  useQuizQuery,
  useStartQuizMutation,
  useSubmitQuizMutation,
  useNextLessonPrewarm,
} from '../hooks';
import { useLessonShortcuts } from '../hooks/useLessonShortcuts';
import { learningApi } from '../api';
import {
  YouTubePlayer,
  YouTubePlayerHandle,
  VideoLessonPlayer,
  TranscriptViewer,
  NotesView,
  QuizView,
  LessonSidebar,
  LessonNavigator,
} from '../components';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/shared/ui/Tabs';
import { Button, buttonVariants } from '@/shared/ui/Button';
import { Skeleton } from '@/shared/ui/Skeleton';
import { ErrorState } from '@/shared/ui/ErrorState';
import { SparkMascot } from '@/shared/mascot';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { transitionReduced } from '@/shared/lib/motion';
import { celebrate } from '@/shared/lib/celebrate';
import { cn } from '@/shared/lib/cn';
import { safeUrl } from '@/shared/utils/safeUrl';
// formatDuration lives in lib/timecode — the local duplicate has been removed (DRY-2).

export const LessonPlayerPage: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const params = useParams<{ id?: string; lessonId?: string }>();
  const lessonId = params.lessonId || params.id || '';
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    data: rawLesson,
    isLoading,
    isError,
    error,
    refetch,
  } = useLessonQuery(lessonId);
  const lesson = rawLesson && rawLesson.id === lessonId ? rawLesson : undefined;
  const { data: courseData } = useCourseDetailQuery(
    lesson?.courseSlug || lesson?.courseId || '',
  );
  const supportsTranscriptFetch = lesson?.type === 'YOUTUBE' || lesson?.type === 'VIDEO';
  const { data: transcriptData, isLoading: isTranscriptLoading } =
    useLessonTranscriptQuery(supportsTranscriptFetch ? lessonId : '');
  const progressMutation = useLessonProgressMutation(
    lesson?.courseSlug || lesson?.courseId,
  );
  const { data: quizData } = useQuizQuery(lesson?.quizId || '');
  const startQuizMutation = useStartQuizMutation();
  const submitQuizMutation = useSubmitQuizMutation(lesson?.quizId || undefined);

  const [quizAttempt, setQuizAttempt] = useState<{
    quizId: string;
    attemptId: string;
    startedAt: string;
  } | null>(null);
  const [quizStartError, setQuizStartError] = useState<string | null>(null);
  const startedQuizForRef = useRef<string | null>(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [playbackState, setPlaybackState] = useState<{
    currentTime: number;
    durationSec: number;
    isEnded: boolean;
  }>({ currentTime: 0, durationSec: 0, isEnded: false });
  const [isTheater, setIsTheater] = useState(false);
  const [activeTab, setActiveTab] = useState('transcript');
  const userPickedTabForLessonRef = useRef<string | null>(null);
  const playerRef = useRef<YouTubePlayerHandle | null>(null);

  const allLessons = courseData?.course?.lessons ?? [];
  const courseProgressPercent = courseData?.enrollment?.progressPercent ?? 0;
  const nextLessonSummary = lesson?.nextLessonId
    ? allLessons.find((l) => l.id === lesson.nextLessonId)
    : undefined;

  useNextLessonPrewarm({
    currentLessonId: lesson?.id || '',
    nextLessonId: lesson?.nextLessonId,
    nextLessonType: nextLessonSummary?.type,
    currentTime: playbackState.currentTime,
    durationSec: playbackState.durationSec || lesson?.durationSec || 0,
    isEnded: playbackState.isEnded,
  });

  // ── Navigation callbacks ─────────────────────────────────────────────────
  const handleGoNext = useCallback(() => {
    if (lesson?.nextLessonId) {
      navigate(`/learning/lessons/${lesson.nextLessonId}`);
    }
  }, [lesson?.nextLessonId, navigate]);

  const handleGoPrevious = useCallback(() => {
    if (lesson?.prevLessonId) {
      navigate(`/learning/lessons/${lesson.prevLessonId}`);
    }
  }, [lesson?.prevLessonId, navigate]);

  // Shift+N / Shift+P lesson shortcuts — ignored while typing in inputs.
  useLessonShortcuts({
    onNext: handleGoNext,
    onPrevious: handleGoPrevious,
    enabled: !!lesson,
  });

  // Sync initial watched time on lesson load
  useEffect(() => {
    const startSec = lesson?.progress?.secondsWatched ?? 0;
    setCurrentTime(startSec);
    setPlaybackState({
      currentTime: startSec,
      durationSec: lesson?.durationSec ?? 0,
      isEnded: false,
    });
  }, [lesson?.id, lesson?.durationSec, lesson?.progress?.secondsWatched]);

  // Prefetch adjacent lessons so next/prev transitions are instantaneous
  useEffect(() => {
    if (!lesson) return;
    if (lesson.nextLessonId) {
      void queryClient.prefetchQuery({
        queryKey: ['learning', 'lesson', lesson.nextLessonId],
        queryFn: () => learningApi.getLesson(lesson.nextLessonId!),
        staleTime: 5 * 60_000,
      });
      if (nextLessonSummary?.type === 'YOUTUBE') {
        void queryClient.prefetchQuery({
          queryKey: ['learning', 'transcript', lesson.nextLessonId],
          queryFn: () => learningApi.getLessonTranscript(lesson.nextLessonId!),
          staleTime: 30 * 60_000,
        });
      }
    }
    if (lesson.prevLessonId) {
      void queryClient.prefetchQuery({
        queryKey: ['learning', 'lesson', lesson.prevLessonId],
        queryFn: () => learningApi.getLesson(lesson.prevLessonId!),
        staleTime: 5 * 60_000,
      });
    }
  }, [lesson, nextLessonSummary?.type, queryClient]);

  // Reset activeTab cleanly when lesson.id changes
  useEffect(() => {
    if (!lesson) return;
    userPickedTabForLessonRef.current = null;
    setActiveTab(lesson.type === 'YOUTUBE' ? 'transcript' : 'syllabus');
  }, [lesson?.id, lesson?.type]);

  const hasVideoTranscript =
    lesson?.type === 'VIDEO' &&
    Boolean(transcriptData?.available && (transcriptData.segments?.length ?? 0) > 0);
  const showTranscriptTab = lesson?.type === 'YOUTUBE' || hasVideoTranscript;

  // Adjust active tab if transcript is unavailable on YouTube or becomes available on VIDEO
  useEffect(() => {
    if (!lesson) return;
    if (
      lesson.type === 'YOUTUBE' &&
      !isTranscriptLoading &&
      transcriptData &&
      !transcriptData.available &&
      activeTab === 'transcript'
    ) {
      setActiveTab('syllabus');
    } else if (
      hasVideoTranscript &&
      userPickedTabForLessonRef.current !== lesson.id &&
      activeTab !== 'transcript'
    ) {
      setActiveTab('transcript');
    }
  }, [lesson, activeTab, isTranscriptLoading, transcriptData, hasVideoTranscript]);

  // Start a server quiz attempt when opening a quiz lesson
  const startQuizAttempt = useCallback(
    (quizId: string) => {
      setQuizStartError(null);
      startQuizMutation
        .mutateAsync(quizId)
        .then((res) => {
          setQuizAttempt({ quizId, attemptId: res.attemptId, startedAt: res.startedAt });
        })
        .catch((err) => {
          setQuizStartError(
            err instanceof Error ? err.message : 'Unable to start quiz attempt.',
          );
        });
    },
    [startQuizMutation],
  );

  useEffect(() => {
    if (lesson?.type !== 'QUIZ' || !quizData) return;
    if (startedQuizForRef.current === quizData.id) return;
    if (quizData.attemptsUsed >= quizData.maxAttempts) return;
    startedQuizForRef.current = quizData.id;
    startQuizAttempt(quizData.id);
  }, [lesson?.type, quizData, startQuizAttempt]);

  const handleProgress = useCallback(
    (
      secondsOrProgress: number | { secondsWatched: number; maxPositionSec?: number; completed?: boolean },
      completedArg?: boolean,
    ) => {
      if (!lesson) return;
      const seconds = typeof secondsOrProgress === 'number' ? secondsOrProgress : secondsOrProgress.secondsWatched;
      const maxPos = typeof secondsOrProgress === 'number' ? secondsOrProgress : (secondsOrProgress.maxPositionSec ?? seconds);
      const completed = typeof secondsOrProgress === 'number' ? Boolean(completedArg) : Boolean(secondsOrProgress.completed);

      const shouldCelebrateOptimistically = completed && !lesson.progress.completed;
      if (shouldCelebrateOptimistically) {
        void celebrate('success');
      }
      progressMutation.mutate(
        {
          lessonId: lesson.id,
          data: {
            secondsWatched: seconds,
            maxPositionSec: maxPos,
            completed,
          },
        },
        {
          onSuccess: (res) => {
            if (!shouldCelebrateOptimistically && res?.completed && !lesson.progress.completed) {
              void celebrate('success');
            }
          },
        },
      );
    },
    [lesson, progressMutation],
  );

  const handleMarkAsComplete = useCallback(() => {
    if (!lesson) return;
    void celebrate('success');
    handleProgress(lesson.durationSec || 60, true);
  }, [lesson, handleProgress]);

  const handleSeek = useCallback((seconds: number) => {
    setCurrentTime(seconds);
    playerRef.current?.seekTo(seconds);
  }, []);

  const handleVideoPlaybackProgress = useCallback(
    (state: { currentTime: number; durationSec: number; isEnded: boolean }) => {
      setPlaybackState(state);
    },
    [],
  );

  if ((isLoading || (Boolean(lessonId) && !lesson)) && !isError) {
    return (
      <div
        className="grid grid-cols-1 gap-6 p-4 lg:grid-cols-12 lg:p-8"
        aria-busy="true"
        aria-label="Loading lesson"
      >
        <Skeleton className="h-96 rounded-xl lg:col-span-8" />
        <Skeleton className="h-96 rounded-xl lg:col-span-4" />
      </div>
    );
  }

  if (isError || !lesson) {
    return (
      <div className="mx-auto max-w-4xl p-6 sm:p-12">
        <ErrorState
          title="Could not load lesson"
          message={
            error instanceof Error
              ? error.message
              : !lessonId
              ? 'No lesson ID was provided in the URL.'
              : 'The requested lesson could not be found or you do not have permission to view it.'
          }
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const renderTabs = (tabClassName?: string) => (
    <Tabs
      value={activeTab}
      onValueChange={(val) => {
        userPickedTabForLessonRef.current = lesson.id;
        setActiveTab(val);
      }}
      defaultValue={showTranscriptTab ? 'transcript' : 'syllabus'}
    >
      <TabsList label="Lesson content tabs" variant="line" className="mb-3">
        {showTranscriptTab && (
          <TabsTrigger value="transcript">Transcript</TabsTrigger>
        )}
        <TabsTrigger value="syllabus">Syllabus</TabsTrigger>
        <TabsTrigger value="notes">Notes</TabsTrigger>
      </TabsList>

      {showTranscriptTab && (
        <TabsContent value="transcript">
          <TranscriptViewer
            segments={transcriptData?.segments || []}
            currentTime={currentTime}
            onSeek={handleSeek}
            isLoading={isTranscriptLoading}
            available={transcriptData?.available}
            onViewSyllabus={() => setActiveTab('syllabus')}
            className={tabClassName}
          />
        </TabsContent>
      )}

      <TabsContent value="syllabus">
        <LessonSidebar
          lessons={allLessons}
          currentLessonId={lessonId}
          onSelectLesson={(id) => navigate(`/learning/lessons/${id}`)}
          courseTitle={lesson.courseTitle}
          className={tabClassName}
        />
      </TabsContent>

      <TabsContent value="notes">
        <div
          className={cn(
            'overflow-y-auto rounded-xl border border-edge bg-surface p-4 shadow-xs',
            tabClassName,
          )}
        >
          <NotesView notes={lesson.notes} className="border-0 p-0 shadow-none" />
        </div>
      </TabsContent>
    </Tabs>
  );

  const renderNavigator = () => (
    <LessonNavigator
      lesson={lesson}
      lessons={allLessons}
      courseProgressPercent={courseProgressPercent}
      onPrevious={handleGoPrevious}
      onNext={handleGoNext}
      onMarkAsCompleted={handleMarkAsComplete}
    />
  );

  const renderPlayerOrContent = () => (
    <div className="overflow-hidden rounded-xl bg-surface">
      {lesson.type === 'VIDEO' && (
        <VideoLessonPlayer
          key={lesson.id}
          lessonId={lesson.id}
          initialSeconds={lesson.progress.secondsWatched}
          initialCompleted={lesson.progress.completed}
          maxPositionSec={lesson.progress.maxPositionSec}
          durationSec={lesson.durationSec}
          onProgress={handleProgress}
          onTimeUpdate={setCurrentTime}
          onPlaybackProgress={handleVideoPlaybackProgress}
          onPlayerReady={(controller) => {
            playerRef.current = controller;
          }}
          isTheater={isTheater}
          onToggleTheater={() => setIsTheater((prev) => !prev)}
          nextLessonTitle={nextLessonSummary?.title}
          onNextLesson={lesson.nextLessonId ? handleGoNext : undefined}
        />
      )}
      {lesson.type === 'YOUTUBE' && lesson.youtubeVideoId && (
        <YouTubePlayer
          key={lesson.id}
          videoId={lesson.youtubeVideoId}
          lessonId={lesson.id}
          initialSeconds={lesson.progress.secondsWatched}
          initialCompleted={lesson.progress.completed}
          onProgress={handleProgress}
          onTimeUpdate={(sec) => {
            setCurrentTime(sec);
            setPlaybackState((prev) => ({ ...prev, currentTime: sec, isEnded: false }));
          }}
          onDuration={(dur) => {
            setPlaybackState((prev) => ({ ...prev, durationSec: dur }));
          }}
          onEnded={() => {
            setPlaybackState((prev) => ({ ...prev, isEnded: true }));
          }}
          onPlayerReady={(controller) => {
            playerRef.current = controller;
          }}
          isTheater={isTheater}
          onToggleTheater={() => setIsTheater((prev) => !prev)}
          maxPositionSec={lesson.progress.maxPositionSec}
          transcriptSegments={transcriptData?.segments}
          nextLessonTitle={nextLessonSummary?.title}
          onNextLesson={lesson.nextLessonId ? handleGoNext : undefined}
        />
      )}
      {lesson.type === 'NOTES' && <NotesView notes={lesson.notes} />}
      {lesson.type === 'QUIZ' && quizData && (
        quizStartError ? (
          <ErrorState
            title="Could not start quiz"
            message={quizStartError}
            onRetry={() => startQuizAttempt(quizData.id)}
          />
        ) : (
          <QuizView
            key={quizData.id}
            quiz={quizData}
            startedAt={quizAttempt?.quizId === quizData.id ? quizAttempt.startedAt : undefined}
            onSubmit={(answers) =>
              submitQuizMutation.mutateAsync({
                attemptId:
                  quizAttempt?.quizId === quizData.id ? quizAttempt.attemptId : `attempt-${quizData.id}`,
                answers,
              })
            }
          />
        )
      )}
      {lesson.type === 'LINK' && lesson.url && (() => {
        const safeLessonHref = safeUrl(lesson.url, { allowMailto: false });
        return (
          <div className="flex flex-col items-center justify-center rounded-xl border border-edge p-12 text-center">
            {safeLessonHref ? (
              <>
                <p className="mb-4 text-body-sm text-ink-secondary">
                  This lesson references an external resource.
                </p>
                <a
                  href={safeLessonHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: 'primary', className: 'gap-2' })}
                >
                  <span>Open External Resource</span>
                </a>
              </>
            ) : (
              <p className="text-body-sm text-ink-muted">
                This external resource link is unavailable or invalid.
              </p>
            )}
          </div>
        );
      })()}
    </div>
  );

  return (
    <div
      className={cn(
        'mx-auto flex flex-col gap-5 p-4 pb-12 sm:p-6 lg:p-8 transition-[max-width] duration-quick',
        isTheater ? 'max-w-[1680px]' : 'max-w-7xl',
      )}
    >
      {/* ── Top breadcrumb / theater toggle ─────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge pb-4">
        <Link
          to={`/learning/courses/${lesson.courseSlug || lesson.courseId}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-label-sm font-medium text-ink-secondary transition-colors hover:text-ink"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          <span>Back to {lesson.courseTitle}</span>
        </Link>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-2 rounded-full border border-edge bg-surface px-3 py-1">
            <SparkMascot
              mood={lesson.progress.completed ? 'celebrating' : 'reading'}
              compact
              className="size-6"
            />
            <span className="font-mono text-xs font-semibold text-ink-secondary">
              {lesson.progress.completed ? 'Completed' : 'In Focus'}
            </span>
          </div>

          {(lesson.type === 'YOUTUBE' || lesson.type === 'VIDEO') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsTheater((prev) => !prev)}
              className="hidden lg:inline-flex min-h-[44px] gap-1.5 text-label-sm text-ink-secondary hover:text-ink"
              aria-label={isTheater ? 'Exit theater mode' : 'Theater mode'}
              title={isTheater ? 'Exit theater mode' : 'Theater mode'}
            >
              {isTheater ? (
                <>
                  <Minimize2 className="size-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Exit Theater</span>
                </>
              ) : (
                <>
                  <Maximize2 className="size-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Theater Mode</span>
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Non-FLIP opacity/spacing container so toggling theater mode never distorts or remounts the video frame */}
      <motion.div
        initial={false}
        animate={{ opacity: 1 }}
        transition={shouldReduce ? transitionReduced : { duration: 0.2, ease: 'easeOut' }}
        className={cn(
          'grid grid-cols-1 items-start gap-6 transition-[gap] duration-quick',
          !isTheater && 'lg:grid-cols-12',
        )}
      >
        <div className={cn('space-y-4 min-w-0', !isTheater && 'lg:col-span-8')}>
          {renderPlayerOrContent()}
          {renderNavigator()}
        </div>

        <div className={cn('min-w-0', isTheater ? 'w-full' : 'lg:col-span-4 lg:sticky lg:top-20')}>
          {renderTabs(
            isTheater
              ? 'h-[440px] max-h-[65vh]'
              : 'h-[480px] lg:h-[calc(100vh-11rem)] lg:max-h-[680px]',
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default LessonPlayerPage;
