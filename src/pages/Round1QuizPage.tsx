import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Pause,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { Round1Leaderboard } from '../components/Round1Leaderboard';
import { ViceBackdrop } from '../components/ViceBackdrop';
import { useGame } from '../context/GameContext';
import { useServerRoundCountdown } from '../hooks/useCountdown';
import {
  getOrCreateQuizAttempt,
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
    loading,
    soundEnabled,
    toggleSound,
  } = useGame();
  const navigate = useNavigate();

  const [rawQuestions, setRawQuestions] = useState<QuizQuestion[]>([]);
  const [questionsLoaded, setQuestionsLoaded] = useState(false);
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [savingOption, setSavingOption] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoSubmittedRef = useRef(false);
  const resumedIndexRef = useRef(false);

  const questions = useMemo(
    () => shuffleQuestionsForTeam(rawQuestions, team?.id ?? 'default'),
    [rawQuestions, team?.id]
  );

  const r1Timer = roundTimers.round1;
  const countdown = useServerRoundCountdown(r1Timer);
  const r1Status = globalEventState.round1Status;
  const isEnded =
    r1Status === 'ended' || countdown.isEnded || (r1Timer.status === 'running' && countdown.isExpired);
  const isPaused = !isEnded && countdown.isPaused;
  const isActive = !isEnded && (r1Timer.status === 'running' || r1Timer.status === 'paused' || r1Status === 'active');
  const isStandby = !isEnded && !isActive && r1Status === 'unlocked';

  // Redirect if not authenticated or Round 1 is locked
  useEffect(() => {
    if (!loading && !team) {
      navigate('/login', { replace: true });
    } else if (!loading && team && r1Status === 'locked') {
      navigate('/login', { replace: true });
    }
  }, [loading, team, r1Status, navigate]);

  // Subscribe to quiz questions from Supabase
  useEffect(() => {
    const unsub = subscribeQuizQuestions((list) => {
      const limit = roundSettings.round1.totalQuestions || 30;
      setRawQuestions(list.slice(0, limit));
      setQuestionsLoaded(true);
    });
    return () => unsub();
  }, [roundSettings.round1.totalQuestions]);

  // Subscribe / initialize team's single QuizAttempt
  useEffect(() => {
    if (!team) return;
    const unsubAttempt = subscribeTeamQuizAttempt(team.id, (existing) => {
      if (existing) {
        setAttempt(existing);
      }
    });

    if (isActive && questionsLoaded) {
      getOrCreateQuizAttempt(team, questions.length || roundSettings.round1.totalQuestions)
        .then((att) => setAttempt(att))
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Unable to initialize quiz session.');
        });
    }

    return () => unsubAttempt();
  }, [team, isActive, questionsLoaded, questions.length, roundSettings.round1.totalQuestions]);

  // On initial load / refresh, jump directly to first unanswered question (no backtracking)
  useEffect(() => {
    if (resumedIndexRef.current || !attempt || questions.length === 0) return;
    resumedIndexRef.current = true;
    const firstUnanswered = questions.findIndex((q) => !attempt.answersSnapshot[q.id]);
    if (firstUnanswered >= 0) {
      setCurrentIndex(firstUnanswered);
    } else {
      setCurrentIndex(questions.length - 1);
    }
  }, [attempt, questions]);

  // Auto-submit on timer expiry or when organizer ends Round 1
  useEffect(() => {
    if (!attempt || attempt.completed || autoSubmittedRef.current) return;
    if (isEnded) {
      autoSubmittedRef.current = true;
      setConfirmOpen(false);
      const startRef = r1Timer.startedAt ?? globalEventState.round1StartedAt ?? attempt.startedAt;
      const elapsedSec = Math.max(0, Math.round((Date.now() - startRef) / 1000));
      submitQuizAttempt(attempt, questions, elapsedSec)
        .then((done) => {
          setAttempt(done);
          soundEngine.playHeistSubmit();
        })
        .catch(() => {});
    }
  }, [
    attempt,
    isEnded,
    questions,
    r1Timer.startedAt,
    globalEventState.round1StartedAt,
  ]);

  const currentQuestion = questions[currentIndex] ?? null;
  const answeredCount = useMemo(() => {
    if (!attempt) return 0;
    return questions.filter((q) => Boolean(attempt.answersSnapshot[q.id])).length;
  }, [attempt, questions]);

  if (loading || !team) {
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
      isEnded
    ) {
      return;
    }
    // Enforce no backtracking / single answer per question
    if (attempt.answersSnapshot[currentQuestion.id]) {
      return;
    }
    soundEngine.playClick();
    setError(null);
    setSavingOption(true);
    try {
      const updated = await saveQuizAnswer(attempt, currentQuestion, option, questions);
      setAttempt(updated);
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

  const handleSubmitQuiz = async () => {
    if (!attempt || attempt.completed) return;
    setSubmitting(true);
    setError(null);
    try {
      const startRef = r1Timer.startedAt ?? globalEventState.round1StartedAt ?? attempt.startedAt;
      const elapsedSec = Math.max(1, Math.round((Date.now() - startRef) / 1000));
      const finalized = await submitQuizAttempt(attempt, questions, elapsedSec);
      setAttempt(finalized);
      setConfirmOpen(false);
      soundEngine.playHeistSubmit();
    } catch (err) {
      soundEngine.playError();
      setError(err instanceof Error ? err.message : 'Failed to submit quiz.');
    } finally {
      setSubmitting(false);
    }
  };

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
                Round 1 – Quiz • {team.name}
              </span>
              <h1 className="font-display text-2xl sm:text-3xl leading-none tracking-wider text-white">
                Vice City Tech Gauntlet
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            {/* Timer */}
            <div
              className={`flex items-center gap-2.5 px-4 py-2 rounded-xl border ${
                isEnded
                  ? 'bg-rose-500/20 border-rose-400/55 text-rose-200'
                  : isPaused
                    ? 'bg-amber-500/20 border-amber-400/55 text-amber-200'
                    : isStandby
                      ? 'bg-amber-500/15 border-amber-400/45 text-amber-200'
                      : countdown.isUrgent
                        ? 'bg-rose-500/15 border-rose-400/50 text-rose-300 animate-pulse'
                        : 'bg-black/45 border-[#00f5d4]/35 text-white'
              }`}
            >
              <Clock className={`w-5 h-5 ${isStandby || isPaused ? 'text-amber-300' : isEnded ? 'text-rose-400' : 'text-[#00f5d4]'}`} />
              <div>
                <div className="text-[10px] uppercase tracking-widest text-white/60 leading-none">
                  {isEnded
                    ? 'Round 1 Ended'
                    : isPaused
                      ? 'Timer Paused'
                      : isStandby
                        ? 'Standby'
                        : attempt?.completed
                          ? 'Submitted'
                          : 'Quiz Timer'}
                </div>
                <div className="font-mono-tech text-lg font-bold leading-tight">
                  {isEnded ? '00:00' : countdown.formatted}
                </div>
              </div>
            </div>

            {/* Answered Counter */}
            <div className="px-4 py-2 rounded-xl bg-black/45 border border-[#ff2a85]/35">
              <div className="text-[10px] uppercase tracking-widest text-white/60 leading-none">
                Answered
              </div>
              <div className="font-mono-tech text-lg font-bold leading-tight text-white">
                {answeredCount}{' '}
                <span className="text-white/45 text-sm">/ {questions.length || 30}</span>
              </div>
            </div>

            {/* Sound Effects Mute / Unmute */}
            <div className="flex items-center gap-1.5">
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

            {isActive && !isPaused && attempt && !attempt.completed && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setConfirmOpen(true);
                }}
                className="game-bevel-sm vice-btn-primary px-5 py-2.5 font-display text-xl tracking-wider text-white flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Submit Quiz</span>
              </button>
            )}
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
                <span>Round 1 Timer Paused by Organizer</span>
              </div>
              <span className="text-xs font-mono-tech uppercase tracking-wider text-amber-300">
                {countdown.formatted}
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
                Your crew <strong>{team.name}</strong> is ready in the Round 1 lobby. All{' '}
                {questions.length || roundSettings.round1.totalQuestions} questions and the{' '}
                {Math.max(1, Math.round(r1Timer.configuredDuration / 60))}-minute synchronized timer
                will launch automatically once the organizer starts Round 1.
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
                The Round 1 timer reached 00:00 or the organizer closed this round. Quiz submissions
                are now locked.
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

          {/* Submitted / Locked Final Summary Card */}
          {attempt?.completed && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="max-w-2xl w-full mx-auto mt-2 glass-panel-pink rounded-3xl p-7 sm:p-10 text-center space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/45 text-emerald-300 text-xs font-mono-tech uppercase tracking-widest">
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {isEnded ? 'Round 1 has ended. • Quiz Locked' : 'Submission Locked • Duplicate Attempts Disabled'}
                </span>
              </div>

              <h2 className="font-display text-5xl sm:text-6xl vice-gradient-text tracking-wider leading-none">
                {isEnded ? 'ROUND 1 HAS ENDED' : 'ROUND 1 COMPLETE'}
              </h2>

              <div className="rounded-2xl bg-black/50 border border-white/15 p-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[10px] uppercase text-white/55">Score</div>
                  <div className="font-mono-tech text-2xl font-bold text-[#00f5d4] mt-0.5">
                    {attempt.score + (attempt.manualAdjustment || 0)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[10px] uppercase text-white/55">Questions</div>
                  <div className="font-mono-tech text-2xl font-bold text-white mt-0.5">
                    {questions.length || attempt.totalQuestions}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[10px] uppercase text-white/55">Time Taken</div>
                  <div className="font-mono-tech text-lg font-bold text-[#ffd166] mt-1">
                    {formatDurationSec(attempt.timeTakenSec)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[10px] uppercase text-white/55">Status</div>
                  <div className="font-mono-tech text-sm font-bold text-emerald-300 mt-1.5 flex items-center justify-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Saved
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

          {/* Active Quiz Workspace */}
          {isActive && attempt && !attempt.completed && currentQuestion && (() => {
            const selectedOption = attempt.answersSnapshot[currentQuestion.id];
            const isAnswered = Boolean(selectedOption);
            const isSelectionCorrect =
              isAnswered && selectedOption === currentQuestion.correctOption;

            return (
              <div className="space-y-5">
                <div className="glass-panel-pink rounded-3xl p-6 sm:p-8 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
                    <span className="px-3 py-1 rounded-full bg-[#00f5d4]/15 border border-[#00f5d4]/40 text-xs font-mono-tech text-[#00f5d4] font-bold">
                      Question {currentIndex + 1} of {questions.length}
                    </span>
                    <span className="text-xs font-mono-tech text-white/60">
                      {savingOption ? 'Saving...' : isAnswered ? 'Locked & Saved' : 'Single Attempt'} •{' '}
                      {currentQuestion.points} pt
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
                      const isThisSelected = selectedOption === opt.key;
                      const isThisCorrect = opt.key === currentQuestion.correctOption;

                      let btnClasses =
                        'bg-black/45 border-white/15 text-white/85 hover:bg-white/10 hover:border-white/30';
                      let badgeClasses = 'bg-white/10 text-[#00f5d4] border-white/15';

                      if (isAnswered) {
                        if (isThisCorrect) {
                          btnClasses =
                            'bg-emerald-500/20 border-emerald-400 text-emerald-50 shadow-[0_0_24px_rgba(16,185,129,0.25)]';
                          badgeClasses = 'bg-emerald-400 text-[#04130d] border-emerald-200';
                        } else if (isThisSelected) {
                          btnClasses =
                            'bg-rose-500/20 border-rose-400 text-rose-50 shadow-[0_0_24px_rgba(244,63,94,0.25)]';
                          badgeClasses = 'bg-rose-500 text-white border-rose-200';
                        } else {
                          btnClasses = 'bg-black/30 border-white/10 text-white/45';
                          badgeClasses = 'bg-white/5 text-white/40 border-white/10';
                        }
                      }

                      return (
                        <button
                          key={opt.key}
                          type="button"
                          disabled={isAnswered || savingOption || isPaused || isEnded}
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

                          {isAnswered && isThisCorrect && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/25 border border-emerald-400/60 text-emerald-200 text-xs font-mono-tech font-bold shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Correct
                            </span>
                          )}
                          {isAnswered && isThisSelected && !isThisCorrect && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/25 border border-rose-400/60 text-rose-200 text-xs font-mono-tech font-bold shrink-0">
                              <XCircle className="w-3.5 h-3.5" />
                              Wrong
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Immediate Answer Feedback Banner */}
                  {isAnswered && (
                    <div
                      className={`px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-sm font-mono-tech ${
                        isSelectionCorrect
                          ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                          : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-bold">
                        {isSelectionCorrect ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                            <span>Correct! +{currentQuestion.points} pt saved.</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4 text-rose-300" />
                            <span>
                              Wrong — Correct option is {currentQuestion.correctOption}.
                            </span>
                          </>
                        )}
                      </div>
                      <span className="text-[11px] uppercase tracking-wider opacity-80">
                        Locked
                      </span>
                    </div>
                  )}

                  {/* Forward-Only Navigation (No Backtracking) */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono-tech text-white/50">
                      <Lock className="w-3.5 h-3.5 text-[#ff2a85]" />
                      No Backtracking • Answers lock immediately
                    </span>

                    {currentIndex < questions.length - 1 ? (
                      <button
                        type="button"
                        disabled={!isAnswered || isPaused || isEnded}
                        onClick={() => {
                          soundEngine.playClick();
                          setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
                        }}
                        className="vice-btn-cyan px-6 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <span>Next Question</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isPaused || isEnded}
                        onClick={() => {
                          soundEngine.playClick();
                          setConfirmOpen(true);
                        }}
                        className="vice-btn-primary px-6 py-2.5 rounded-xl font-display text-xl tracking-wider text-white flex items-center gap-2 cursor-pointer disabled:opacity-40"
                      >
                        <Send className="w-4 h-4" />
                        <span>Finish & Submit</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Compact Question Matrix below question card (Forward-Only) */}
                <div className="glass-panel rounded-3xl p-5 space-y-3.5">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <h3 className="font-display text-xl tracking-wider text-white">
                      Question Progress Matrix
                    </h3>
                    <span className="text-xs font-mono-tech text-[#00f5d4]">
                      {answeredCount}/{questions.length} Answered
                    </span>
                  </div>

                  <div className="grid grid-cols-6 sm:grid-cols-10 gap-2">
                    {questions.map((q, idx) => {
                      const selected = attempt.answersSnapshot[q.id];
                      const answered = Boolean(selected);
                      const isCorrect = answered && selected === q.correctOption;
                      const isCurrent = idx === currentIndex;
                      const isPastOrLocked = idx < currentIndex || answered;

                      return (
                        <button
                          key={q.id}
                          type="button"
                          disabled={isPastOrLocked || isCurrent || isPaused || isEnded}
                          onClick={() => {
                            if (idx > currentIndex && !answered) {
                              soundEngine.playClick();
                              setCurrentIndex(idx);
                            }
                          }}
                          title={
                            isCurrent
                              ? 'Current Question'
                              : answered
                                ? 'Locked (Already Answered)'
                                : idx < currentIndex
                                  ? 'Locked (No Backtracking)'
                                  : `Jump forward to Q${idx + 1}`
                          }
                          className={`h-9 rounded-xl font-mono-tech text-xs font-bold border transition ${
                            isCurrent
                              ? 'bg-[#ff2a85] border-white text-white shadow-[0_0_16px_rgba(255,42,133,0.7)]'
                              : answered
                                ? isCorrect
                                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300 opacity-85 cursor-not-allowed'
                                  : 'bg-rose-500/20 border-rose-400/60 text-rose-300 opacity-85 cursor-not-allowed'
                                : idx < currentIndex
                                  ? 'bg-black/30 border-white/10 text-white/30 cursor-not-allowed'
                                  : 'bg-black/45 border-white/15 text-white/75 hover:bg-white/10 cursor-pointer'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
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
        <Round1Leaderboard currentTeamId={team.id} questions={questions} />
      </main>

      {/* Confirm Submit Modal */}
      {confirmOpen && attempt && !attempt.completed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md glass-panel-pink rounded-3xl p-6 sm:p-7 space-y-4">
            <h2 className="font-display text-3xl text-white tracking-wider">
              Submit Round 1 Quiz?
            </h2>
            <p className="text-sm text-white/75 leading-relaxed">
              You have answered <strong>{answeredCount}</strong> of{' '}
              <strong>{questions.length}</strong> questions. Once submitted, editing is permanently
              locked for your crew.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="flex-1 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold text-white cursor-pointer"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitQuiz}
                className="flex-1 game-bevel-sm vice-btn-primary py-3 font-display text-2xl tracking-wider text-white cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'SUBMITTING...' : 'CONFIRM SUBMIT'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
