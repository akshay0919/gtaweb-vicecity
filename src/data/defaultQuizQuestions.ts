import { firstYearQuestions, type StaticQuizQuestion } from './firstYearQuestions';
import { secondYearQuestions } from './secondYearQuestions';
import type { QuizCategory, QuizOptionKey, QuizQuestion } from '../types/game';

const OPTION_KEYS: readonly QuizOptionKey[] = ['A', 'B', 'C', 'D'];

export function mapStaticQuestionsToQuizQuestions(
  list: StaticQuizQuestion[],
  category: QuizCategory
): QuizQuestion[] {
  const prefix = category === 'second_year' ? 'sy' : 'fy';
  return list.map((q) => ({
    id: `${prefix}_${q.id}`,
    category,
    orderIndex: q.id,
    question: q.question,
    optionA: q.options[0],
    optionB: q.options[1],
    optionC: q.options[2],
    optionD: q.options[3],
    correctOption: OPTION_KEYS[q.correctAnswer] ?? 'A',
    points: 100,
    createdAt: q.id,
  }));
}

export const DEFAULT_FIRST_YEAR_QUESTIONS: QuizQuestion[] = mapStaticQuestionsToQuizQuestions(
  firstYearQuestions,
  'first_year'
);

export const DEFAULT_SECOND_YEAR_QUESTIONS: QuizQuestion[] = mapStaticQuestionsToQuizQuestions(
  secondYearQuestions,
  'second_year'
);

export function getQuizQuestionsForCategory(category: QuizCategory): QuizQuestion[] {
  return category === 'second_year'
    ? DEFAULT_SECOND_YEAR_QUESTIONS
    : DEFAULT_FIRST_YEAR_QUESTIONS;
}
