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
import {
  getOrCreateQuizAttempt,
  markQuestionNotAnswered,
  saveQuizAnswer,
  submitQuizAttempt,
  subscribeQuizQuestions,
  subscribeTeamQuizAttempt,
} from '../services/quizService';
import type { QuizAttempt, QuizOptionKey, QuizQuestion } from '../types/game';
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

  const [rawQuestions, setRawQuestions] = useState<QuizQuestion[]>([]);
  const [questionsLoaded, setQuestionsLoaded] = useState(false);
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(perQuestionSec);
  const [savingOption, setSavingOption] = useState(false);
  const [advancingNote, setAdvancingNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const autoSubmittedRef = useRef(false);
  const resumedIndexRef = useRef(false);
  const latestAttemptRef = useRef<QuizAttempt | null>(null);
  const questionDeadlineRef = useRef<number | null>(null);
  const pausedRemainingMsRef = useRef<number | null>(null);
  const activeQuestionKeyRef = useRef<string | null>(null);
  const timeoutHandledForIdRef = useRef<string | null>(null);

  useEffect(() => {
    latestAttemptRef.current = attempt;
  }, [attempt]);

  const questions = useMemo(
    () => shuffleQuestionsForTeam(rawQuestions, team?.id ?? 'default'),
    [rawQuestions, team?.id]
  );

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

  // Subscribe to quiz questions from Supabase filtered by participant's locked category
  useEffect(() => {
    if (!category) return;
    const unsub = subscribeQuizQuestions((list) => {
      const limit = roundSettings.round1.totalQuestions || 30;
      setRawQuestions(list.slice(0, limit));
      setQuestionsLoaded(true);
    }, category);
    return () => unsub();
  }, [category, roundSettings.round1.totalQuestions]);

  // Subscribe / initialize team's single QuizAttempt for their locked category
  useEffect(() => {
    if (!team || !category) return;
    const unsubAttempt = subscribeTeamQuizAttempt(team.id, (existing) => {
      if (existing) {
        setAttempt(existing);
      }
    });

    if (isActive && questionsLoaded) {
      getOrCreateQuizAttempt(
        team,
        questions.length || roundSettings.round1.totalQuestions,
        category
      )
        .then((att) => setAttempt(att))
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Unable to initialize quiz session.');
        });
    }

    return () => unsubAttempt();
  }, [team, category, isActive, questionsLoaded, questions.length, roundSettings.round1.totalQuestions]);

  // On initial load / refresh, jump directly to first unvisited question (no backtracking / no skipping)
  useEffect(() => {
    if (resumedIndexRef.current || !attempt || questions.length === 0) return;
    resumedIndexRef.current = true;
    const firstUnvisited = questions.findIndex((q) => !attempt.answersSnapshot[q.id]);
    if (firstUnvisited >= 0) {
      setCurrentIndex(firstUnvisited);
    } else {
      setCurrentIndex(questions.length - 1);
      if (!attempt.completed && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        const startRef = r1Timer.startedAt ?? globalEventState.round1StartedAt ?? attempt.startedAt;
        const elapsedSec = Math.max(0, Math.round((Date.now() - startRef) / 1000));
        submitQuizAttempt(attempt, questions, elapsedSec)
          .then((done) => setAttempt(done))
          .catch(() => {});
      }
    }
  }, [attempt, questions, r1Timer.startedAt, globalEventState.round1StartedAt]);

  // Auto-submit if Admin ends Round 1 mid-quiz
  useEffect(() => {
    if (!attempt || attempt.completed || autoSubmittedRef.current) return;
    if (isEnded) {
      autoSubmittedRef.current = true;
      const startRef = r1Timer.startedAt ?? globalEventState.round1StartedAt ?? attempt.startedAt;
      const elapsedSec = Math.max(0, Math.round((Date.now() - startRef) / 1000));
      submitQuizAttempt(attempt, questions, elapsedSec)
        .then((done) => {
          setAttempt(done);
          soundEngine.playHeistSubmit();
        })
        .catch(() => {});
    }
  }, [attempt, isEnded, questions, r1Timer.startedAt, globalEventState.round1StartedAt]);

  const currentQuestion = questions[currentIndex] ?? null;
  const currentAnswerVal =
    currentQuestion && attempt ? attempt.answersSnapshot[currentQuestion.id] : undefined;
  const hasCurrentAnswer = Boolean(currentAnswerVal);
  const isPickedOption =
    currentAnswerVal === 'A' ||
    currentAnswerVal === 'B' ||
    currentAnswerVal === 'C' ||
    currentAnswerVal === 'D';

  // Per-question countdown loop (stops immediately once answered, resets cleanly on every new question)
  useEffect(() => {
    if (!isActive || !attempt || attempt.completed || !currentQuestion || isEnded) {
      return;
    }

    if (activeQuestionKeyRef.current !== currentQuestion.id) {
      activeQuestionKeyRef.current = currentQuestion.id;
      timeoutHandledForIdRef.current = null;
      pausedRemainingMsRef.current = null;
      questionDeadlineRef.current = Date.now() + perQuestionSec * 1000;
      setSecondsLeft(perQuestionSec);
      setAdvancingNote(null);
    }

    // Discard remaining timer as soon as participant answers or question times out
    if (hasCurrentAnswer) {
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
      if (!questionDeadlineRef.current) return;
      const remSec = Math.max(0, Math.ceil((questionDeadlineRef.current - Date.now()) / 1000));
      setSecondsLeft(remSec);
    };

    tick();
    const intervalId = window.setInterval(tick, 200);
    return () => window.clearInterval(intervalId);
  }, [
    isActive,
    isPaused,
    isEnded,
    attempt?.completed,
    currentQuestion?.id,
    hasCurrentAnswer,
    perQuestionSec,
  ]);

  // Case 1: User answered before timer ends -> show feedback for 2.5s then auto-advance (discard remaining timer)
  useEffect(() => {
    if (
      !isActive ||
      isEnded ||
      !currentQuestion ||
      !isPickedOption ||
      latestAttemptRef.current?.completed
    ) {
      return;
    }

    timeoutHandledForIdRef.current = currentQuestion.id;
    setAdvancingNote(
      currentIndex < questions.length - 1
        ? 'Next question in 2.5s...'
        : 'Submitting quiz in 2.5s...'
    );

    const targetQuestionId = currentQuestion.id;
    const timerId = window.setTimeout(async () => {
      if (activeQuestionKeyRef.current !== targetQuestionId) return;
      const workingAttempt = latestAttemptRef.current;
      if (!workingAttempt || workingAttempt.completed) return;

      if (currentIndex < questions.length - 1) {
        soundEngine.playClick();
        setAdvancingNote(null);
        setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1));
      } else {
        autoSubmittedRef.current = true;
        const startRef =
          r1Timer.startedAt ?? globalEventState.round1StartedAt ?? workingAttempt.startedAt;
        const elapsedSec = Math.max(1, Math.round((Date.now() - startRef) / 1000));
        try {
          const done = await submitQuizAttempt(workingAttempt, questions, elapsedSec);
          setAttempt(done);
          soundEngine.playHeistSubmit();
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to submit quiz.');
        }
      }
    }, 2500);

    return () => window.clearTimeout(timerId);
  }, [
    isPickedOption,
    currentQuestion?.id,
    currentIndex,
    questions,
    isActive,
    isEnded,
    r1Timer.startedAt,
    globalEventState.round1StartedAt,
  ]);

  // Case 2: Timer reaches 0 before user answers -> mark NOT_ANSWERED & auto-advance with fresh timer
  useEffect(() => {
    if (
      !isActive ||
      isPaused ||
      isEnded ||
      !currentQuestion ||
      hasCurrentAnswer ||
      !latestAttemptRef.current ||
      latestAttemptRef.current.completed
    ) {
      return;
    }
    if (secondsLeft > 0) return;
    if (timeoutHandledForIdRef.current === currentQuestion.id) return;

    timeoutHandledForIdRef.current = currentQuestion.id;
    let cancelled = false;

    const handleTimeUp = async () => {
      let workingAttempt = latestAttemptRef.current;
      if (!workingAttempt || workingAttempt.completed) return;

      setAdvancingNote('Time is up — Marked as Not Answered...');
      try {
        workingAttempt = await markQuestionNotAnswered(
          workingAttempt,
          currentQuestion,
          questions
        );
        if (!cancelled) {
          setAttempt(workingAttempt);
          latestAttemptRef.current = workingAttempt;
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to record question timeout.');
        }
      }

      // Brief 450ms visual beat at 0 before moving cleanly to next question or submitting
      await new Promise((resolve) => window.setTimeout(resolve, 450));
      if (cancelled) return;

      if (currentIndex < questions.length - 1) {
        soundEngine.playClick();
        setAdvancingNote(null);
        setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1));
      } else {
        autoSubmittedRef.current = true;
        const startRef =
          r1Timer.startedAt ?? globalEventState.round1StartedAt ?? workingAttempt.startedAt;
        const elapsedSec = Math.max(1, Math.round((Date.now() - startRef) / 1000));
        try {
          const done = await submitQuizAttempt(workingAttempt, questions, elapsedSec);
          if (!cancelled) {
            setAttempt(done);
            soundEngine.playHeistSubmit();
          }
        } catch (err) {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : 'Failed to submit quiz.');
          }
        }
      }
    };

    handleTimeUp();

    return () => {
      cancelled = true;
    };
  }, [
    secondsLeft,
    hasCurrentAnswer,
    isActive,
    isPaused,
    isEnded,
    currentQuestion,
    currentIndex,
    questions,
    r1Timer.startedAt,
    globalEventState.round1StartedAt,
  ]);

  // Compute live & final counts (Answered vs Correct vs Wrong vs Not Answered)
  const breakdown = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    let answered = 0;
    let notAnswered = 0;

    if (attempt) {
      for (const q of questions) {
        const val = attempt.answersSnapshot[q.id];
        if (!val) continue;
        if (val === 'NOT_ANSWERED') {
          notAnswered += 1;
        } else {
          answered += 1;
          if (val === q.correctOption) {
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

  const handleSelectOption = async (option: QuizOptionKey) => {
    if (
      !attempt ||
      attempt.completed ||
      !currentQuestion ||
      !isActive ||
      isPaused ||
      isEnded ||
      secondsLeft <= 0
    ) {
      return;
    }
    if (attempt.answersSnapshot[currentQuestion.id]) {
      return;
    }

    soundEngine.playClick();
    setError(null);
    setSavingOption(true);
    try {
      const updated = await saveQuizAnswer(attempt, currentQuestion, option, questions);
      setAttempt(updated);
      latestAttemptRef.current = updated;
      if (option === currentQuestion.correctOption) {
        soundEngine.playMissionComplete();
      } else {
        soundEngine.playError();
      }
    } catch (err) {
      soundEngine.playError();
      setError(err instanceof Error ? err.message : 'Failed to save answer.');
    } finally {
      setSavingOption(false);
    }
  };

  const timerPct = Math.max(0, Math.min(100, (secondsLeft / perQuestionSec) * 100));
  const isUrgent = secondsLeft <= 10 && secondsLeft > 0 && isActive && !isPaused;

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
            {/* Per-Question Countdown Timer in HUD */}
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
            <div className="mb-4 px-4 py-3 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-sm">
              {error}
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
                Round 1 Unlocked • Briefing Standby
              </p>
              <h2 className="font-display text-4xl sm:text-5xl text-white tracking-wider">
                Waiting for Admin to Start Quiz
              </h2>
              <p className="text-sm text-white/80 leading-relaxed">
                Your crew <strong>{team.name}</strong> is ready in the Round 1 lobby. Each of the{' '}
                {questions.length || roundSettings.round1.totalQuestions} shuffled questions has a{' '}
                <strong>{perQuestionSec}-second timer</strong> and advances automatically when the
                timer reaches 0.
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
                  {isEnded
                    ? 'Round 1 has ended. • Quiz Locked'
                    : 'Quiz Submitted • Waiting for Round 2'}
                </span>
              </div>

              <h2 className="font-display text-5xl sm:text-6xl vice-gradient-text tracking-wider leading-none">
                ROUND 1 COMPLETE
              </h2>

              <div className="rounded-2xl bg-black/50 border border-white/15 p-5 grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[10px] uppercase text-white/55">Score</div>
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

          {/* Active Weground Quiz Workspace (1 Question at a time, strict linear flow) */}
          {isActive &&
            attempt &&
            !attempt.completed &&
            currentQuestion &&
            (() => {
              const rawSelected = attempt.answersSnapshot[currentQuestion.id];
              const isOptionPicked =
                rawSelected === 'A' ||
                rawSelected === 'B' ||
                rawSelected === 'C' ||
                rawSelected === 'D';
              const isTimedOutNotAnswered = rawSelected === 'NOT_ANSWERED';
              const isLockedQuestion = Boolean(rawSelected) || secondsLeft <= 0;
              const isSelectionCorrect =
                isOptionPicked && rawSelected === currentQuestion.correctOption;

              return (
                <div className="space-y-4">
                  {/* Prominent Weground-Style Countdown Timer Card at Top */}
                  <div className="glass-panel rounded-3xl p-4 sm:p-5 border border-[#00f5d4]/30 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="px-3.5 py-1.5 rounded-full bg-[#ff2a85]/20 border border-[#ff2a85]/50 text-xs font-mono-tech text-[#ff85bc] font-bold">
                          Question {currentIndex + 1} of {questions.length}
                        </span>
                        <span className="text-xs font-mono-tech text-white/60">
                          +{currentQuestion.points} pt • Auto-advances on answer or 0s
                        </span>
                      </div>

                      <div
                        className={`flex items-center gap-2.5 px-4 py-1.5 rounded-2xl border transition ${
                          isUrgent || secondsLeft === 0
                            ? 'bg-rose-500/25 border-rose-400 text-rose-200 shadow-[0_0_24px_rgba(244,63,94,0.45)] animate-pulse'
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

                    {/* Draining Timer Bar */}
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
                          : isOptionPicked
                            ? 'Answer Saved • Advancing to Next Question...'
                            : isTimedOutNotAnswered
                              ? 'Time Up • Marked Not Answered'
                              : 'Select One Option Before Timer Reaches 0'}
                      </span>
                      <span className="text-xs font-mono-tech text-white/55">
                        Answered: {breakdown.answered} / {questions.length}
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
                        const isThisSelected = isOptionPicked && rawSelected === opt.key;
                        const isThisCorrect = opt.key === currentQuestion.correctOption;

                        let btnClasses =
                          'bg-black/45 border-white/15 text-white/85 hover:bg-white/10 hover:border-white/30';
                        let badgeClasses = 'bg-white/10 text-[#00f5d4] border-white/15';

                        if (isOptionPicked) {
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
                        } else if (secondsLeft === 0 || isTimedOutNotAnswered) {
                          btnClasses = 'bg-black/30 border-white/10 text-white/40';
                        }

                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={
                              isLockedQuestion || savingOption || isPaused || isEnded
                            }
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

                            {isOptionPicked && isThisCorrect && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/25 border border-emerald-400/60 text-emerald-200 text-xs font-mono-tech font-bold shrink-0">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Correct
                              </span>
                            )}
                            {isOptionPicked && isThisSelected && !isThisCorrect && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/25 border border-rose-400/60 text-rose-200 text-xs font-mono-tech font-bold shrink-0">
                                <XCircle className="w-3.5 h-3.5" />
                                Wrong
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Immediate Feedback / Waiting for Timer Banner */}
                    {isOptionPicked && (
                      <div
                        className={`px-4 py-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-sm font-mono-tech ${
                          isSelectionCorrect
                            ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                            : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 font-bold">
                          {isSelectionCorrect ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                              <span>Correct! +{currentQuestion.points} pt saved.</span>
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
                          {advancingNote
                            ? advancingNote
                            : currentIndex < questions.length - 1
                              ? 'Next question in 2.5s...'
                              : 'Submitting quiz in 2.5s...'}
                        </span>
                      </div>
                    )}

                    {!isOptionPicked && advancingNote && (
                      <div className="px-4 py-3.5 rounded-2xl border bg-amber-500/15 border-amber-400/50 text-amber-200 text-sm font-mono-tech font-bold flex items-center justify-between">
                        <span>{advancingNote}</span>
                        <span>0s</span>
                      </div>
                    )}

                    {/* Strict Linear Quiz Footer (No Back, No Skip, No Future Questions) */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs font-mono-tech text-white/55">
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[#ff2a85]" />
                        No Skipping • No Backtracking • Fresh Timer Per Question
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-emerald-300">✓ {breakdown.correct}</span>
                        <span className="text-rose-300">✗ {breakdown.wrong}</span>
                        <span className="text-amber-300">− {breakdown.notAnswered} Skipped/Timeout</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

          {isActive && questionsLoaded && questions.length === 0 && (
            <div className="max-w-lg mx-auto mt-10 glass-panel rounded-3xl p-8 text-center">
              <p className="text-white/80">
                No questions are currently loaded for Round 1. Ask the organizer to add or seed
                questions in Admin HQ.
              </p>
            </div>
          )}
        </div>

        {/* Right Side (Desktop) / Below Quiz (Mobile): Live Leaderboard */}
        <Round1Leaderboard currentTeamId={team.id} category={category} questions={questions} />
      </main>
    </div>
  );
};
