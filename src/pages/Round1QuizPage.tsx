import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Pause,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { Round1Leaderboard } from '../components/Round1Leaderboard';
import { ViceBackdrop } from '../components/ViceBackdrop';
import { useGame } from '../context/GameContext';
import { getCodeQuestionsByCategory } from '../data/defaultQuizQuestions';
import {
  computeQuizScore,
  extractSnapshotResult,
  getOrCreateQuizAttempt,
  saveQuizRecoveryBackup,
  submitQuizAttempt,
  subscribeTeamQuizAttempt,
  syncQuizSnapshotToRemote,
} from '../services/quizService';
import type {
  QuizAttempt,
  QuizOptionKey,
  QuizQuestion,
  QuizQuestionResultEntry,
} from '../types/game';
import { soundEngine } from '../utils/sound';

function formatDurationSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

/** Deterministic per-team PRNG (FNV-1a + Mulberry32) so each user gets a unique shuffled order that survives refresh. */
function shuffleQuestionsForTeam(list: QuizQuestion[], seedKey: string): QuizQuestion[] {
  if (list.length <= 1) return list;
  let h = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    h ^= seedKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  const nextRand = () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface QuestionFeedbackState {
  selectedOption: QuizOptionKey | null;
  isCorrect: boolean;
  isTimedOut: boolean;
}

export const Round1QuizPage: React.FC = () => {
  const {
    team,
    globalEventState,
    roundSettings,
    roundTimers,
    round1CategoryStatus,
    loading,
    soundEnabled,
    toggleSound,
  } = useGame();
  const navigate = useNavigate();

  const perQuestionSec = Math.max(5, roundSettings.round1.perQuestionSeconds ?? 60);
  const category = team?.quizCategory ?? null;
  const catLabel = category === 'second_year' ? 'Second Year' : 'First Year';

  const teamId = team?.id ?? null;
  const teamName = team?.name ?? '';

  // Load questions strictly from frontend code (no Supabase query) and shuffle per team
  const questions = useMemo(() => {
    if (!category || !teamId) return [];
    const limit = roundSettings.round1.totalQuestions || 30;
    const baseList = getCodeQuestionsByCategory(category).slice(0, limit);
    return shuffleQuestionsForTeam(baseList, teamId);
  }, [category, teamId, roundSettings.round1.totalQuestions]);

  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [attemptInitLoading, setAttemptInitLoading] = useState(false);
  const [initRetryNonce, setInitRetryNonce] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(perQuestionSec);
  const [feedback, setFeedback] = useState<QuestionFeedbackState | null>(null);
  const [savingOption, setSavingOption] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const autoSubmittedRef = useRef(false);
  const resumedIndexRef = useRef(false);
  const latestAttemptRef = useRef<QuizAttempt | null>(null);
  const currentIndexRef = useRef<number>(0);
  const questionsRef = useRef<QuizQuestion[]>(questions);
  const questionDeadlineRef = useRef<number | null>(null);
  const pausedRemainingMsRef = useRef<number | null>(null);
  const activeQuestionKeyRef = useRef<string | null>(null);
  const activePerQuestionSecRef = useRef<number>(perQuestionSec);
  const isAdvancingRef = useRef(false);
  const advanceTimerRef = useRef<number | null>(null);
  const syncChainRef = useRef<Promise<void>>(Promise.resolve());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    latestAttemptRef.current = attempt;
  }, [attempt]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  const r1Timer = roundTimers.round1;
  const r1Status = globalEventState.round1Status;
  const isCategoryLocked = category ? round1CategoryStatus[category] === 'locked' : false;
  const isEnded = r1Status === 'ended' || r1Timer.status === 'ended';
  const isPaused = !isEnded && r1Timer.status === 'paused';
  const isActive =
    !isEnded &&
    !isCategoryLocked &&
    (r1Timer.status === 'running' || r1Timer.status === 'paused' || r1Status === 'active');
  const isStandby = !isEnded && !isActive && !isCategoryLocked && r1Status === 'unlocked';

  // Redirect if not authenticated, category not chosen, or Round 1 / category is locked
  useEffect(() => {
    if (loading) return;
    if (!team) {
      navigate('/login', { replace: true });
    } else if (!team.quizCategory) {
      navigate('/login', { replace: true });
    } else if (r1Status === 'locked' || (isCategoryLocked && !attempt?.completed)) {
      navigate('/login', { replace: true });
    }
  }, [loading, team, r1Status, isCategoryLocked, attempt?.completed, navigate]);

  // Subscribe / initialize team's single QuizAttempt in Supabase (depends ONLY on primitive teamId, never team object!)
  useEffect(() => {
    if (!teamId || !category) return;
    const unsubAttempt = subscribeTeamQuizAttempt(teamId, (incoming) => {
      if (!incoming) return;
      const local = latestAttemptRef.current;
      // Never let a lagging server snapshot overwrite newer optimistic answers unless completed
      if (
        local &&
        !incoming.completed &&
        Object.keys(local.answersSnapshot).length > Object.keys(incoming.answersSnapshot).length
      ) {
        return;
      }
      setAttempt(incoming);
      latestAttemptRef.current = incoming;
    });

    if (isActive && questions.length > 0 && team) {
      setAttemptInitLoading(true);
      setError(null);
      getOrCreateQuizAttempt(team, questions.length, category)
        .then((att) => {
          if (!mountedRef.current) return;
          const local = latestAttemptRef.current;
          const merged =
            local &&
            !att.completed &&
            Object.keys(local.answersSnapshot).length > Object.keys(att.answersSnapshot).length
              ? local
              : att;
          setAttempt(merged);
          latestAttemptRef.current = merged;
        })
        .catch((err) => {
          if (!mountedRef.current) return;
          setError(err instanceof Error ? err.message : 'Unable to initialize quiz session.');
        })
        .finally(() => {
          if (mountedRef.current) setAttemptInitLoading(false);
        });
    }

    return () => unsubAttempt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId, teamName, category, isActive, questions.length, initRetryNonce]);

  // On initial load / refresh, jump directly to first unvisited question (no backtracking / no skipping)
  useEffect(() => {
    if (resumedIndexRef.current || !attempt || questions.length === 0) return;
    resumedIndexRef.current = true;
    const firstUnvisited = questions.findIndex(
      (q) => !extractSnapshotResult(attempt.answersSnapshot[q.id]).visited
    );
    if (firstUnvisited >= 0) {
      setCurrentIndex(firstUnvisited);
      currentIndexRef.current = firstUnvisited;
    } else {
      setCurrentIndex(questions.length - 1);
      currentIndexRef.current = questions.length - 1;
      if (!attempt.completed && !autoSubmittedRef.current) {
        void finalizeQuizSubmission(attempt);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, questions]);

  // Auto-submit if Admin explicitly ends Round 1 mid-quiz
  useEffect(() => {
    if (!attempt || attempt.completed || autoSubmittedRef.current) return;
    if (isEnded) {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
      void finalizeQuizSubmission(latestAttemptRef.current ?? attempt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, isEnded]);

  const currentQuestion = questions[currentIndex] ?? null;

  // Serialized non-blocking background persistence so rapid/50-team Supabase hiccups never freeze transitions
  const enqueueSnapshotPersist = (nextAttempt: QuizAttempt, list: QuizQuestion[]) => {
    syncChainRef.current = syncChainRef.current
      .then(async () => {
        const snapshotToSync = latestAttemptRef.current ?? nextAttempt;
        if (snapshotToSync.completed) return;
        await syncQuizSnapshotToRemote(snapshotToSync, list);
      })
      .catch(() => {
        // Answer remains in latestAttemptRef & local recovery backup; retried on next save & final submit
      });
  };

  // Final submission helper with pending-queue flush and safe retry recovery
  const finalizeQuizSubmission = async (workingAttempt: QuizAttempt | null) => {
    if (!mountedRef.current || !workingAttempt || workingAttempt.completed) return;
    if (autoSubmittedRef.current) return;

    autoSubmittedRef.current = true;
    setSubmitFailed(false);
    setError(null);

    try {
      await Promise.race([
        syncChainRef.current,
        new Promise((resolve) => window.setTimeout(resolve, 2000)),
      ]);
      const latest = latestAttemptRef.current ?? workingAttempt;
      const startRef = r1Timer.startedAt ?? globalEventState.round1StartedAt ?? latest.startedAt;
      const elapsedSec = Math.max(1, Math.round((Date.now() - startRef) / 1000));
      const done = await submitQuizAttempt(latest, questionsRef.current, elapsedSec);
      if (mountedRef.current) {
        setAttempt(done);
        latestAttemptRef.current = done;
        soundEngine.playHeistSubmit();
      }
    } catch (err) {
      autoSubmittedRef.current = false;
      if (mountedRef.current) {
        setSubmitFailed(true);
        setError(
          err instanceof Error
            ? `Failed to submit quiz (${err.message}). Click Retry Final Submit.`
            : 'Failed to submit quiz due to server load. Click Retry Final Submit.'
        );
      }
    }
  };

  // Advance safely to next question or submit after Q30 (immune to polling/attempt re-renders)
  const moveNextOrSubmit = async (workingAttempt: QuizAttempt | null) => {
    if (!mountedRef.current || !workingAttempt || workingAttempt.completed) return;

    const idx = currentIndexRef.current;
    const list = questionsRef.current;

    if (idx < list.length - 1) {
      soundEngine.playClick();
      const nextIdx = idx + 1;
      currentIndexRef.current = nextIdx;
      isAdvancingRef.current = false;
      activeQuestionKeyRef.current = null;
      questionDeadlineRef.current = null;
      pausedRemainingMsRef.current = null;
      setFeedback(null);
      setSavingOption(false);
      setSecondsLeft(activePerQuestionSecRef.current);
      setCurrentIndex(nextIdx);
      return;
    }

    // Final question finished -> automatically submit quiz
    await finalizeQuizSubmission(workingAttempt);
  };

  // Case 2 handler: Timer reached 0 before user selected an option
  const handleQuestionTimeout = (timedOutQuestion: QuizQuestion) => {
    if (!mountedRef.current || isAdvancingRef.current) return;
    isAdvancingRef.current = true;
    setSecondsLeft(0);
    setFeedback({ selectedOption: null, isCorrect: false, isTimedOut: true });

    const latest = latestAttemptRef.current;
    if (latest && !latest.completed && !latest.answersSnapshot[timedOutQuestion.id]) {
      const entry: QuizQuestionResultEntry = {
        questionId: timedOutQuestion.id,
        selectedOption: null,
        status: 'not_answered',
        points: 0,
      };
      const optimistic: QuizAttempt = {
        ...latest,
        answersSnapshot: {
          ...latest.answersSnapshot,
          [timedOutQuestion.id]: entry,
        },
        totalQuestions: questionsRef.current.length,
      };
      optimistic.score = computeQuizScore(optimistic.answersSnapshot, questionsRef.current);
      latestAttemptRef.current = optimistic;
      setAttempt(optimistic);
      saveQuizRecoveryBackup(optimistic);
      enqueueSnapshotPersist(optimistic, questionsRef.current);
    }

    if (mountedRef.current) {
      advanceTimerRef.current = window.setTimeout(() => {
        moveNextOrSubmit(latestAttemptRef.current);
      }, 350);
    }
  };

  // Per-question countdown interval (fresh full duration on every question, stops on feedback/pause/end)
  const isFeedbackShowing = feedback !== null;
  useEffect(() => {
    if (!isActive || !attempt || attempt.completed || !currentQuestion || isEnded) {
      return;
    }

    if (activeQuestionKeyRef.current !== currentQuestion.id) {
      activeQuestionKeyRef.current = currentQuestion.id;
      activePerQuestionSecRef.current = perQuestionSec;
      isAdvancingRef.current = false;
      pausedRemainingMsRef.current = null;
      questionDeadlineRef.current = Date.now() + perQuestionSec * 1000;
      setSecondsLeft(perQuestionSec);
    } else if (activePerQuestionSecRef.current !== perQuestionSec && !isFeedbackShowing) {
      // Sync live if perQuestionSeconds finishes loading from Supabase or Admin changes it
      activePerQuestionSecRef.current = perQuestionSec;
      pausedRemainingMsRef.current = null;
      questionDeadlineRef.current = Date.now() + perQuestionSec * 1000;
      setSecondsLeft(perQuestionSec);
    }

    // Stop countdown immediately once user selects an answer or question timed out
    if (isFeedbackShowing) {
      return;
    }

    if (isPaused) {
      if (pausedRemainingMsRef.current === null && questionDeadlineRef.current !== null) {
        pausedRemainingMsRef.current = Math.max(0, questionDeadlineRef.current - Date.now());
      }
      return;
    }

    if (pausedRemainingMsRef.current !== null) {
      questionDeadlineRef.current = Date.now() + pausedRemainingMsRef.current;
      pausedRemainingMsRef.current = null;
    } else if (questionDeadlineRef.current === null) {
      questionDeadlineRef.current = Date.now() + perQuestionSec * 1000;
    }

    const tick = () => {
      if (!questionDeadlineRef.current || isAdvancingRef.current) return;
      const remMs = questionDeadlineRef.current - Date.now();
      const remSec = Math.max(0, Math.ceil(remMs / 1000));
      setSecondsLeft(remSec);
      if (remSec <= 0) {
        window.clearInterval(intervalId);
        handleQuestionTimeout(currentQuestion);
      }
    };

    const intervalId = window.setInterval(tick, 200);
    tick();
    return () => window.clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isActive,
    isPaused,
    isEnded,
    attempt?.completed,
    currentQuestion?.id,
    isFeedbackShowing,
    perQuestionSec,
  ]);

  // Compute live & final counts (Answered vs Correct vs Wrong vs Not Answered)
  const breakdown = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    let answered = 0;
    let notAnswered = 0;

    if (attempt) {
      for (const q of questions) {
        const parsed = extractSnapshotResult(attempt.answersSnapshot[q.id], q.correctOption);
        if (!parsed.visited) continue;
        if (parsed.status === 'not_answered' || !parsed.selectedOption) {
          notAnswered += 1;
        } else {
          answered += 1;
          if (parsed.status === 'correct' || parsed.selectedOption === q.correctOption) {
            correct += 1;
          } else {
            wrong += 1;
          }
        }
      }
      if (attempt.completed) {
        notAnswered = Math.max(0, questions.length - answered);
      }
    }

    return { correct, wrong, answered, notAnswered };
  }, [attempt, questions]);

  if (loading || !team || !category) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#090414] text-white gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#00f5d4]" />
        <span className="font-mono-tech text-xs uppercase tracking-widest text-white/60">
          Loading Round 1 Arena...
        </span>
      </div>
    );
  }

  // Case 1 handler: Participant selects an option before timer ends (optimistic + non-blocking sync!)
  const handleSelectOption = (option: QuizOptionKey) => {
    if (
      !attempt ||
      attempt.completed ||
      !currentQuestion ||
      !isActive ||
      isPaused ||
      isEnded ||
      isAdvancingRef.current ||
      feedback !== null ||
      secondsLeft <= 0
    ) {
      return;
    }

    isAdvancingRef.current = true;
    const isCorrect = option === currentQuestion.correctOption;

    // Immediately stop timer & display Correct/Wrong feedback + lock all options
    setFeedback({ selectedOption: option, isCorrect, isTimedOut: false });
    if (isCorrect) {
      soundEngine.playMissionComplete();
    } else {
      soundEngine.playError();
    }
    setError(null);

    const entry: QuizQuestionResultEntry = {
      questionId: currentQuestion.id,
      selectedOption: option,
      status: isCorrect ? 'correct' : 'wrong',
      points: isCorrect ? currentQuestion.points || 100 : 0,
    };

    const baseAttempt = latestAttemptRef.current ?? attempt;
    const optimistic: QuizAttempt = {
      ...baseAttempt,
      answersSnapshot: {
        ...baseAttempt.answersSnapshot,
        [currentQuestion.id]: entry,
      },
      totalQuestions: questionsRef.current.length,
    };
    optimistic.score = computeQuizScore(optimistic.answersSnapshot, questionsRef.current);

    latestAttemptRef.current = optimistic;
    setAttempt(optimistic);
    saveQuizRecoveryBackup(optimistic);

    setSavingOption(true);
    syncChainRef.current = syncChainRef.current
      .then(async () => {
        const snapshotToSync = latestAttemptRef.current ?? optimistic;
        if (snapshotToSync.completed) return;
        await syncQuizSnapshotToRemote(snapshotToSync, questionsRef.current);
      })
      .catch(() => {
        // Backup remains in latestAttemptRef & localStorage; final submit will sync all answers
      })
      .finally(() => {
        if (mountedRef.current) setSavingOption(false);
      });

    // Never block 2.5s feedback -> next question on network hiccups
    if (mountedRef.current) {
      advanceTimerRef.current = window.setTimeout(() => {
        moveNextOrSubmit(latestAttemptRef.current);
      }, 2500);
    }
  };

  const timerPct = Math.max(0, Math.min(100, (secondsLeft / perQuestionSec) * 100));
  const isUrgent = secondsLeft <= 10 && secondsLeft > 0 && isActive && !isPaused && !feedback;

  return (
    <div className="relative min-h-screen w-full flex flex-col overflow-x-hidden pb-10">
      <ViceBackdrop variant="login" />

      {/* Top HUD */}
      <header className="relative z-20 w-full px-3 sm:px-6 pt-3 sm:pt-4">
        <div className="max-w-[1440px] mx-auto glass-panel rounded-2xl px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                navigate('/login');
              }}
              className="p-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-white/80 hover:text-[#00f5d4] cursor-pointer"
              title="Back to Round Selector"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <span className="text-[10px] font-mono-tech uppercase tracking-[0.22em] text-[#00f5d4]">
                Round 1 ({catLabel}) • {team.name}
              </span>
              <h1 className="font-display text-2xl sm:text-3xl leading-none tracking-wider text-white">
                Vice City Tech Gauntlet
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            {/* Per-Question Countdown Timer in HUD (only timer for Round 1) */}
            <div
              className={`flex items-center gap-2.5 px-4 py-2 rounded-xl border ${
                isEnded
                  ? 'bg-rose-500/20 border-rose-400/55 text-rose-200'
                  : isPaused
                    ? 'bg-amber-500/20 border-amber-400/55 text-amber-200'
                    : isStandby
                      ? 'bg-amber-500/15 border-amber-400/45 text-amber-200'
                      : isUrgent
                        ? 'bg-rose-500/20 border-rose-400/60 text-rose-200 animate-pulse'
                        : 'bg-black/45 border-[#00f5d4]/40 text-white'
              }`}
            >
              <Clock
                className={`w-5 h-5 ${
                  isStandby || isPaused
                    ? 'text-amber-300'
                    : isEnded || isUrgent
                      ? 'text-rose-400'
                      : 'text-[#00f5d4]'
                }`}
              />
              <div>
                <div className="text-[10px] uppercase tracking-widest text-white/60 leading-none">
                  {isEnded
                    ? 'Round 1 Ended'
                    : isPaused
                      ? 'Timer Paused'
                      : isStandby
                        ? 'Standby'
                        : attempt?.completed
                          ? 'Completed'
                          : 'Question Timer'}
                </div>
                <div className="font-mono-tech text-lg font-bold leading-tight">
                  {isEnded || attempt?.completed
                    ? '00s'
                    : isStandby
                      ? `${perQuestionSec}s / Q`
                      : `${secondsLeft}s`}
                </div>
              </div>
            </div>

            {/* Progress Counter */}
            <div className="px-4 py-2 rounded-xl bg-black/45 border border-[#ff2a85]/35">
              <div className="text-[10px] uppercase tracking-widest text-white/60 leading-none">
                Question
              </div>
              <div className="font-mono-tech text-lg font-bold leading-tight text-white">
                {attempt?.completed
                  ? questions.length
                  : Math.min(currentIndex + 1, questions.length || 30)}{' '}
                <span className="text-white/45 text-sm">/ {questions.length || 30}</span>
              </div>
            </div>

            {/* Sound Effects Mute / Unmute */}
            <button
              type="button"
              onClick={toggleSound}
              aria-label="Toggle sound effects"
              className="p-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-white/80 hover:text-[#00f5d4] cursor-pointer"
              title={soundEnabled ? 'Mute Sound Effects' : 'Unmute Sound Effects'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Quiz + Right-Side Live Leaderboard Area */}
      <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 pt-5 flex flex-col lg:flex-row gap-5 items-stretch lg:items-start">
        <div className="flex-1 min-w-0 flex flex-col">
          {error && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-sm flex flex-wrap items-center justify-between gap-3">
              <span>{error}</span>
              {submitFailed && !attempt?.completed && (
                <button
                  type="button"
                  onClick={() => finalizeQuizSubmission(latestAttemptRef.current)}
                  className="px-4 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-mono-tech font-bold uppercase cursor-pointer"
                >
                  Retry Final Submit
                </button>
              )}
            </div>
          )}

          {/* Active but attempt still initializing or failed initial load */}
          {isActive && !isEnded && !attempt && (
            <div className="max-w-xl mx-auto mt-6 glass-panel-pink rounded-3xl p-8 text-center space-y-4">
              {attemptInitLoading ? (
                <>
                  <Loader2 className="w-10 h-10 animate-spin text-[#00f5d4] mx-auto" />
                  <h2 className="font-display text-3xl text-white tracking-wider">
                    Connecting Quiz Session...
                  </h2>
                  <p className="text-xs font-mono-tech text-white/65">
                    Establishing your Round 1 slot in Supabase.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="font-display text-3xl text-rose-200 tracking-wider">
                    Connection Interrupted
                  </h2>
                  <p className="text-xs text-white/75">
                    High traffic delayed your quiz session startup. Tap below to reconnect.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setInitRetryNonce((n) => n + 1);
                    }}
                    className="vice-btn-cyan px-7 py-3 rounded-xl font-display text-2xl tracking-wider cursor-pointer"
                  >
                    RETRY CONNECTION
                  </button>
                </>
              )}
            </div>
          )}

          {isEnded && (
            <div className="mb-4 px-5 py-3.5 rounded-2xl bg-rose-500/20 border border-rose-400/55 text-rose-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 font-mono-tech text-sm font-bold">
                <Lock className="w-4 h-4 text-rose-300 shrink-0" />
                <span>Round 1 has ended.</span>
              </div>
              <span className="text-xs font-mono-tech uppercase tracking-wider text-rose-300">
                Quiz Locked
              </span>
            </div>
          )}

          {isPaused && !attempt?.completed && (
            <div className="mb-4 px-5 py-3.5 rounded-2xl bg-amber-500/20 border border-amber-400/55 text-amber-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 font-mono-tech text-sm font-bold">
                <Pause className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Round 1 Paused by Organizer</span>
              </div>
              <span className="text-xs font-mono-tech uppercase tracking-wider text-amber-300">
                {secondsLeft}s Left on Question
              </span>
            </div>
          )}

          {/* Standby Screen: Unlocked but not yet Started by Admin */}
          {isStandby && !attempt?.completed && (
            <div className="max-w-xl mx-auto mt-6 glass-panel-pink rounded-3xl p-8 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#00f5d4]/15 border border-[#00f5d4]/45 flex items-center justify-center text-[#00f5d4]">
                <BrainCircuit className="w-8 h-8 animate-pulse" />
              </div>
              <p className="text-xs font-mono-tech uppercase tracking-[0.26em] text-[#00f5d4]">
                {catLabel} • Briefing Standby
              </p>
              <h2 className="font-display text-4xl sm:text-5xl text-white tracking-wider">
                Waiting for Admin to Start Quiz
              </h2>
              <p className="text-sm text-white/80 leading-relaxed">
                Your crew <strong>{team.name}</strong> is locked into <strong>{catLabel}</strong>.
                Each of the {questions.length} shuffled questions has a{' '}
                <strong>{perQuestionSec}-second timer</strong>. Answering advances automatically after
                feedback; unanswered questions move forward at 0s.
              </p>
            </div>
          )}

          {/* Round 1 Ended with no active attempt */}
          {isEnded && !attempt && (
            <div className="max-w-xl mx-auto mt-6 glass-panel-pink rounded-3xl p-8 text-center space-y-4">
              <Lock className="w-10 h-10 text-rose-400 mx-auto" />
              <h2 className="font-display text-4xl sm:text-5xl text-white tracking-wider">
                Round 1 has ended.
              </h2>
              <p className="text-sm text-white/75">
                The organizer has closed Round 1. Quiz submissions are now locked.
              </p>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  navigate('/login');
                }}
                className="game-bevel-sm vice-btn-cyan px-7 py-3 font-display text-2xl tracking-wider cursor-pointer"
              >
                RETURN TO ROUND SELECTOR
              </button>
            </div>
          )}

          {/* Submitted / Completed Results & Waiting Screen */}
          {attempt?.completed && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="max-w-2xl w-full mx-auto mt-2 glass-panel-pink rounded-3xl p-7 sm:p-10 text-center space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/45 text-emerald-300 text-xs font-mono-tech uppercase tracking-widest">
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {catLabel} •{' '}
                  {isEnded ? 'Round 1 Ended' : 'Quiz Submitted • Waiting for Round 2'}
                </span>
              </div>

              <h2 className="font-display text-5xl sm:text-6xl vice-gradient-text tracking-wider leading-none">
                ROUND 1 COMPLETE
              </h2>

              <div className="rounded-2xl bg-black/50 border border-white/15 p-5 grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[10px] uppercase text-white/55">Final Score</div>
                  <div className="font-mono-tech text-2xl font-bold text-[#00f5d4] mt-0.5">
                    {attempt.score + (attempt.manualAdjustment || 0)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30">
                  <div className="text-[10px] uppercase text-emerald-200/80">Correct</div>
                  <div className="font-mono-tech text-2xl font-bold text-emerald-300 mt-0.5">
                    {breakdown.correct}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/30">
                  <div className="text-[10px] uppercase text-rose-200/80">Wrong</div>
                  <div className="font-mono-tech text-2xl font-bold text-rose-300 mt-0.5">
                    {breakdown.wrong}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30">
                  <div className="text-[10px] uppercase text-amber-200/80">Not Answered</div>
                  <div className="font-mono-tech text-2xl font-bold text-amber-300 mt-0.5">
                    {breakdown.notAnswered}
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1 p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[10px] uppercase text-white/55">Time</div>
                  <div className="font-mono-tech text-sm font-bold text-[#ffd166] mt-1.5">
                    {formatDurationSec(attempt.timeTakenSec)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs font-mono-tech text-white/60">
                <Trophy className="w-4 h-4 text-[#ffd166]" />
                <span>
                  Submitted at{' '}
                  {attempt.submittedAt
                    ? new Date(attempt.submittedAt).toLocaleTimeString()
                    : 'just now'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  navigate('/login');
                }}
                className="game-bevel-sm vice-btn-cyan px-8 py-3.5 font-display text-2xl tracking-wider cursor-pointer"
              >
                RETURN TO ROUND SELECTOR
              </button>
            </motion.div>
          )}

          {/* Active Question Workspace (1 Question at a time, fresh per-question timer, auto-advance) */}
          {isActive && attempt && !attempt.completed && currentQuestion && (
            <div className="space-y-4">
              {/* Prominent Per-Question Countdown Timer Card */}
              <div className="glass-panel rounded-3xl p-4 sm:p-5 border border-[#00f5d4]/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="px-3.5 py-1.5 rounded-full bg-[#ff2a85]/20 border border-[#ff2a85]/50 text-xs font-mono-tech text-[#ff85bc] font-bold">
                      Question {currentIndex + 1} of {questions.length}
                    </span>
                    <span className="text-xs font-mono-tech text-white/60">
                      +{currentQuestion.points} pts • {catLabel}
                    </span>
                  </div>

                  <div
                    className={`flex items-center gap-2.5 px-4 py-1.5 rounded-2xl border transition ${
                      isUrgent || secondsLeft === 0
                        ? 'bg-rose-500/25 border-rose-400 text-rose-200 shadow-[0_0_24px_rgba(244,63,94,0.45)] animate-pulse'
                        : feedback
                          ? 'bg-white/10 border-white/25 text-white/75'
                          : secondsLeft <= 15
                            ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                            : 'bg-[#00f5d4]/15 border-[#00f5d4]/50 text-[#00f5d4]'
                    }`}
                  >
                    <Timer className="w-5 h-5" />
                    <span className="font-mono-tech text-3xl sm:text-4xl font-extrabold leading-none tabular-nums">
                      {secondsLeft}
                    </span>
                    <span className="text-xs font-mono-tech uppercase opacity-80">sec</span>
                  </div>
                </div>

                {/* Draining Per-Question Bar */}
                <div className="w-full h-2.5 rounded-full bg-black/60 overflow-hidden border border-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      secondsLeft <= 10
                        ? 'bg-gradient-to-r from-rose-500 to-[#ff2a85]'
                        : secondsLeft <= 20
                          ? 'bg-gradient-to-r from-amber-400 to-[#ff7b00]'
                          : 'bg-gradient-to-r from-[#00f5d4] to-[#9d4edd]'
                    }`}
                    style={{ width: `${timerPct}%` }}
                  />
                </div>
              </div>

              {/* Single Question Card */}
              <div className="glass-panel-pink rounded-3xl p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <span className="text-xs font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                    {savingOption
                      ? 'Saving Answer to Supabase...'
                      : feedback?.selectedOption
                        ? 'Answer Saved • Advancing Next Question...'
                        : feedback?.isTimedOut
                          ? 'Time Up • Marked Not Answered'
                          : 'Select One Option Before Timer Reaches 0'}
                  </span>
                  <span className="text-xs font-mono-tech text-white/55">
                    Completed: {breakdown.answered + breakdown.notAnswered} / {questions.length}
                  </span>
                </div>

                <h2 className="text-lg sm:text-2xl font-semibold text-white leading-relaxed">
                  {currentQuestion.question}
                </h2>

                <div className="space-y-3">
                  {(
                    [
                      { key: 'A', text: currentQuestion.optionA },
                      { key: 'B', text: currentQuestion.optionB },
                      { key: 'C', text: currentQuestion.optionC },
                      { key: 'D', text: currentQuestion.optionD },
                    ] as const
                  ).map((opt) => {
                    const hasPicked = Boolean(feedback?.selectedOption);
                    const isThisSelected = hasPicked && feedback?.selectedOption === opt.key;
                    const isThisCorrect = opt.key === currentQuestion.correctOption;

                    let btnClasses =
                      'bg-black/45 border-white/15 text-white/85 hover:bg-white/10 hover:border-white/30';
                    let badgeClasses = 'bg-white/10 text-[#00f5d4] border-white/15';

                    if (hasPicked) {
                      if (isThisCorrect) {
                        btnClasses =
                          'bg-emerald-500/20 border-emerald-400 text-emerald-50 shadow-[0_0_24px_rgba(16,185,129,0.28)]';
                        badgeClasses = 'bg-emerald-400 text-[#04130d] border-emerald-200';
                      } else if (isThisSelected) {
                        btnClasses =
                          'bg-rose-500/20 border-rose-400 text-rose-50 shadow-[0_0_24px_rgba(244,63,94,0.28)]';
                        badgeClasses = 'bg-rose-500 text-white border-rose-200';
                      } else {
                        btnClasses = 'bg-black/30 border-white/10 text-white/40';
                        badgeClasses = 'bg-white/5 text-white/35 border-white/10';
                      }
                    } else if (feedback?.isTimedOut || secondsLeft <= 0) {
                      btnClasses = 'bg-black/30 border-white/10 text-white/40';
                    }

                    return (
                      <button
                        key={opt.key}
                        type="button"
                        disabled={Boolean(feedback) || isPaused || isEnded || secondsLeft <= 0}
                        onClick={() => handleSelectOption(opt.key)}
                        className={`w-full text-left p-4 rounded-2xl border transition flex items-center justify-between gap-4 disabled:cursor-not-allowed cursor-pointer ${btnClasses}`}
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <span
                            className={`w-9 h-9 rounded-xl font-mono-tech font-bold flex items-center justify-center shrink-0 border ${badgeClasses}`}
                          >
                            {opt.key}
                          </span>
                          <span className="text-sm sm:text-base">{opt.text}</span>
                        </div>

                        {hasPicked && isThisCorrect && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/25 border border-emerald-400/60 text-emerald-200 text-xs font-mono-tech font-bold shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Correct
                          </span>
                        )}
                        {hasPicked && isThisSelected && !isThisCorrect && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/25 border border-rose-400/60 text-rose-200 text-xs font-mono-tech font-bold shrink-0">
                            <XCircle className="w-3.5 h-3.5" />
                            Wrong
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Immediate Feedback Banner */}
                {feedback?.selectedOption && (
                  <div
                    className={`px-4 py-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-sm font-mono-tech ${
                      feedback.isCorrect
                        ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                        : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      {feedback.isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                          <span>Correct! +{currentQuestion.points} pts saved.</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 text-rose-300 shrink-0" />
                          <span>
                            Wrong — Correct option is {currentQuestion.correctOption}.
                          </span>
                        </>
                      )}
                    </div>
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-black/40 border border-white/15">
                      {currentIndex < questions.length - 1
                        ? 'Loading next question...'
                        : 'Submitting final quiz...'}
                    </span>
                  </div>
                )}

                {feedback?.isTimedOut && (
                  <div className="px-4 py-3.5 rounded-2xl border bg-amber-500/15 border-amber-400/50 text-amber-200 text-sm font-mono-tech font-bold flex items-center justify-between">
                    <span>Not Answered — Saved to Supabase</span>
                    <span>
                      {currentIndex < questions.length - 1
                        ? 'Loading next question...'
                        : 'Submitting quiz...'}
                    </span>
                  </div>
                )}

                {/* Strict Linear Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs font-mono-tech text-white/55">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#ff2a85]" />
                    No Skipping • No Backtracking • Fresh Timer Per Question
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-emerald-300">✓ {breakdown.correct}</span>
                    <span className="text-rose-300">✗ {breakdown.wrong}</span>
                    <span className="text-amber-300">− {breakdown.notAnswered} Not Answered</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Side (Desktop) / Below Quiz (Mobile): Live Leaderboard */}
        <Round1Leaderboard currentTeamId={team.id} category={category} questions={questions} />
      </main>
    </div>
  );
};
