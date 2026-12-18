import { isSupabaseConfigured, supabase } from './supabase';
import { getCodeQuestionsByCategory } from '../data/defaultQuizQuestions';
import type {
  QuizAttempt,
  QuizCategory,
  QuizOptionKey,
  QuizQuestion,
  QuizQuestionResultEntry,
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
const LOCAL_RECOVERY_PREFIX = 'gta_vice_quiz_recovery_v1_';

let quizSeq = 0;

function isTransientError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('fetch') ||
    lower.includes('network') ||
    lower.includes('timeout') ||
    lower.includes('429') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('504') ||
    lower.includes('rate') ||
    lower.includes('connection')
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < maxAttempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (i === maxAttempts - 1 || !isTransientError(msg)) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 250);
      await new Promise((r) => window.setTimeout(r, 400 * (i + 1) + jitter));
    }
  }
  throw lastErr;
}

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

export function saveQuizRecoveryBackup(attempt: QuizAttempt): void {
  try {
    localStorage.setItem(
      `${LOCAL_RECOVERY_PREFIX}${attempt.teamId}`,
      JSON.stringify({
        attemptId: attempt.id,
        answersSnapshot: attempt.answersSnapshot,
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function loadQuizRecoveryBackup(
  teamId: string,
  attemptId: string
): Record<string, QuizSnapshotValue> | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_RECOVERY_PREFIX}${teamId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      attemptId?: string;
      answersSnapshot?: Record<string, QuizSnapshotValue>;
    };
    if (parsed.attemptId !== attemptId || !parsed.answersSnapshot) return null;
    return parsed.answersSnapshot;
  } catch {
    return null;
  }
}

export function clearQuizRecoveryBackup(teamId: string): void {
  try {
    localStorage.removeItem(`${LOCAL_RECOVERY_PREFIX}${teamId}`);
  } catch {
    // ignore
  }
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

export function extractSnapshotResult(
  raw: QuizSnapshotValue | undefined,
  correctOption?: QuizOptionKey
): {
  visited: boolean;
  selectedOption: QuizOptionKey | null;
  status: 'correct' | 'wrong' | 'not_answered' | null;
} {
  if (!raw) {
    return { visited: false, selectedOption: null, status: null };
  }
  if (typeof raw === 'string') {
    if (raw === 'NOT_ANSWERED') {
      return { visited: true, selectedOption: null, status: 'not_answered' };
    }
    const status = correctOption ? (raw === correctOption ? 'correct' : 'wrong') : null;
    return { visited: true, selectedOption: raw, status };
  }
  return {
    visited: true,
    selectedOption: raw.selectedOption,
    status: raw.status,
  };
}

// ---------------------------------------------------------------------------
// Static Code Questions Loader (No Supabase query needed)
// ---------------------------------------------------------------------------

export function subscribeQuizQuestions(
  callback: (questions: QuizQuestion[]) => void,
  category?: QuizCategory
): () => void {
  callback(getCodeQuestionsByCategory(category));
  return () => {};
}

// ---------------------------------------------------------------------------
// Participant Quiz Results & Progress in Supabase (quiz_attempts only)
// ---------------------------------------------------------------------------

export function computeQuizScore(
  answers: Record<string, QuizSnapshotValue>,
  questions: QuizQuestion[]
): number {
  let score = 0;
  for (const q of questions) {
    const parsed = extractSnapshotResult(answers[q.id], q.correctOption);
    if (parsed.selectedOption && parsed.selectedOption === q.correctOption) {
      score += q.points || 100;
    }
  }
  return score;
}

export async function getOrCreateQuizAttempt(
  team: TeamDocument,
  totalQuestions: number,
  category: QuizCategory = 'first_year'
): Promise<QuizAttempt> {
  const lockedCategory: QuizCategory = team.quizCategory ?? category;

  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    return withRetry(async () => {
      const { data: existing, error: fetchErr } = await client
        .from('quiz_attempts')
        .select('*')
        .eq('team_id', team.id)
        .maybeSingle<QuizAttemptRow>();
      if (fetchErr) throw new Error(fetchErr.message);

      if (existing) {
        const mapped = mapAttemptRow(existing);
        if (!mapped.completed) {
          const backup = loadQuizRecoveryBackup(team.id, mapped.id);
          if (backup) {
            const merged = { ...backup, ...mapped.answersSnapshot };
            if (Object.keys(merged).length > Object.keys(mapped.answersSnapshot).length) {
              mapped.answersSnapshot = merged;
            }
          }
        }
        return mapped;
      }

      const { data: inserted, error: insertErr } = await client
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
        const { data: retry } = await client
          .from('quiz_attempts')
          .select('*')
          .eq('team_id', team.id)
          .maybeSingle<QuizAttemptRow>();
        if (retry) return mapAttemptRow(retry);
        throw new Error(insertErr.message);
      }

      clearQuizRecoveryBackup(team.id);
      return mapAttemptRow(inserted);
    });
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
      if (document.hidden) return;
      const { data, error } = await client
        .from('quiz_attempts')
        .select('*')
        .eq('team_id', teamId)
        .maybeSingle<QuizAttemptRow>();
      if (!active || error) return;
      callback(data ? mapAttemptRow(data) : null);
    };
    fetchOne();

    const channel = client
      .channel(`quiz-attempt-${teamId}-${++quizSeq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_attempts', filter: `team_id=eq.${teamId}` },
        (payload) => {
          if (!active) return;
          if (payload.eventType === 'DELETE') {
            clearQuizRecoveryBackup(teamId);
            callback(null);
            return;
          }
          const row = payload.new as QuizAttemptRow | undefined;
          if (row && row.id) {
            callback(mapAttemptRow(row));
          }
        }
      )
      .subscribe();

    // Gentle safety fallback poll (Realtime payload carries normal updates with 0 DB hits)
    const pollId = window.setInterval(fetchOne, 20000);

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

export async function syncQuizSnapshotToRemote(
  attempt: QuizAttempt,
  allQuestions: QuizQuestion[]
): Promise<QuizAttempt> {
  if (attempt.completed) return attempt;

  const syncedScore = computeQuizScore(attempt.answersSnapshot, allQuestions);

  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    return withRetry(async () => {
      const { error } = await client
        .from('quiz_attempts')
        .update({
          answers_snapshot: attempt.answersSnapshot,
          score: syncedScore,
          total_questions: allQuestions.length,
        })
        .eq('id', attempt.id)
        .eq('completed', false);
      if (error) throw new Error(error.message);
      return {
        ...attempt,
        score: syncedScore,
        totalQuestions: allQuestions.length,
      };
    }, 3);
  }

  const attempts = readLocalAttempts();
  const nextAttempt: QuizAttempt = {
    ...attempt,
    score: syncedScore,
    totalQuestions: allQuestions.length,
  };
  attempts[attempt.id] = nextAttempt;
  writeLocalAttempts(attempts);
  return nextAttempt;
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
  const entry: QuizQuestionResultEntry = {
    questionId: question.id,
    selectedOption,
    status: isCorrect ? 'correct' : 'wrong',
    points: isCorrect ? question.points || 100 : 0,
  };

  const nextAttempt: QuizAttempt = {
    ...attempt,
    answersSnapshot: {
      ...attempt.answersSnapshot,
      [question.id]: entry,
    },
    score: 0,
    totalQuestions: allQuestions.length,
  };
  nextAttempt.score = computeQuizScore(nextAttempt.answersSnapshot, allQuestions);
  saveQuizRecoveryBackup(nextAttempt);

  return syncQuizSnapshotToRemote(nextAttempt, allQuestions);
}

export async function markQuestionNotAnswered(
  attempt: QuizAttempt,
  question: QuizQuestion,
  allQuestions: QuizQuestion[]
): Promise<QuizAttempt> {
  if (attempt.completed || attempt.answersSnapshot[question.id]) {
    return attempt;
  }

  const entry: QuizQuestionResultEntry = {
    questionId: question.id,
    selectedOption: null,
    status: 'not_answered',
    points: 0,
  };

  const nextAttempt: QuizAttempt = {
    ...attempt,
    answersSnapshot: {
      ...attempt.answersSnapshot,
      [question.id]: entry,
    },
    score: 0,
    totalQuestions: allQuestions.length,
  };
  nextAttempt.score = computeQuizScore(nextAttempt.answersSnapshot, allQuestions);
  saveQuizRecoveryBackup(nextAttempt);

  return syncQuizSnapshotToRemote(nextAttempt, allQuestions);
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
    const client = supabase;
    const finalized = await withRetry(async () => {
      const { data, error } = await client
        .from('quiz_attempts')
        .update({
          answers_snapshot: attempt.answersSnapshot,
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
    }, 3);

    clearQuizRecoveryBackup(attempt.teamId);
    return finalized;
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
  clearQuizRecoveryBackup(attempt.teamId);
  return finalized;
}

// ---------------------------------------------------------------------------
// Admin Quiz Analytics & Controls (Zero-Query Realtime Patching)
// ---------------------------------------------------------------------------

export function subscribeAllQuizAttempts(
  callback: (attempts: QuizAttempt[]) => void,
  category?: QuizCategory,
  options?: { realtime?: boolean }
): () => void {
  const enableRealtime = options?.realtime ?? true;
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    let active = true;
    let currentList: QuizAttempt[] = [];
    let debounceTimer: number | null = null;

    const fetchAll = async () => {
      if (document.hidden && currentList.length > 0) return;
      let query = client
        .from('quiz_attempts')
        .select('*')
        .order('started_at', { ascending: false });
      if (category) {
        query = query.eq('category', category);
      }
      const { data, error } = await query;
      if (!active || error) return;
      currentList = ((data as QuizAttemptRow[] | null) ?? []).map(mapAttemptRow);
      callback(currentList);
    };
    fetchAll();

    const channel = enableRealtime
      ? client
          .channel(`quiz-attempts-${category ?? 'all'}-${++quizSeq}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'quiz_attempts' },
            (payload) => {
              if (!active) return;

              if (payload.eventType === 'DELETE') {
                const oldId = (payload.old as { id?: string } | undefined)?.id;
                if (oldId) {
                  currentList = currentList.filter((a) => a.id !== oldId);
                  callback(currentList);
                } else if (debounceTimer === null) {
                  debounceTimer = window.setTimeout(() => {
                    debounceTimer = null;
                    fetchAll();
                  }, 1200);
                }
                return;
              }

              const row = payload.new as QuizAttemptRow | undefined;
              if (!row || !row.id) return;
              const mapped = mapAttemptRow(row);

              if (category && mapped.category !== category) {
                currentList = currentList.filter((a) => a.id !== mapped.id);
                callback(currentList);
                return;
              }

              const idx = currentList.findIndex((a) => a.id === mapped.id);
              if (idx >= 0) {
                const next = [...currentList];
                next[idx] = mapped;
                currentList = next;
              } else {
                currentList = [mapped, ...currentList];
              }
              callback(currentList);
            }
          )
          .subscribe()
      : null;

    // Jittered fallback poll avoids 50-laptop synchronized bursts and eliminates RLS fan-out on participant views
    const pollMs = enableRealtime ? 25000 : 15000 + Math.floor(Math.random() * 4000);
    const pollId = window.setInterval(fetchAll, pollMs);

    return () => {
      active = false;
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      window.clearInterval(pollId);
      if (channel) client.removeChannel(channel);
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
