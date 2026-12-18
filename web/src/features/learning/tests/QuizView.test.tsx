import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { QuizView } from '../components/QuizView';
import { CoursesGridPage } from '../pages/CoursesGridPage';
import { learningApi } from '../api';
import type { QuizDetailResponse, QuizAttemptResult } from '../types';

vi.mock('../api', () => ({
  learningApi: {
    getCourses: vi.fn(),
  },
}));

const quizA: QuizDetailResponse = {
  id: 'quiz-a',
  courseId: 'course-1',
  lessonId: 'lesson-a',
  opensAt: null,
  dueAt: null,
  maxAttempts: 3,
  timeLimitMin: 1,
  passPercent: 70,
  showAnswers: 'AFTER_SUBMIT',
  totalPoints: 1,
  attemptsUsed: 0,
  bestScore: null,
  passed: false,
  questions: [
    {
      id: 'q-a1',
      order: 1,
      type: 'SINGLE',
      text: 'Question A?',
      points: 1,
      options: [
        { id: 'opt-a1', order: 1, text: 'Alpha' },
        { id: 'opt-a2', order: 2, text: 'Beta' },
      ],
    },
  ],
};

const quizB: QuizDetailResponse = {
  ...quizA,
  id: 'quiz-b',
  lessonId: 'lesson-b',
  timeLimitMin: null,
  questions: [
    {
      id: 'q-b1',
      order: 1,
      type: 'SINGLE',
      text: 'Question B?',
      points: 1,
      options: [
        { id: 'opt-b1', order: 1, text: 'Gamma' },
        { id: 'opt-b2', order: 2, text: 'Delta' },
      ],
    },
  ],
};

describe('QuizView & CoursesGridPage regression tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('resets selected answers across quiz.id changes and exposes radio semantics', () => {
    const onSubmit = vi.fn();
    const { rerender } = render(<QuizView quiz={quizA} onSubmit={onSubmit} />);

    const alphaRadio = screen.getByRole('radio', { name: 'Alpha' });
    expect(alphaRadio).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(alphaRadio);
    expect(alphaRadio).toHaveAttribute('aria-checked', 'true');

    rerender(<QuizView quiz={quizB} onSubmit={onSubmit} />);
    const gammaRadio = screen.getByRole('radio', { name: 'Gamma' });
    expect(gammaRadio).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('button', { name: /submit quiz/i })).toBeDisabled();
  });

  it('ticks down without recreating setInterval every second and auto-submits at 0', async () => {
    vi.useFakeTimers();
    const setIntervalSpy = vi.spyOn(window, 'setInterval');
    const result: QuizAttemptResult = {
      attemptId: 'att-1',
      score: 0,
      maxScore: 1,
      scorePercent: 0,
      passed: false,
      submittedAt: new Date().toISOString(),
    };
    const onSubmit = vi.fn().mockResolvedValue(result);

    const startedAt = new Date(Date.now() - 57_000).toISOString(); // 3s left
    render(<QuizView quiz={quizA} startedAt={startedAt} onSubmit={onSubmit} />);

    expect(screen.getByText('0:03')).toBeInTheDocument();
    const intervalCallsAtMount = setIntervalSpy.mock.calls.length;

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText('0:02')).toBeInTheDocument();
    expect(setIntervalSpy.mock.calls.length).toBe(intervalCallsAtMount);

    await act(async () => {
      vi.advanceTimersByTime(2000);
      await Promise.resolve();
    });

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('displays error state and retry when quiz submit fails', async () => {
    const onSubmit = vi.fn().mockRejectedValueOnce(new Error('Submission failed'));
    render(<QuizView quiz={quizA} onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('radio', { name: 'Alpha' }));
    fireEvent.click(screen.getByRole('button', { name: /submit quiz/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Submission failed');
  });

  it('CoursesGridPage passes ?filter=top to API and sanitizes invalid ?page=', async () => {
    vi.mocked(learningApi.getCourses).mockResolvedValue({
      courses: [],
      pagination: { page: 1, limit: 12, total: 0, totalPages: 1 },
    });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/learning/courses?filter=top&page=notanumber']}>
          <CoursesGridPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(learningApi.getCourses).toHaveBeenCalledWith(
        expect.objectContaining({ filter: 'top', page: 1 }),
      );
    });
    expect(screen.getByText('Page 1 / 1')).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: /search courses/i })).toBeInTheDocument();
  });
});
