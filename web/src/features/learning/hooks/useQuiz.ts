import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { learningApi } from '../api';
import { QuizDetailResponse, QuizStartResponse, QuizAttemptResult } from '../types';

export function useQuizQuery(quizId: string) {
  return useQuery<QuizDetailResponse>({
    queryKey: ['learning', 'quiz', quizId],
    queryFn: () => learningApi.getQuiz(quizId),
    enabled: Boolean(quizId),
    staleTime: 10 * 60_000,
  });
}

export function useStartQuizMutation() {
  return useMutation<QuizStartResponse, Error, string>({
    mutationFn: (quizId) => learningApi.startQuiz(quizId),
  });
}

export function useSubmitQuizMutation(quizId?: string) {
  const queryClient = useQueryClient();

  return useMutation<
    QuizAttemptResult,
    Error,
    { attemptId: string; answers: Array<{ questionId: string; selectedOptionIds: string[] }> }
  >({
    mutationFn: (data) => {
      const targetQuizId = quizId || '';
      return learningApi.submitQuiz(targetQuizId, data);
    },
    onSuccess: () => {
      if (quizId) {
        queryClient.invalidateQueries({ queryKey: ['learning', 'quiz', quizId] });
        queryClient.invalidateQueries({ queryKey: ['learning', 'quiz-attempts', quizId] });
      }
      queryClient.invalidateQueries({ queryKey: ['learning', 'courses'] });
      queryClient.invalidateQueries({ queryKey: ['learning', 'home'] });
      queryClient.invalidateQueries({ queryKey: ['learning', 'my-learning'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
