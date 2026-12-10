import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  GraduationCap,
  Lock,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Save,
  Search,
  Square,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  endRoundTimer,
  pauseRoundTimer,
  resetRoundTimer,
  resumeRoundTimer,
  startRoundTimer,
} from '../../services/timerService';
import {
  clearAllQuizAttempts,
  deleteQuizAttempt,
  extractSnapshotEntry,
  getAttemptBreakdown,
  updateQuizManualAdjustment,
} from '../../services/quizService';
import { setRound1CategoryStatus, setRoundControlStatus } from '../../services/eventService';
import type {
  GlobalEventState,
  QuizAttempt,
  QuizCategory,
  QuizQuestion,
  RoundControlStatus,
  RoundSetting,
  RoundTimer,
  TeamDocument,
} from '../../types/game';
import { soundEngine } from '../../utils/sound';

interface AdminRound1TabProps {
  teams: TeamDocument[];
  questions: QuizQuestion[];
  attempts: QuizAttempt[];
  globalEventState: GlobalEventState;
  round1Setting: RoundSetting;
  round1Timer: RoundTimer;
  round1CategoryStatus: Record<QuizCategory, RoundControlStatus>;
  onCategoryStatusChange: (next: Record<QuizCategory, RoundControlStatus>) => void;
  onStateChange: (next: GlobalEventState) => void;
  onTimerChange: (next: RoundTimer) => void;
  onError: (msg: string) => void;
}

function formatTimeSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export const AdminRound1Tab: React.FC<AdminRound1TabProps> = ({
  teams,
  questions,
  attempts,
  globalEventState,
  round1Setting,
  round1Timer,
  round1CategoryStatus,
  onCategoryStatusChange,
  onStateChange,
  onTimerChange,
  onError,
}) => {
  const [activeCategory, setActiveCategory] = useState<QuizCategory>('first_year');
  const [subTab, setSubTab] = useState<'leaderboard' | 'questions'>('leaderboard');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  // Attempt Inspector state
  const [inspectedAttempt, setInspectedAttempt] = useState<QuizAttempt | null>(null);
  const [manualAdjInput, setManualAdjInput] = useState('0');
  const [savingAdj, setSavingAdj] = useState(false);

  const r1Status = globalEventState.round1Status;

  const categoryQuestions = useMemo(
    () => questions.filter((q) => (q.category ?? 'first_year') === activeCategory),
    [questions, activeCategory]
  );

  const categoryAttempts = useMemo(
    () => attempts.filter((a) => (a.category ?? 'first_year') === activeCategory),
    [attempts, activeCategory]
  );

  const firstYearQCount = useMemo(
    () => questions.filter((q) => (q.category ?? 'first_year') === 'first_year').length,
    [questions]
  );
  const secondYearQCount = useMemo(
    () => questions.filter((q) => (q.category ?? 'first_year') === 'second_year').length,
    [questions]
  );
  const firstYearACount = useMemo(
    () => attempts.filter((a) => (a.category ?? 'first_year') === 'first_year').length,
    [attempts]
  );
  const secondYearACount = useMemo(
    () => attempts.filter((a) => (a.category ?? 'first_year') === 'second_year').length,
    [attempts]
  );

  // Analytics strictly scoped to the selected category section
  const stats = useMemo(() => {
    const registeredCatTeams = teams.filter((t) => t.quizCategory === activeCategory).length;
    const totalTeams = Math.max(registeredCatTeams, categoryAttempts.length);
    const completedAttempts = categoryAttempts.filter((a) => a.completed);
    const completedCount = completedAttempts.length;
    const remainingCount = Math.max(0, totalTeams - completedCount);

    const scores = completedAttempts.map((a) => a.score + (a.manualAdjustment || 0));
    const avgScore = scores.length
      ? Math.round((scores.reduce((s, v) => s + v, 0) / scores.length) * 10) / 10
      : 0;
    const highestScore = scores.length ? Math.max(...scores) : 0;
    const lowestScore = scores.length ? Math.min(...scores) : 0;

    return {
      totalTeams,
      completedCount,
      remainingCount,
      avgScore,
      highestScore,
      lowestScore,
    };
  }, [teams, activeCategory, categoryAttempts]);

  const rankedAttempts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = categoryAttempts.filter((a) => (a.teamName ?? '').toLowerCase().includes(q));
    return [...filtered].sort((a, b) => {
      const totalA = a.score + (a.manualAdjustment || 0);
      const totalB = b.score + (b.manualAdjustment || 0);
      if (totalB !== totalA) return totalB - totalA;
      if (a.completed !== b.completed) return a.completed ? -1 : 1;
      const timeA = a.timeTakenSec || Number.MAX_SAFE_INTEGER;
      const timeB = b.timeTakenSec || Number.MAX_SAFE_INTEGER;
      return timeA - timeB;
    });
  }, [categoryAttempts, search]);

  const handleToggleCategoryLock = async (cat: QuizCategory) => {
    setBusy(true);
    try {
      const current = round1CategoryStatus[cat];
      const nextStatus: RoundControlStatus = current === 'locked' ? 'unlocked' : 'locked';
      const nextMap = await setRound1CategoryStatus(cat, nextStatus);
      onCategoryStatusChange(nextMap);
      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      onError(err instanceof Error ? err.message : 'Failed to toggle category quiz lock.');
    } finally {
      setBusy(false);
    }
  };

  const handleControl = async (status: RoundControlStatus) => {
    setBusy(true);
    try {
      if (status === 'active') {
        const res = await startRoundTimer('round1', round1Timer, globalEventState);
        onTimerChange(res.timer);
        onStateChange(res.globalState);
      } else if (status === 'ended') {
        const res = await endRoundTimer('round1', round1Timer, globalEventState);
        onTimerChange(res.timer);
        onStateChange(res.globalState);
      } else {
        const next = await setRoundControlStatus(
          'round1',
          status,
          globalEventState,
          Math.max(1, Math.round(round1Timer.configuredDuration / 60)) || round1Setting.durationMinutes
        );
        onStateChange(next);
      }
      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      onError(err instanceof Error ? err.message : 'Failed to update Round 1 state.');
    } finally {
      setBusy(false);
    }
  };

  const handlePauseOrResume = async () => {
    setBusy(true);
    try {
      const res =
        round1Timer.status === 'running'
          ? await pauseRoundTimer('round1', round1Timer, globalEventState)
          : await resumeRoundTimer('round1', round1Timer, globalEventState);
      onTimerChange(res.timer);
      onStateChange(res.globalState);
      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      onError(err instanceof Error ? err.message : 'Failed to pause/resume Round 1 timer.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetTimer = async () => {
    setBusy(true);
    try {
      const res = await resetRoundTimer('round1', round1Timer, globalEventState);
      onTimerChange(res.timer);
      onStateChange(res.globalState);
      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      onError(err instanceof Error ? err.message : 'Failed to reset Round 1 timer.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    soundEngine.playClick();
    const headers = [
      'Rank',
      'Category',
      'Team Name',
      'Auto Score',
      'Manual Adjustment',
      'Final Score',
      'Total Questions',
      'Completed',
      'Time Taken (sec)',
      'Submitted Time',
      'Answers JSON',
    ];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    const rows = rankedAttempts.map((a, idx) =>
      [
        idx + 1,
        activeCategory === 'second_year' ? 'Second Year' : 'First Year',
        a.teamName,
        a.score,
        a.manualAdjustment || 0,
        a.score + (a.manualAdjustment || 0),
        a.totalQuestions,
        a.completed ? 'Yes' : 'No',
        a.timeTakenSec,
        a.submittedAt ? new Date(a.submittedAt).toISOString() : 'In Progress',
        JSON.stringify(a.answersSnapshot),
      ]
        .map(esc)
        .join(',')
    );

    const csv = [headers.map(esc).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `grand-tech-ai-round1-${activeCategory}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Round 1 Command Bar */}
      <section className="glass-panel-pink rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-black/50 border border-white/15">
            <Clock className="w-5 h-5 text-[#00f5d4]" />
            <div>
              <div className="text-[10px] font-mono-tech uppercase tracking-widest text-white/55">
                Per Question Timer
              </div>
              <div className="font-mono-tech text-2xl font-bold text-white leading-none">
                {round1Setting.perQuestionSeconds ?? 60}s / Q
              </div>
            </div>
          </div>

          <div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono-tech font-bold uppercase border ${
                round1Timer.status === 'running'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                  : round1Timer.status === 'paused'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                    : round1Timer.status === 'ended' || r1Status === 'ended'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-400/50'
                      : r1Status === 'unlocked'
                        ? 'bg-[#00f5d4]/20 text-[#00f5d4] border-[#00f5d4]/50'
                        : 'bg-white/10 text-white/70 border-white/25'
              }`}
            >
              ROUND 1: {round1Timer.status === 'paused' ? 'PAUSED' : r1Status.toUpperCase()}
            </span>
            <p className="text-xs text-white/70 mt-1">
              {firstYearQCount} First Year • {secondYearQCount} Second Year •{' '}
              {round1Setting.perQuestionSeconds ?? 60}s per question (Weground mode)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {r1Status === 'locked' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleControl('unlocked')}
              className="vice-btn-cyan px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              <span>Unlock Round 1</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleControl('locked')}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>Lock Round 1</span>
            </button>
          )}

          {round1Timer.status !== 'running' && round1Timer.status !== 'paused' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleControl('active')}
              className="vice-btn-primary px-5 py-2 rounded-xl font-display text-xl tracking-wider text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>{round1Timer.status === 'ended' ? 'Restart Round 1' : 'Start Round 1'}</span>
            </button>
          )}

          {(round1Timer.status === 'running' || round1Timer.status === 'paused') && (
            <button
              type="button"
              disabled={busy}
              onClick={handlePauseOrResume}
              className="vice-btn-cyan px-4 py-2 rounded-xl font-display text-lg tracking-wider flex items-center gap-1.5 cursor-pointer"
            >
              {round1Timer.status === 'running' ? (
                <>
                  <Pause className="w-4 h-4 fill-current" />
                  <span>Pause Round 1</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Resume Round 1</span>
                </>
              )}
            </button>
          )}

          {(round1Timer.status === 'running' || round1Timer.status === 'paused') && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleControl('ended')}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 font-display text-xl tracking-wider text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-4 h-4 fill-white" />
              <span>End Round 1</span>
            </button>
          )}

          {round1Timer.status !== 'idle' && (
            <button
              type="button"
              disabled={busy}
              onClick={handleResetTimer}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Timer</span>
            </button>
          )}
        </div>
      </section>

      {/* Two Independent Round 1 Sections: First Year & Second Year */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(
          [
            {
              id: 'first_year' as QuizCategory,
              title: 'First Year',
              subtitle: 'Manage First Year Questions, Leaderboard, Results, CSV & Lock',
              qCount: firstYearQCount,
              aCount: firstYearACount,
              icon: <GraduationCap className="w-5 h-5" />,
              accent: 'cyan',
            },
            {
              id: 'second_year' as QuizCategory,
              title: 'Second Year',
              subtitle: 'Manage Second Year Questions, Leaderboard, Results, CSV & Lock',
              qCount: secondYearQCount,
              aCount: secondYearACount,
              icon: <Rocket className="w-5 h-5" />,
              accent: 'pink',
            },
          ] as const
        ).map((sec) => {
          const isSelected = activeCategory === sec.id;
          const catLocked = round1CategoryStatus[sec.id] === 'locked';
          return (
            <div
              key={sec.id}
              onClick={() => {
                soundEngine.playClick();
                setActiveCategory(sec.id);
                setInspectedAttempt(null);
              }}
              className={`rounded-2xl p-4 sm:p-5 border transition cursor-pointer flex flex-col justify-between gap-3 ${
                isSelected
                  ? sec.accent === 'cyan'
                    ? 'bg-gradient-to-br from-[#00f5d4]/15 via-[#120b28]/90 to-black/75 border-[#00f5d4] shadow-[0_0_24px_rgba(0,245,212,0.2)]'
                    : 'bg-gradient-to-br from-[#ff2a85]/18 via-[#1a082c]/90 to-black/75 border-[#ff2a85] shadow-[0_0_24px_rgba(255,42,133,0.22)]'
                  : 'glass-panel border-white/15 opacity-80 hover:opacity-100'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                      sec.accent === 'cyan'
                        ? 'bg-[#00f5d4]/20 border-[#00f5d4]/45 text-[#00f5d4]'
                        : 'bg-[#ff2a85]/20 border-[#ff2a85]/45 text-[#ff2a85]'
                    }`}
                  >
                    {sec.icon}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-2xl text-white tracking-wider leading-none">
                        {sec.title}
                      </h3>
                      {isSelected && (
                        <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-mono-tech uppercase text-white">
                          Active View
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-white/65 mt-0.5">{sec.subtitle}</p>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono-tech font-bold border uppercase shrink-0 ${
                    catLocked
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                      : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  }`}
                >
                  {catLocked ? 'LOCKED' : 'UNLOCKED'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <div className="flex items-center gap-3 text-xs font-mono-tech text-white/75">
                  <span>{sec.qCount} Questions</span>
                  <span>•</span>
                  <span>{sec.aCount} Attempts</span>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleCategoryLock(sec.id);
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                    catLocked
                      ? 'bg-[#00f5d4]/20 border-[#00f5d4]/50 text-[#00f5d4] hover:bg-[#00f5d4]/30'
                      : 'bg-rose-500/15 border-rose-400/45 text-rose-200 hover:bg-rose-500/25'
                  }`}
                >
                  {catLocked ? (
                    <>
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Unlock {sec.title} Quiz</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Lock {sec.title} Quiz</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 6 Category Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-[11px] uppercase text-white/55">Registered Teams</div>
          <div className="font-display text-3xl text-white mt-1">{stats.totalTeams}</div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-[11px] uppercase text-white/55">Teams Completed</div>
          <div className="font-display text-3xl text-emerald-300 mt-1">{stats.completedCount}</div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-[11px] uppercase text-white/55">Teams Remaining</div>
          <div className="font-display text-3xl text-amber-300 mt-1">{stats.remainingCount}</div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-[11px] uppercase text-white/55">Average Score</div>
          <div className="font-display text-3xl text-[#00f5d4] mt-1">{stats.avgScore}</div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-[11px] uppercase text-white/55">Highest Score</div>
          <div className="font-display text-3xl text-[#ffd166] mt-1">{stats.highestScore}</div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-[11px] uppercase text-white/55">Lowest Score</div>
          <div className="font-display text-3xl text-[#ff2a85] mt-1">{stats.lowestScore}</div>
        </div>
      </div>

      {/* Sub-navigation: Leaderboard vs Question Bank */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('leaderboard')}
            className={`px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer transition ${
              subTab === 'leaderboard'
                ? 'bg-[#00f5d4]/20 border-[#00f5d4] text-[#00f5d4]'
                : 'bg-white/5 border-white/15 text-white/70 hover:text-white'
            }`}
          >
            Live Leaderboard ({categoryAttempts.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('questions')}
            className={`px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer transition ${
              subTab === 'questions'
                ? 'bg-[#ff2a85]/20 border-[#ff2a85] text-[#ff8ec0]'
                : 'bg-white/5 border-white/15 text-white/70 hover:text-white'
            }`}
          >
            Question Bank ({categoryQuestions.length})
          </button>
        </div>

        {subTab === 'leaderboard' ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-white/40 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search team..."
                className="pl-9 pr-3 py-2 rounded-xl bg-black/50 border border-white/15 text-sm text-white focus:outline-none focus:border-[#00f5d4]"
              />
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="vice-btn-cyan px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export {activeCategory === 'second_year' ? 'Second Year' : 'First Year'} CSV</span>
            </button>
            {categoryAttempts.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  const label = activeCategory === 'second_year' ? 'Second Year' : 'First Year';
                  if (!window.confirm(`Clear all ${label} quiz attempts?`)) return;
                  try {
                    await clearAllQuizAttempts(activeCategory);
                    setInspectedAttempt(null);
                    soundEngine.playClick();
                  } catch (err) {
                    onError(err instanceof Error ? err.message : 'Failed to clear attempts.');
                  }
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs text-rose-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear {activeCategory === 'second_year' ? '2nd Yr' : '1st Yr'} Attempts</span>
              </button>
            )}
          </div>
        ) : (
          <div className="text-xs font-mono-tech text-[#00f5d4] px-3 py-1.5 rounded-xl bg-[#00f5d4]/10 border border-[#00f5d4]/30">
            Code Bank: {activeCategory === 'second_year' ? 'src/data/secondYearQuestions.ts' : 'src/data/firstYearQuestions.ts'}
          </div>
        )}
      </div>

      {/* Round 1 Leaderboard Table */}
      {subTab === 'leaderboard' && (
        <div className="glass-panel rounded-3xl overflow-hidden border border-white/15">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-black/50 border-b border-white/10 text-[11px] font-mono-tech uppercase tracking-wider text-white/60">
                  <th className="py-3.5 px-4">Rank</th>
                  <th className="py-3.5 px-4">Team</th>
                  <th className="py-3.5 px-4">Auto Score</th>
                  <th className="py-3.5 px-4">Manual Adj</th>
                  <th className="py-3.5 px-4">Final Score</th>
                  <th className="py-3.5 px-4">Time Taken</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-sm">
                {rankedAttempts.map((att, idx) => {
                  const finalScore = att.score + (att.manualAdjustment || 0);
                  const b = getAttemptBreakdown(att, categoryQuestions);
                  return (
                    <tr key={att.id} className="hover:bg-white/5 transition">
                      <td className="py-3.5 px-4 font-mono-tech font-bold text-[#ffd166]">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-white">{att.teamName}</td>
                      <td className="py-3.5 px-4 font-mono-tech text-[#00f5d4]">
                        {att.score} pts ({b.correctCount}✓ / {b.wrongCount}✗)
                      </td>
                      <td className="py-3.5 px-4 font-mono-tech text-[#ff7b00]">
                        {att.manualAdjustment || 0}
                      </td>
                      <td className="py-3.5 px-4 font-mono-tech font-bold text-white">
                        {finalScore}
                      </td>
                      <td className="py-3.5 px-4 font-mono-tech text-xs text-white/75">
                        {formatTimeSec(att.timeTakenSec)}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono-tech">
                        {att.completed ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                            <CheckCircle2 className="w-3 h-3" />
                            {att.submittedAt
                              ? new Date(att.submittedAt).toLocaleTimeString()
                              : 'Submitted'}
                          </span>
                        ) : (
                          <span className="px-2 py-1 rounded-md bg-amber-500/15 text-amber-300 border border-amber-400/30">
                            In Progress ({Object.keys(att.answersSnapshot).length} ans)
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setInspectedAttempt(att);
                              setManualAdjInput(String(att.manualAdjustment ?? 0));
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00f5d4]/15 hover:bg-[#00f5d4]/25 border border-[#00f5d4]/45 text-xs text-[#00f5d4] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Answers & Adj</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await deleteQuizAttempt(att.id);
                                soundEngine.playClick();
                              } catch (err) {
                                onError(err instanceof Error ? err.message : 'Delete failed.');
                              }
                            }}
                            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/35 text-rose-300 cursor-pointer"
                            title="Delete attempt"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {rankedAttempts.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-white/50">
                      No Round 1 attempts recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Question Bank List (Code-Driven) */}
      {subTab === 'questions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {categoryQuestions.map((q, idx) => (
            <div
              key={q.id}
              className="glass-panel rounded-2xl p-4 border border-white/15 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#ff2a85]/20 border border-[#ff2a85]/45 text-[11px] font-mono-tech text-[#ff8ec0]">
                    Q{idx + 1} • Correct: {q.correctOption} • {q.points} pt
                  </span>
                </div>
                <p className="text-sm font-semibold text-white">{q.question}</p>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-xs font-mono-tech">
                {(['A', 'B', 'C', 'D'] as const).map((k) => {
                  const label =
                    k === 'A' ? q.optionA : k === 'B' ? q.optionB : k === 'C' ? q.optionC : q.optionD;
                  const isCorrect = q.correctOption === k;
                  return (
                    <div
                      key={k}
                      className={`px-2.5 py-1.5 rounded-lg border truncate ${
                        isCorrect
                          ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                          : 'bg-black/40 border-white/10 text-white/70'
                      }`}
                      title={label}
                    >
                      <strong>{k}:</strong> {label}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Attempt Answer Inspector & Manual Score Adjustment Modal */}
      {inspectedAttempt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto glass-panel-pink rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <span className="text-xs font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                  Round 1 Quiz Answer Inspector
                </span>
                <h2 className="font-display text-4xl text-white tracking-wider">
                  {inspectedAttempt.teamName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectedAttempt(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Manual Score Adjustment */}
            <div className="rounded-2xl bg-black/50 border border-[#ffd166]/40 p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl text-[#ffd166]">
                  Manual Score Adjustment
                </h3>
                <p className="text-xs text-white/65">
                  Auto Score: {inspectedAttempt.score} | Adjust bonus/penalty points (e.g. -5 to +20).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={manualAdjInput}
                  onChange={(e) => setManualAdjInput(e.target.value)}
                  className="w-24 px-3 py-2 rounded-xl bg-black/70 border border-white/25 font-mono-tech text-white text-center"
                />
                <button
                  type="button"
                  disabled={savingAdj}
                  onClick={async () => {
                    const num = Number(manualAdjInput) || 0;
                    setSavingAdj(true);
                    try {
                      await updateQuizManualAdjustment(inspectedAttempt.id, num);
                      setInspectedAttempt((prev) =>
                        prev ? { ...prev, manualAdjustment: num } : null
                      );
                      soundEngine.playClick();
                    } catch (err) {
                      onError(err instanceof Error ? err.message : 'Failed to adjust score.');
                    } finally {
                      setSavingAdj(false);
                    }
                  }}
                  className="vice-btn-cyan px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingAdj ? 'Saving...' : 'Save Adj'}</span>
                </button>
              </div>
            </div>

            {/* Question-by-question breakdown */}
            <div className="space-y-2.5">
              {categoryQuestions.map((q, idx) => {
                const entry = extractSnapshotEntry(inspectedAttempt.answersSnapshot[q.id], q);
                const isCorrect = entry?.status === 'correct';
                const isNotAnswered = entry?.status === 'not_answered';
                return (
                  <div
                    key={q.id}
                    className={`p-3.5 rounded-2xl border text-xs ${
                      !entry || isNotAnswered
                        ? 'bg-black/30 border-white/10 text-white/60'
                        : isCorrect
                          ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-100'
                          : 'bg-rose-500/10 border-rose-400/40 text-rose-100'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-sm text-white">
                        {idx + 1}. {q.question}
                      </span>
                      <span className="font-mono-tech font-bold shrink-0">
                        Picked:{' '}
                        {!entry
                          ? '—'
                          : isNotAnswered
                            ? 'Not Answered'
                            : entry.selectedOption ?? '—'}{' '}
                        | Correct: {q.correctOption}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
