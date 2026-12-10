import { FIRST_YEAR_QUESTIONS, type StaticQuizQuestion } from './firstYearQuestions';
import { SECOND_YEAR_QUESTIONS } from './secondYearQuestions';
import type { QuizCategory, QuizOptionKey, QuizQuestion } from '../types/game';

const OPTION_KEYS: QuizOptionKey[] = ['A', 'B', 'C', 'D'];
export const QUESTION_POINTS = 100;

function toQuizQuestion(q: StaticQuizQuestion, category: QuizCategory): QuizQuestion {
  return {
    id: String(q.id),
    category,
    orderIndex: q.id,
    question: q.question,
    optionA: q.options[0],
    optionB: q.options[1],
    optionC: q.options[2],
    optionD: q.options[3],
    correctOption: OPTION_KEYS[q.correctAnswer] ?? 'A',
    points: QUESTION_POINTS,
    createdAt: q.id,
  };
}

export const CODE_FIRST_YEAR_QUESTIONS: QuizQuestion[] = FIRST_YEAR_QUESTIONS.map((q) =>
  toQuizQuestion(q, 'first_year')
);

export const CODE_SECOND_YEAR_QUESTIONS: QuizQuestion[] = SECOND_YEAR_QUESTIONS.map((q) =>
  toQuizQuestion(q, 'second_year')
);

export function getCodeQuestionsByCategory(category?: QuizCategory): QuizQuestion[] {
  if (category === 'first_year') return CODE_FIRST_YEAR_QUESTIONS;
  if (category === 'second_year') return CODE_SECOND_YEAR_QUESTIONS;
  return [...CODE_FIRST_YEAR_QUESTIONS, ...CODE_SECOND_YEAR_QUESTIONS];
}
