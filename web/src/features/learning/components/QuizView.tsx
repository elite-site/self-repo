import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Timer, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { QuizDetailResponse, QuizAttemptResult } from '../types';
import { Badge } from '@/shared/ui/Badge';
import { ErrorState } from '@/shared/ui/ErrorState';
import { CountUpNumber, MorphActionButton } from '@/shared/motion';
import { SparkMascot } from '@/shared/mascot';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionNormal, transitionReduced } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/cn';
import { celebrate } from '@/shared/lib/celebrate';

export interface QuizViewProps {
  quiz: QuizDetailResponse;
  startedAt?: string;
  onSubmit: (answers: Array<{ questionId: string; selectedOptionIds: string[] }>) => Promise<QuizAttemptResult>;
  initialResult?: QuizAttemptResult | null;
  className?: string;
}

export const QuizView: React.FC<QuizViewProps> = ({
  quiz,
  startedAt,
  onSubmit,
  initialResult = null,
  className,
}) => {
  const shouldReduce = useReducedMotion();
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<QuizAttemptResult | null>(initialResult);
  const isTimed = Boolean(quiz.timeLimitMin && startedAt);
  const [timeLeft, setTimeLeft] = useState<number | null>(() => {
    if (!quiz.timeLimitMin || !startedAt) return null;
    const elapsed = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
    return Math.max(0, quiz.timeLimitMin * 60 - elapsed);
  });

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const autoSubmittedRef = useRef(false);

  // Reset state when quiz.id changes (even if parent forgets key={quiz.id})
  useEffect(() => {
    setAnswers({});
    setSubmitting(false);
    setSubmitError(null);
    setResult(initialResult);
    autoSubmittedRef.current = false;
    if (quiz.timeLimitMin && startedAt) {
      const elapsed = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
      setTimeLeft(Math.max(0, quiz.timeLimitMin * 60 - elapsed));
    } else {
      setTimeLeft(null);
    }
  }, [quiz.id, quiz.timeLimitMin, startedAt, initialResult]);

  useEffect(() => {
    if (!isTimed || result) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev === null || prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [isTimed, result]);

  const submitPayload = useCallback(
    async (sourceAnswers: Record<string, string[]>) => {
      setSubmitting(true);
      setSubmitError(null);
      try {
        const payload = quiz.questions.map((q) => ({
          questionId: q.id,
          selectedOptionIds: sourceAnswers[q.id] || [],
        }));
        const res = await onSubmit(payload);
        setResult(res);
        if (res?.passed) {
          void celebrate('complete');
        }
      } catch (err) {
        setSubmitError(
          err instanceof Error ? err.message : 'Failed to submit quiz. Please try again.',
        );
      } finally {
        setSubmitting(false);
      }
    },
    [quiz.questions, onSubmit],
  );

  // Auto-submit when countdown reaches 0
  useEffect(() => {
    if (!isTimed || timeLeft !== 0 || result || submitting || autoSubmittedRef.current) return;
    autoSubmittedRef.current = true;
    void submitPayload(answersRef.current);
  }, [isTimed, timeLeft, result, submitting, submitPayload]);

  const isLocked = Boolean(result) || (isTimed && timeLeft === 0);

  const handleSelectOption = (questionId: string, optionId: string, isMulti: boolean) => {
    if (isLocked) return;
    setAnswers((prev) => {
      const current = prev[questionId] || [];
      const next = isMulti
        ? current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId]
        : [optionId];
      return { ...prev, [questionId]: next };
    });
  };

  const allAnswered = useMemo(() => {
    return quiz.questions.length > 0 && quiz.questions.every((q) => (answers[q.id]?.length ?? 0) > 0);
  }, [quiz.questions, answers]);

  const handleSubmit = async () => {
    if (!allAnswered || submitting || result) return;
    await submitPayload(answers);
  };

  const reviewMap = useMemo(() => {
    const map = new Map<string, NonNullable<QuizAttemptResult['answersReview']>[number]>();
    result?.answersReview?.forEach((r) => map.set(r.questionId, r));
    return map;
  }, [result]);

  return (
    <div className={cn('surface rounded-2xl border border-edge p-6 space-y-6', className)}>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-edge pb-4">
        <div>
          <h3 className="font-heading text-xl font-bold text-ink">Quiz Assessment</h3>
          <p className="text-xs text-ink-muted font-mono tabular-nums">
            Passing score: {quiz.passPercent}% · {quiz.questions.length} questions
          </p>
        </div>
        {timeLeft !== null && !result && (
          <div className={cn('inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-sm font-semibold tabular-nums', timeLeft < 60 ? 'bg-danger-subtle text-danger' : 'bg-surface-sunken text-ink')}>
            <Timer className="size-4" aria-hidden="true" />
            <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
          </div>
        )}
        <AnimatePresence mode="wait">
          {result && (
            <motion.div
              key="quiz-result"
              initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
              className="flex items-center gap-3"
            >
              <SparkMascot mood={result.passed ? 'celebrating' : 'supportive'} compact className="size-10" />
              <Badge label={result.passed ? 'Passed' : 'Needs Retake'} variant={result.passed ? 'success' : 'danger'} />
              <span className="font-mono text-sm font-bold text-ink tabular-nums">
                <CountUpNumber value={result.score} duration={0.45} />/{result.maxScore} ({result.scorePercent}%)
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {submitError && (
        <ErrorState
          bare
          message={submitError}
          onRetry={() => void submitPayload(answers)}
        />
      )}

      <div className="space-y-6">
        {quiz.questions.map((q, idx) => {
          const rev = reviewMap.get(q.id);
          const sel = answers[q.id] || rev?.selectedOptionIds || [];
          const isMulti = q.type === 'MULTI';
          return (
            <motion.div
              key={q.id}
              initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={shouldReduce ? transitionReduced : { ...transitionNormal, delay: Math.min(idx * 0.04, 0.2) }}
              className="rounded-xl border border-edge bg-surface-raised p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm font-semibold text-ink">{idx + 1}. {q.text}</span>
                <span className="font-mono text-xs text-ink-muted shrink-0 tabular-nums">{q.points} pts</span>
              </div>
              <div
                className="grid gap-2"
                role={isMulti ? 'group' : 'radiogroup'}
                aria-label={q.text}
              >
                {q.options.map((opt) => {
                  const isChosen = sel.includes(opt.id);
                  const isCorrectOpt = Boolean(result && rev?.correctOptionIds?.includes(opt.id));
                  return (
                    <motion.button
                      key={opt.id}
                      type="button"
                      role={isMulti ? 'checkbox' : 'radio'}
                      aria-checked={isChosen}
                      disabled={isLocked}
                      whileTap={shouldReduce || isLocked ? undefined : { scale: 0.99 }}
                      onClick={() => handleSelectOption(q.id, opt.id, isMulti)}
                      className={cn(
                        'flex w-full min-h-[44px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors',
                        isChosen ? 'border-brand bg-brand-soft/30 font-medium text-ink' : 'border-edge bg-surface text-ink-secondary hover:bg-surface-sunken',
                        isCorrectOpt && 'border-success bg-success-subtle text-success',
                      )}
                    >
                      <span>{opt.text}</span>
                      {result && isChosen && (
                        rev?.isCorrect
                          ? <CheckCircle2 className="size-4 text-success shrink-0" aria-hidden="true" />
                          : <XCircle className="size-4 text-danger shrink-0" aria-hidden="true" />
                      )}
                    </motion.button>
                  );
                })}
              </div>
              <AnimatePresence>
                {rev?.explanation && (
                  <motion.div
                    initial={shouldReduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    animate={shouldReduce ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
                    transition={shouldReduce ? transitionReduced : transitionNormal}
                    className="flex items-start gap-1.5 rounded-lg bg-surface-sunken p-2.5 text-xs text-ink-secondary"
                  >
                    <AlertCircle className="size-4 text-info shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{rev.explanation}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      {!result && (
        <div className="pt-2 flex justify-end">
          <MorphActionButton
            status={submitting ? 'loading' : 'idle'}
            disabled={!allAnswered || submitting || isLocked}
            onClick={handleSubmit}
            label="Submit Quiz"
            loadingLabel="Submitting..."
          />
        </div>
      )}
    </div>
  );
};

export default QuizView;
