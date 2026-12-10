import { isSupabaseConfigured, supabase } from './supabase';
import { getQuizQuestionsForCategory } from '../data/defaultQuizQuestions';
import type {
  QuizAttempt,
  QuizCategory,
  QuizOptionKey,
  QuizQuestion,
  QuizSnapshotEntry,
  QuizSnapshotValue,
  TeamDocument,
} from '../types/game';

interface QuizAttemptRow {
  id: string;
  team_id: string;
  team_name: string;
  category?: QuizCategory;
  score: number;
  manual_adjustment: number;
  total_questions: number;
  started_at: number;
  submitted_at: number | null;
  time_taken_sec: number;
  completed: boolean;
  answers_snapshot: Record<string, QuizSnapshotValue>;
}

const LOCAL_ATTEMPTS_KEY = 'gta_vice_quiz_attempts_v1';
const LOCAL_ATTEMPTS_EVENT = 'gta-local-quiz-attempts-updated';

let quizSeq = 0;

function mapAttemptRow(row: QuizAttemptRow): QuizAttempt {
  return {
    id: row.id,
    teamId: row.team_id,
    teamName: row.team_name,
    category: row.category ?? 'first_year',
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

// ---------------------------------------------------------------------------
// Code-Driven Question Loading & Snapshot Normalization
// ---------------------------------------------------------------------------

export function getQuestionsByCategory(category: QuizCategory): QuizQuestion[] {
  return getQuizQuestionsForCategory(category);
}

export function extractSnapshotEntry(
  raw: QuizSnapshotValue | undefined,
  question?: QuizQuestion
): QuizSnapshotEntry | null {
  if (!raw) return null;
  if (typeof raw === 'object') {
    return raw;
  }
  if (raw === 'NOT_ANSWERED') {
    return {
      questionId: question?.id ?? '',
      selectedOption: null,
      status: 'not_answered',
      points: 0,
      answeredAt: 0,
    };
  }
  const isCorrect = question ? raw === question.correctOption : false;
  return {
    questionId: question?.id ?? '',
    selectedOption: raw,
    status: isCorrect ? 'correct' : 'wrong',
    points: isCorrect ? question?.points || 100 : 0,
    answeredAt: 0,
  };
}

export interface QuizBreakdown {
  correctCount: number;
  wrongCount: number;
  notAnsweredCount: number;
  answeredCount: number;
  completedQuestions: number;
}

export function getAttemptBreakdown(
  attempt: QuizAttempt | null | undefined,
  questions: QuizQuestion[]
): QuizBreakdown {
  if (!attempt) {
    return {
      correctCount: 0,
      wrongCount: 0,
      notAnsweredCount: 0,
      answeredCount: 0,
      completedQuestions: 0,
    };
  }

  let correctCount = 0;
  let wrongCount = 0;
  let notAnsweredCount = 0;
  let answeredCount = 0;

  const qMap = new Map<string, QuizQuestion>();
  questions.forEach((q) => qMap.set(q.id, q));

  for (const [qId, rawVal] of Object.entries(attempt.answersSnapshot || {})) {
    const q = qMap.get(qId);
    const entry = extractSnapshotEntry(rawVal, q);
    if (!entry) continue;
    if (entry.status === 'not_answered') {
      notAnsweredCount += 1;
    } else if (entry.status === 'correct') {
      correctCount += 1;
      answeredCount += 1;
    } else {
      wrongCount += 1;
      answeredCount += 1;
    }
  }

  if (attempt.completed && questions.length > 0) {
    notAnsweredCount = Math.max(0, questions.length - answeredCount);
  }

  return {
    correctCount,
    wrongCount,
    notAnsweredCount,
    answeredCount,
    completedQuestions: attempt.completed ? questions.length : answeredCount + notAnsweredCount,
  };
}

export function computeQuizScore(
  answers: Record<string, QuizSnapshotValue>,
  questions: QuizQuestion[]
): number {
  let score = 0;
  for (const q of questions) {
    const entry = extractSnapshotEntry(answers[q.id], q);
    if (entry?.status === 'correct') {
      score += q.points || 100;
    }
  }
  return score;
}

// ---------------------------------------------------------------------------
// Participant Quiz Attempt & Result Persistence (Supabase stores results only)
// ---------------------------------------------------------------------------

export async function getOrCreateQuizAttempt(
  team: TeamDocument,
  totalQuestions: number,
  category: QuizCategory = 'first_year'
): Promise<QuizAttempt> {
  const lockedCategory: QuizCategory = team.quizCategory ?? category;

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
        category: lockedCategory,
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
  if (existing) return { ...existing, category: existing.category ?? lockedCategory };

  const created: QuizAttempt = {
    id: `attempt_${team.id}`,
    teamId: team.id,
    teamName: team.name,
    category: lockedCategory,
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

  const isCorrect = selectedOption === question.correctOption;
  const entry: QuizSnapshotEntry = {
    questionId: question.id,
    selectedOption,
    status: isCorrect ? 'correct' : 'wrong',
    points: isCorrect ? question.points || 100 : 0,
    answeredAt: Date.now(),
  };

  const nextSnapshot: Record<string, QuizSnapshotValue> = {
    ...attempt.answersSnapshot,
    [question.id]: entry,
  };
  const nextScore = computeQuizScore(nextSnapshot, allQuestions);

  if (isSupabaseConfigured && supabase) {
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

  const entry: QuizSnapshotEntry = {
    questionId: question.id,
    selectedOption: null,
    status: 'not_answered',
    points: 0,
    answeredAt: Date.now(),
  };

  const nextSnapshot: Record<string, QuizSnapshotValue> = {
    ...attempt.answersSnapshot,
    [question.id]: entry,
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
// Admin Quiz Analytics & Leaderboard Subscriptions
// ---------------------------------------------------------------------------

export function subscribeAllQuizAttempts(
  callback: (attempts: QuizAttempt[]) => void,
  category?: QuizCategory
): () => void {
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    let active = true;
    const fetchAll = async () => {
      let query = client
        .from('quiz_attempts')
        .select('*')
        .order('started_at', { ascending: false });
      if (category) {
        query = query.eq('category', category);
      }
      const { data } = await query;
      if (active) {
        callback(((data as QuizAttemptRow[] | null) ?? []).map(mapAttemptRow));
      }
    };
    fetchAll();

    const channel = client
      .channel(`quiz-attempts-${category ?? 'all'}-${++quizSeq}`)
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
    const all = Object.values(readLocalAttempts()).map((a) => ({
      ...a,
      category: a.category ?? 'first_year',
    }));
    const filtered = category ? all.filter((a) => a.category === category) : all;
    const list = filtered.sort((a, b) => b.startedAt - a.startedAt);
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

export async function clearAllQuizAttempts(category?: QuizCategory): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    let query = supabase.from('quiz_attempts').delete();
    if (category) {
      query = query.eq('category', category);
    } else {
      query = query.neq('id', '00000000-0000-0000-0000-000000000000');
    }
    const { error } = await query;
    if (error) throw new Error(error.message);
    return;
  }
  if (!category) {
    writeLocalAttempts({});
    return;
  }
  const attempts = readLocalAttempts();
  const kept: Record<string, QuizAttempt> = {};
  Object.entries(attempts).forEach(([id, att]) => {
    if ((att.category ?? 'first_year') !== category) kept[id] = att;
  });
  writeLocalAttempts(kept);
}
