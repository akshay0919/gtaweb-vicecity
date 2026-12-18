import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Crown, Radio, Trophy } from 'lucide-react';
import { subscribeAllTeams } from '../services/teamService';
import { TOTAL_MISSIONS, type TeamDocument } from '../types/game';

interface LiveLeaderboardProps {
  currentTeamId: string;
}

export const LiveLeaderboard: React.FC<LiveLeaderboardProps> = ({ currentTeamId }) => {
  const [teams, setTeams] = useState<TeamDocument[]>([]);

  useEffect(() => {
    const unsub = subscribeAllTeams(
      (list) => {
        setTeams(list);
      },
      { realtime: false }
    );
    return () => unsub();
  }, []);

  const ranked = useMemo(() => {
    return [...teams].sort((a, b) => {
      const totalA = a.progress + (a.manualScore || 0);
      const totalB = b.progress + (b.manualScore || 0);
      if (totalB !== totalA) return totalB - totalA;
      if (b.missionsCompleted !== a.missionsCompleted) {
        return b.missionsCompleted - a.missionsCompleted;
      }
      const timeA = a.submittedAt ?? Number.MAX_SAFE_INTEGER;
      const timeB = b.submittedAt ?? Number.MAX_SAFE_INTEGER;
      if (timeA !== timeB) return timeA - timeB;
      return a.createdAt - b.createdAt;
    });
  }, [teams]);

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
                Live Standings
              </span>
            </div>
            <h2 className="font-display text-2xl leading-none tracking-wider text-white">
              Crew Leaderboard
            </h2>
          </div>
        </div>

        <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-mono-tech text-white/75">
          {ranked.length} {ranked.length === 1 ? 'Crew' : 'Crews'}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto pr-1 mt-3 space-y-2.5">
        {ranked.map((t, index) => {
          const isMe = t.id === currentTeamId;
          const rank = index + 1;
          const rankBadgeColor =
            rank === 1
              ? 'bg-[#ffd166]/20 text-[#ffd166] border-[#ffd166]/50'
              : rank === 2
                ? 'bg-slate-300/20 text-slate-200 border-slate-300/40'
                : rank === 3
                  ? 'bg-amber-600/25 text-amber-300 border-amber-500/40'
                  : 'bg-white/5 text-white/60 border-white/10';

          return (
            <motion.div
              key={t.id}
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
                        {t.name}
                      </span>
                      {isMe && (
                        <span className="px-1.5 py-0.5 rounded bg-[#00f5d4]/20 border border-[#00f5d4]/50 text-[9px] font-mono-tech font-bold text-[#00f5d4] shrink-0">
                          YOU
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono-tech text-white/55 flex items-center gap-2">
                      <span>
                        {t.missionsCompleted}/{TOTAL_MISSIONS} Missions
                      </span>
                      {t.submitted && (
                        <span className="inline-flex items-center gap-0.5 text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" /> Submitted
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono-tech text-sm font-bold text-[#00f5d4]">
                    {t.progress}%
                  </div>
                  {t.manualScore > 0 && (
                    <div className="text-[10px] font-mono-tech text-[#ffd166]">
                      +{t.manualScore} pts
                    </div>
                  )}
                </div>
              </div>

              {/* Mini Progress Bar */}
              <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#ff2a85] via-[#ff7b00] to-[#00f5d4] transition-all duration-500"
                  style={{ width: `${t.progress}%` }}
                />
              </div>
            </motion.div>
          );
        })}

        {ranked.length === 0 && (
          <div className="py-12 text-center text-xs text-white/50">
            Waiting for crews to join the heist...
          </div>
        )}
      </div>
    </aside>
  );
};
