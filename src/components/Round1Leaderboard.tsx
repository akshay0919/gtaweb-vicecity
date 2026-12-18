import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Crown, Radio, Trophy, XCircle } from 'lucide-react';
import { extractSnapshotResult, subscribeAllQuizAttempts } from '../services/quizService';
import type { QuizAttempt, QuizCategory, QuizQuestion } from '../types/game';

interface Round1LeaderboardProps {
  currentTeamId: string;
  category: QuizCategory;
  questions: QuizQuestion[];
}

interface RankedQuizEntry {
  attempt: QuizAttempt;
  correctCount: number;
  wrongCount: number;
  answeredCount: number;
}

export const Round1Leaderboard: React.FC<Round1LeaderboardProps> = ({
  currentTeamId,
  category,
  questions,
}) => {
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);

  useEffect(() => {
    const unsub = subscribeAllQuizAttempts(
      (list) => {
        setAttempts(list);
      },
      category,
      { realtime: false }
    );
    return () => unsub();
  }, [category]);

  const questionAnswerMap = useMemo(() => {
    const map = new Map<string, string>();
    questions.forEach((q) => {
      map.set(q.id, q.correctOption);
    });
    return map;
  }, [questions]);

  const ranked = useMemo<RankedQuizEntry[]>(() => {
    const enriched = attempts.map((attempt) => {
      let correctCount = 0;
      let wrongCount = 0;
      let answeredCount = 0;
      const entries = Object.entries(attempt.answersSnapshot || {});
      for (const [qId, selected] of entries) {
        const expected = questionAnswerMap.get(qId) as QuizAttempt['answersSnapshot'][string] | undefined;
        const parsed = extractSnapshotResult(
          selected,
          typeof expected === 'string' && (expected === 'A' || expected === 'B' || expected === 'C' || expected === 'D')
            ? expected
            : undefined
        );
        if (!parsed.visited || parsed.status === 'not_answered' || !parsed.selectedOption) {
          continue;
        }
        answeredCount += 1;
        if (!expected) continue;
        if (parsed.selectedOption === expected) {
          correctCount += 1;
        } else {
          wrongCount += 1;
        }
      }
      return {
        attempt,
        correctCount,
        wrongCount,
        answeredCount,
      };
    });

    return enriched.sort((a, b) => {
      const scoreA = a.attempt.score + (a.attempt.manualAdjustment || 0);
      const scoreB = b.attempt.score + (b.attempt.manualAdjustment || 0);
      if (scoreB !== scoreA) return scoreB - scoreA;
      if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
      const timeA = a.attempt.timeTakenSec || Number.MAX_SAFE_INTEGER;
      const timeB = b.attempt.timeTakenSec || Number.MAX_SAFE_INTEGER;
      if (timeA !== timeB) return timeA - timeB;
      return a.attempt.startedAt - b.attempt.startedAt;
    });
  }, [attempts, questionAnswerMap]);

  return (
    <aside className="w-full lg:w-80 xl:w-96 shrink-0 glass-panel rounded-3xl border border-white/15 p-4 sm:p-5 flex flex-col lg:h-[640px] xl:h-[680px]">
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#ff2a85] to-[#ff7b00] flex items-center justify-center shadow-[0_0_18px_rgba(255,42,133,0.45)]">
            <Trophy className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <Radio className="w-3 h-3 text-[#00f5d4] animate-pulse" />
              <span className="text-[10px] font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                {category === 'second_year' ? 'Second Year • Live' : 'First Year • Live'}
              </span>
            </div>
            <h2 className="font-display text-2xl leading-none tracking-wider text-white">
              Quiz Leaderboard
            </h2>
          </div>
        </div>

        <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-mono-tech text-white/75">
          {ranked.length} {ranked.length === 1 ? 'Crew' : 'Crews'}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto pr-1 mt-3 space-y-2.5">
        {ranked.map(({ attempt, correctCount, wrongCount, answeredCount }, index) => {
          const isMe = attempt.teamId === currentTeamId;
          const rank = index + 1;
          const rankBadgeColor =
            rank === 1
              ? 'bg-[#ffd166]/20 text-[#ffd166] border-[#ffd166]/50'
              : rank === 2
                ? 'bg-slate-300/20 text-slate-200 border-slate-300/40'
                : rank === 3
                  ? 'bg-amber-600/25 text-amber-300 border-amber-500/40'
                  : 'bg-white/5 text-white/60 border-white/10';
          const isDone = attempt.completed;

          return (
            <motion.div
              key={attempt.id}
              layout
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              className={`rounded-2xl p-3 border transition ${
                isMe
                  ? 'bg-gradient-to-r from-[#ff2a85]/20 via-[#9d4edd]/15 to-[#00f5d4]/15 border-[#00f5d4]/70 shadow-[0_0_22px_rgba(0,245,212,0.2)]'
                  : 'bg-black/35 border-white/10 hover:bg-white/5'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center font-mono-tech text-xs font-bold shrink-0 ${rankBadgeColor}`}
                  >
                    {rank === 1 ? <Crown className="w-3.5 h-3.5" /> : `#${rank}`}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm text-white truncate">
                        {attempt.teamName}
                      </span>
                      {isMe && (
                        <span className="px-1.5 py-0.5 rounded bg-[#00f5d4]/20 border border-[#00f5d4]/50 text-[9px] font-mono-tech font-bold text-[#00f5d4] shrink-0">
                          YOU
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono-tech text-white/60 mt-0.5">
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" />
                        {correctCount}
                      </span>
                      <span className="inline-flex items-center gap-1 text-rose-400">
                        <XCircle className="w-3 h-3" />
                        {wrongCount}
                      </span>
                      <span className="text-white/40">•</span>
                      <span>
                        {answeredCount}/{questions.length || 30}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono-tech text-sm font-bold text-white">
                    {attempt.score + (attempt.manualAdjustment || 0)} pts
                  </div>
                  <div className="mt-0.5">
                    {isDone ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono-tech uppercase tracking-wider text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" />
                        Submitted
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono-tech uppercase tracking-wider text-amber-300">
                        In Progress
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}

        {ranked.length === 0 && (
          <div className="text-center py-10 text-xs font-mono-tech text-white/45">
            Waiting for crews to enter Round 1...
          </div>
        )}
      </div>
    </aside>
  );
};
