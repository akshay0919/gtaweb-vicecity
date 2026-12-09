import { isSupabaseConfigured, supabase } from './supabase';
import { DEFAULT_QUIZ_QUESTIONS } from '../data/defaultQuizQuestions';
import type {
  QuizAnswerRecord,
  QuizAttempt,
  QuizOptionKey,
  QuizQuestion,
  QuizSnapshotValue,
  TeamDocument,
} from '../types/game';

interface QuizQuestionRow {
  id: string;
  order_index: number;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: QuizOptionKey;
  points: number;
  created_at: number;
}

interface QuizAttemptRow {
  id: string;
  team_id: string;
  team_name: string;
  score: number;
  manual_adjustment: number;
  total_questions: number;
  started_at: number;
  submitted_at: number | null;
  time_taken_sec: number;
  completed: boolean;
  answers_snapshot: Record<string, QuizSnapshotValue>;
}

interface QuizAnswerRow {
  id: string;
  attempt_id: string;
  team_id: string;
  question_id: string;
  selected_option: QuizOptionKey;
  is_correct: boolean;
  updated_at: number;
}

const LOCAL_QUESTIONS_KEY = 'gta_vice_quiz_questions_v1';
const LOCAL_ATTEMPTS_KEY = 'gta_vice_quiz_attempts_v1';
const LOCAL_ANSWERS_KEY = 'gta_vice_quiz_answers_v1';
const LOCAL_QUESTIONS_EVENT = 'gta-local-quiz-questions-updated';
const LOCAL_ATTEMPTS_EVENT = 'gta-local-quiz-attempts-updated';

let quizSeq = 0;

function mapQuestionRow(row: QuizQuestionRow): QuizQuestion {
  return {
    id: row.id,
    orderIndex: Number(row.order_index ?? 0),
    question: row.question,
    optionA: row.option_a,
    optionB: row.option_b,
    optionC: row.option_c,
    optionD: row.option_d,
    correctOption: row.correct_option,
    points: Number(row.points ?? 100),
    createdAt: Number(row.created_at ?? Date.now()),
  };
}

function mapAttemptRow(row: QuizAttemptRow): QuizAttempt {
  return {
    id: row.id,
    teamId: row.team_id,
    teamName: row.team_name,
    score: Number(row.score ?? 0),
    manualAdjustment: Number(row.manual_adjustment ?? 0),
    totalQuestions: Number(row.total_questions ?? 30),
    startedAt: Number(row.started_at),
    submittedAt: row.submitted_at != null ? Number(row.submitted_at) : null,
    timeTakenSec: Number(row.time_taken_sec ?? 0),
    completed: Boolean(row.completed),
    answersSnapshot: row.answers_snapshot ?? {},
  };
}

function mapAnswerRow(row: QuizAnswerRow): QuizAnswerRecord {
  return {
    id: row.id,
    attemptId: row.attempt_id,
    teamId: row.team_id,
    questionId: row.question_id,
    selectedOption: row.selected_option,
    isCorrect: Boolean(row.is_correct),
    updatedAt: Number(row.updated_at),
  };
}

function readLocalQuestions(): QuizQuestion[] {
  try {
    const raw = localStorage.getItem(LOCAL_QUESTIONS_KEY);
    if (!raw) {
      const now = Date.now();
      const seeded: QuizQuestion[] = DEFAULT_QUIZ_QUESTIONS.map((q, idx) => ({
        id: `q_${idx + 1}`,
        orderIndex: q.orderIndex,
        question: q.question,
        optionA: q.optionA,
        optionB: q.optionB,
        optionC: q.optionC,
        optionD: q.optionD,
        correctOption: q.correctOption,
        points: q.points,
        createdAt: now + idx,
      }));
      localStorage.setItem(LOCAL_QUESTIONS_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return JSON.parse(raw) as QuizQuestion[];
  } catch {
    return [];
  }
}

function writeLocalQuestions(list: QuizQuestion[]): void {
  localStorage.setItem(LOCAL_QUESTIONS_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(LOCAL_QUESTIONS_EVENT));
}

function readLocalAttempts(): Record<string, QuizAttempt> {
  try {
    const raw = localStorage.getItem(LOCAL_ATTEMPTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, QuizAttempt>) : {};
  } catch {
    return {};
  }
}

function writeLocalAttempts(map: Record<string, QuizAttempt>): void {
  localStorage.setItem(LOCAL_ATTEMPTS_KEY, JSON.stringify(map));
  window.dispatchEvent(new Event(LOCAL_ATTEMPTS_EVENT));
}

function readLocalAnswers(): QuizAnswerRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ANSWERS_KEY);
    return raw ? (JSON.parse(raw) as QuizAnswerRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalAnswers(list: QuizAnswerRecord[]): void {
  localStorage.setItem(LOCAL_ANSWERS_KEY, JSON.stringify(list));
}

// ---------------------------------------------------------------------------
// Questions CRUD & Subscription
// ---------------------------------------------------------------------------

export function subscribeQuizQuestions(callback: (questions: QuizQuestion[]) => void): () => void {
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    let active = true;
    const fetchAll = async () => {
      const { data } = await client
        .from('quiz_questions')
        .select('*')
        .order('order_index', { ascending: true })
        .order('created_at', { ascending: true });
      if (active) {
        callback(((data as QuizQuestionRow[] | null) ?? []).map(mapQuestionRow));
      }
    };
    fetchAll();

    const channel = client
      .channel(`quiz-questions-${++quizSeq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_questions' },
        () => {
          fetchAll();
        }
      )
      .subscribe();

    const pollId = window.setInterval(fetchAll, 6000);

    return () => {
      active = false;
      window.clearInterval(pollId);
      client.removeChannel(channel);
    };
  }

  const emit = () => {
    const sorted = [...readLocalQuestions()].sort((a, b) => a.orderIndex - b.orderIndex);
    callback(sorted);
  };
  emit();
  window.addEventListener(LOCAL_QUESTIONS_EVENT, emit);
  window.addEventListener('storage', emit);
  return () => {
    window.removeEventListener(LOCAL_QUESTIONS_EVENT, emit);
    window.removeEventListener('storage', emit);
  };
}

export interface QuizQuestionInput {
  orderIndex: number;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: QuizOptionKey;
  points?: number;
}

export async function addQuizQuestion(input: QuizQuestionInput): Promise<QuizQuestion> {
  const createdAt = Date.now();
  const points = input.points ?? 100;

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('quiz_questions')
      .insert({
        order_index: input.orderIndex,
        question: input.question.trim(),
        option_a: input.optionA.trim(),
        option_b: input.optionB.trim(),
        option_c: input.optionC.trim(),
        option_d: input.optionD.trim(),
        correct_option: input.correctOption,
        points,
        created_at: createdAt,
      })
      .select()
      .single<QuizQuestionRow>();
    if (error) throw new Error(error.message);
    return mapQuestionRow(data);
  }

  const list = readLocalQuestions();
  const next: QuizQuestion = {
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    orderIndex: input.orderIndex,
    question: input.question.trim(),
    optionA: input.optionA.trim(),
    optionB: input.optionB.trim(),
    optionC: input.optionC.trim(),
    optionD: input.optionD.trim(),
    correctOption: input.correctOption,
    points,
    createdAt,
  };
  list.push(next);
  writeLocalQuestions(list);
  return next;
}

export async function updateQuizQuestion(
  id: string,
  input: QuizQuestionInput
): Promise<QuizQuestion> {
  const points = input.points ?? 100;

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('quiz_questions')
      .update({
        order_index: input.orderIndex,
        question: input.question.trim(),
        option_a: input.optionA.trim(),
        option_b: input.optionB.trim(),
        option_c: input.optionC.trim(),
        option_d: input.optionD.trim(),
        correct_option: input.correctOption,
        points,
      })
      .eq('id', id)
      .select()
      .single<QuizQuestionRow>();
    if (error) throw new Error(error.message);
    return mapQuestionRow(data);
  }

  const list = readLocalQuestions();
  let updated: QuizQuestion | null = null;
  const nextList = list.map((q) => {
    if (q.id !== id) return q;
    updated = {
      ...q,
      orderIndex: input.orderIndex,
      question: input.question.trim(),
      optionA: input.optionA.trim(),
      optionB: input.optionB.trim(),
      optionC: input.optionC.trim(),
      optionD: input.optionD.trim(),
      correctOption: input.correctOption,
      points,
    };
    return updated;
  });
  writeLocalQuestions(nextList);
  if (!updated) throw new Error('Question not found.');
  return updated;
}

export async function deleteQuizQuestion(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('quiz_questions').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const list = readLocalQuestions().filter((q) => q.id !== id);
  writeLocalQuestions(list);
}

export async function seedDefaultQuizQuestions(): Promise<number> {
  if (isSupabaseConfigured && supabase) {
    const { count } = await supabase
      .from('quiz_questions')
      .select('id', { count: 'exact', head: true });
    if ((count ?? 0) > 0) return 0;

    const now = Date.now();
    const rows = DEFAULT_QUIZ_QUESTIONS.map((q, idx) => ({
      order_index: q.orderIndex,
      question: q.question,
      option_a: q.optionA,
      option_b: q.optionB,
      option_c: q.optionC,
      option_d: q.optionD,
      correct_option: q.correctOption,
      points: q.points,
      created_at: now + idx,
    }));
    const { error } = await supabase.from('quiz_questions').insert(rows);
    if (error) throw new Error(error.message);
    return rows.length;
  }

  localStorage.removeItem(LOCAL_QUESTIONS_KEY);
  const seeded = readLocalQuestions();
  window.dispatchEvent(new Event(LOCAL_QUESTIONS_EVENT));
  return seeded.length;
}

// ---------------------------------------------------------------------------
// Participant Quiz Attempt & Auto-save
// ---------------------------------------------------------------------------

export function computeQuizScore(
  answers: Record<string, QuizSnapshotValue>,
  questions: QuizQuestion[]
): number {
  let score = 0;
  for (const q of questions) {
    if (answers[q.id] === q.correctOption) {
      score += q.points || 100;
    }
  }
  return score;
}

export async function getOrCreateQuizAttempt(
  team: TeamDocument,
  totalQuestions: number
): Promise<QuizAttempt> {
  if (isSupabaseConfigured && supabase) {
    const { data: existing, error: fetchErr } = await supabase
      .from('quiz_attempts')
      .select('*')
      .eq('team_id', team.id)
      .maybeSingle<QuizAttemptRow>();
    if (fetchErr) throw new Error(fetchErr.message);
    if (existing) return mapAttemptRow(existing);

    const { data: inserted, error: insertErr } = await supabase
      .from('quiz_attempts')
      .insert({
        team_id: team.id,
        team_name: team.name,
        score: 0,
        manual_adjustment: 0,
        total_questions: totalQuestions,
        started_at: Date.now(),
        submitted_at: null,
        time_taken_sec: 0,
        completed: false,
        answers_snapshot: {},
      })
      .select()
      .single<QuizAttemptRow>();
    if (insertErr) {
      // Handle race condition if unique team_id already inserted
      const { data: retry } = await supabase
        .from('quiz_attempts')
        .select('*')
        .eq('team_id', team.id)
        .maybeSingle<QuizAttemptRow>();
      if (retry) return mapAttemptRow(retry);
      throw new Error(insertErr.message);
    }
    return mapAttemptRow(inserted);
  }

  const attempts = readLocalAttempts();
  const existing = Object.values(attempts).find((a) => a.teamId === team.id);
  if (existing) return existing;

  const created: QuizAttempt = {
    id: `attempt_${team.id}`,
    teamId: team.id,
    teamName: team.name,
    score: 0,
    manualAdjustment: 0,
    totalQuestions,
    startedAt: Date.now(),
    submittedAt: null,
    timeTakenSec: 0,
    completed: false,
    answersSnapshot: {},
  };
  attempts[created.id] = created;
  writeLocalAttempts(attempts);
  return created;
}

export function subscribeTeamQuizAttempt(
  teamId: string,
  callback: (attempt: QuizAttempt | null) => void
): () => void {
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    let active = true;
    const fetchOne = async () => {
      const { data } = await client
        .from('quiz_attempts')
        .select('*')
        .eq('team_id', teamId)
        .maybeSingle<QuizAttemptRow>();
      if (active) callback(data ? mapAttemptRow(data) : null);
    };
    fetchOne();

    const channel = client
      .channel(`quiz-attempt-${teamId}-${++quizSeq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_attempts', filter: `team_id=eq.${teamId}` },
        () => {
          fetchOne();
        }
      )
      .subscribe();

    const pollId = window.setInterval(fetchOne, 4000);

    return () => {
      active = false;
      window.clearInterval(pollId);
      client.removeChannel(channel);
    };
  }

  const emit = () => {
    const found = Object.values(readLocalAttempts()).find((a) => a.teamId === teamId) ?? null;
    callback(found);
  };
  emit();
  window.addEventListener(LOCAL_ATTEMPTS_EVENT, emit);
  window.addEventListener('storage', emit);
  return () => {
    window.removeEventListener(LOCAL_ATTEMPTS_EVENT, emit);
    window.removeEventListener('storage', emit);
  };
}

export async function saveQuizAnswer(
  attempt: QuizAttempt,
  question: QuizQuestion,
  selectedOption: QuizOptionKey,
  allQuestions: QuizQuestion[]
): Promise<QuizAttempt> {
  if (attempt.completed) {
    throw new Error('Quiz already submitted. Editing is locked.');
  }

  const nextSnapshot: Record<string, QuizSnapshotValue> = {
    ...attempt.answersSnapshot,
    [question.id]: selectedOption,
  };
  const nextScore = computeQuizScore(nextSnapshot, allQuestions);
  const now = Date.now();
  const isCorrect = selectedOption === question.correctOption;

  if (isSupabaseConfigured && supabase) {
    const { error: ansErr } = await supabase.from('quiz_answers').upsert(
      {
        attempt_id: attempt.id,
        team_id: attempt.teamId,
        question_id: question.id,
        selected_option: selectedOption,
        is_correct: isCorrect,
        updated_at: now,
      },
      { onConflict: 'attempt_id,question_id' }
    );
    if (ansErr) throw new Error(ansErr.message);

    const { data: updatedRow, error: attErr } = await supabase
      .from('quiz_attempts')
      .update({
        answers_snapshot: nextSnapshot,
        score: nextScore,
        total_questions: allQuestions.length,
      })
      .eq('id', attempt.id)
      .eq('completed', false)
      .select()
      .single<QuizAttemptRow>();
    if (attErr) throw new Error(attErr.message);
    return mapAttemptRow(updatedRow);
  }

  const answers = readLocalAnswers();
  const idx = answers.findIndex(
    (a) => a.attemptId === attempt.id && a.questionId === question.id
  );
  const record: QuizAnswerRecord = {
    id: idx >= 0 ? answers[idx].id : `ans_${attempt.id}_${question.id}`,
    attemptId: attempt.id,
    teamId: attempt.teamId,
    questionId: question.id,
    selectedOption,
    isCorrect,
    updatedAt: now,
  };
  if (idx >= 0) answers[idx] = record;
  else answers.push(record);
  writeLocalAnswers(answers);

  const attempts = readLocalAttempts();
  const nextAttempt: QuizAttempt = {
    ...attempt,
    answersSnapshot: nextSnapshot,
    score: nextScore,
    totalQuestions: allQuestions.length,
  };
  attempts[attempt.id] = nextAttempt;
  writeLocalAttempts(attempts);
  return nextAttempt;
}

export async function markQuestionNotAnswered(
  attempt: QuizAttempt,
  question: QuizQuestion,
  allQuestions: QuizQuestion[]
): Promise<QuizAttempt> {
  if (attempt.completed || attempt.answersSnapshot[question.id]) {
    return attempt;
  }

  const nextSnapshot: Record<string, QuizSnapshotValue> = {
    ...attempt.answersSnapshot,
    [question.id]: 'NOT_ANSWERED',
  };
  const nextScore = computeQuizScore(nextSnapshot, allQuestions);

  if (isSupabaseConfigured && supabase) {
    const { data: updatedRow, error } = await supabase
      .from('quiz_attempts')
      .update({
        answers_snapshot: nextSnapshot,
        score: nextScore,
        total_questions: allQuestions.length,
      })
      .eq('id', attempt.id)
      .eq('completed', false)
      .select()
      .single<QuizAttemptRow>();
    if (error) throw new Error(error.message);
    return mapAttemptRow(updatedRow);
  }

  const attempts = readLocalAttempts();
  const nextAttempt: QuizAttempt = {
    ...attempt,
    answersSnapshot: nextSnapshot,
    score: nextScore,
    totalQuestions: allQuestions.length,
  };
  attempts[attempt.id] = nextAttempt;
  writeLocalAttempts(attempts);
  return nextAttempt;
}

export async function submitQuizAttempt(
  attempt: QuizAttempt,
  allQuestions: QuizQuestion[],
  timeTakenSec: number
): Promise<QuizAttempt> {
  if (attempt.completed) return attempt;

  const finalScore = computeQuizScore(attempt.answersSnapshot, allQuestions);
  const submittedAt = Date.now();
  const safeTimeTaken = Math.max(0, Math.round(timeTakenSec));

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('quiz_attempts')
      .update({
        score: finalScore,
        total_questions: allQuestions.length,
        submitted_at: submittedAt,
        time_taken_sec: safeTimeTaken,
        completed: true,
      })
      .eq('id', attempt.id)
      .select()
      .single<QuizAttemptRow>();
    if (error) throw new Error(error.message);
    return mapAttemptRow(data);
  }

  const attempts = readLocalAttempts();
  const finalized: QuizAttempt = {
    ...attempt,
    score: finalScore,
    totalQuestions: allQuestions.length,
    submittedAt,
    timeTakenSec: safeTimeTaken,
    completed: true,
  };
  attempts[attempt.id] = finalized;
  writeLocalAttempts(attempts);
  return finalized;
}

// ---------------------------------------------------------------------------
// Admin Quiz Analytics & Controls
// ---------------------------------------------------------------------------

export function subscribeAllQuizAttempts(
  callback: (attempts: QuizAttempt[]) => void
): () => void {
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    let active = true;
    const fetchAll = async () => {
      const { data } = await client
        .from('quiz_attempts')
        .select('*')
        .order('started_at', { ascending: false });
      if (active) {
        callback(((data as QuizAttemptRow[] | null) ?? []).map(mapAttemptRow));
      }
    };
    fetchAll();

    const channel = client
      .channel(`quiz-attempts-all-${++quizSeq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_attempts' },
        () => {
          fetchAll();
        }
      )
      .subscribe();

    const pollId = window.setInterval(fetchAll, 4000);

    return () => {
      active = false;
      window.clearInterval(pollId);
      client.removeChannel(channel);
    };
  }

  const emit = () => {
    const list = Object.values(readLocalAttempts()).sort((a, b) => b.startedAt - a.startedAt);
    callback(list);
  };
  emit();
  window.addEventListener(LOCAL_ATTEMPTS_EVENT, emit);
  window.addEventListener('storage', emit);
  return () => {
    window.removeEventListener(LOCAL_ATTEMPTS_EVENT, emit);
    window.removeEventListener('storage', emit);
  };
}

export async function updateQuizManualAdjustment(
  attemptId: string,
  manualAdjustment: number
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('quiz_attempts')
      .update({ manual_adjustment: manualAdjustment })
      .eq('id', attemptId);
    if (error) throw new Error(error.message);
    return;
  }

  const attempts = readLocalAttempts();
  if (attempts[attemptId]) {
    attempts[attemptId] = { ...attempts[attemptId], manualAdjustment };
    writeLocalAttempts(attempts);
  }
}

export async function deleteQuizAttempt(attemptId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('quiz_attempts').delete().eq('id', attemptId);
    if (error) throw new Error(error.message);
    return;
  }
  const attempts = readLocalAttempts();
  if (attempts[attemptId]) {
    delete attempts[attemptId];
    writeLocalAttempts(attempts);
  }
}

export async function setAllQuestionsPoints(points = 100): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('quiz_questions')
      .update({ points })
      .neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) throw new Error(error.message);
    return;
  }
  const list = readLocalQuestions().map((q) => ({ ...q, points }));
  writeLocalQuestions(list);
}

export async function clearAllQuizAttempts(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('quiz_attempts')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) throw new Error(error.message);
    return;
  }
  writeLocalAnswers([]);
  writeLocalAttempts({});
}

export async function fetchAttemptAnswers(attemptId: string): Promise<QuizAnswerRecord[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('quiz_answers')
      .select('*')
      .eq('attempt_id', attemptId);
    if (error) throw new Error(error.message);
    return ((data as QuizAnswerRow[] | null) ?? []).map(mapAnswerRow);
  }
  return readLocalAnswers().filter((a) => a.attemptId === attemptId);
}
