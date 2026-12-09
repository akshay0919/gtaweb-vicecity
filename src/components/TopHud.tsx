import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, ShieldCheck, Volume2, VolumeX, Send, Database, Trophy, Star } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { useServerRoundCountdown } from '../hooks/useCountdown';
import { VaultProgressBar } from './VaultProgressBar';
import { TOTAL_MISSIONS } from '../types/game';
import { isSupabaseConfigured } from '../services/supabase';
import { soundEngine } from '../utils/sound';

interface TopHudProps {
  onOpenSubmit: () => void;
}

function getWantedStars(missionsCompleted: number): number {
  if (missionsCompleted >= 8) return 5;
  if (missionsCompleted >= 6) return 4;
  if (missionsCompleted >= 4) return 3;
  if (missionsCompleted >= 2) return 2;
  if (missionsCompleted >= 1) return 1;
  return 0;
}

export const TopHud: React.FC<TopHudProps> = ({ onOpenSubmit }) => {
  const navigate = useNavigate();
  const { team, eventConfig, globalEventState, roundTimers, soundEnabled, toggleSound } = useGame();
  const r2Timer = roundTimers.round2;
  const countdown = useServerRoundCountdown(r2Timer);
  const isEnded =
    r2Timer.status === 'ended' ||
    eventConfig.status === 'ended' ||
    globalEventState.round2Status === 'ended' ||
    (r2Timer.status === 'running' && countdown.isExpired);
  const isPaused = !isEnded && (r2Timer.status === 'paused' || eventConfig.status === 'paused');
  const isWaiting = !isEnded && !isPaused && r2Timer.status === 'idle' && eventConfig.status !== 'running';

  if (!team) return null;

  const stars = getWantedStars(team.missionsCompleted);

  return (
    <header className="relative z-20 w-full px-3 sm:px-6 pt-3 sm:pt-4">
      <div className="max-w-[1480px] mx-auto glass-panel rounded-2xl px-4 py-3 sm:px-6 sm:py-3.5 flex flex-wrap items-center justify-between gap-4 border border-white/15">
        {/* Left: Brand, Team Name & GTA Wanted Stars */}
        <div className="flex items-center gap-3 min-w-[200px]">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              navigate('/login');
            }}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-white/80 hover:text-[#00f5d4] cursor-pointer"
            title="Switch Round"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#ff2a85] to-[#ff7b00] flex items-center justify-center shadow-[0_0_20px_rgba(255,42,133,0.45)] shrink-0">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#ff2a85] font-bold">
                Grand Tech Ai
              </span>
              {!isSupabaseConfigured && (
                <span
                  title="Running in local browser storage mode. Configure .env for live Supabase."
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-[10px] text-amber-300 font-mono-tech"
                >
                  <Database className="w-2.5 h-2.5" />
                  LOCAL
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-2xl sm:text-3xl leading-none tracking-wider text-white">
                {team.name}
              </h1>
              {/* GTA Wanted Heat Stars */}
              <div
                className="flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-black/50 border border-white/10"
                title={`Crew Heat Level: ${stars}/5 Stars`}
              >
                {Array.from({ length: 5 }, (_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 transition-all ${
                      i < stars
                        ? 'text-[#ffd166] fill-[#ffd166] drop-shadow-[0_0_6px_rgba(255,209,102,0.85)]'
                        : 'text-white/20'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Center: Countdown, Vault Progress, Missions Count */}
        <div className="flex flex-1 flex-wrap items-center justify-center gap-4 sm:gap-7">
          {/* Synchronized Round 2 Countdown Timer */}
          <div
            className={`flex items-center gap-2.5 px-4 py-2 rounded-xl border ${
              isEnded
                ? 'bg-rose-500/20 border-rose-400/55 text-rose-200'
                : isWaiting || isPaused
                  ? 'bg-amber-500/15 border-amber-400/45 text-amber-200'
                  : countdown.isUrgent || countdown.isExpired
                    ? 'bg-rose-500/15 border-rose-400/50 text-rose-300 animate-pulse'
                    : 'bg-black/40 border-[#00f5d4]/35 text-white shadow-[0_0_18px_rgba(0,245,212,0.12)]'
            }`}
          >
            <Clock
              className={`w-5 h-5 ${
                isEnded ? 'text-rose-400' : isWaiting || isPaused ? 'text-amber-300' : 'text-[#00f5d4]'
              }`}
            />
            <div>
              <div className="text-[10px] uppercase tracking-widest text-white/60 leading-none flex items-center gap-1.5">
                <span>Heist Timer</span>
                {isWaiting && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono-tech text-[9px]">
                    STANDBY
                  </span>
                )}
                {isPaused && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono-tech text-[9px]">
                    PAUSED
                  </span>
                )}
                {isEnded && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-300 font-mono-tech text-[9px]">
                    ENDED
                  </span>
                )}
              </div>
              <div className="font-mono-tech text-lg sm:text-xl font-bold leading-tight">
                {isEnded || countdown.isExpired ? '00:00' : countdown.formatted}
              </div>
            </div>
          </div>

          {/* Vault Progress Bar */}
          <div className="w-44 sm:w-56">
            <VaultProgressBar
              progress={team.progress}
              missionsCompleted={team.missionsCompleted}
              compact
            />
          </div>

          {/* Missions Completed Counter */}
          <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-black/40 border border-[#ff2a85]/35 shadow-[0_0_18px_rgba(255,42,133,0.12)]">
            <Trophy className="w-5 h-5 text-[#ffd166]" />
            <div>
              <div className="text-[10px] uppercase tracking-widest text-white/60 leading-none">
                Missions
              </div>
              <div className="font-mono-tech text-lg font-bold leading-tight text-white">
                {team.missionsCompleted}{' '}
                <span className="text-white/45 text-sm">/ {TOTAL_MISSIONS}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Sound Toggle & Submit Heist CTA */}
        <div className="flex items-center gap-2.5 ml-auto">
          <button
            type="button"
            onClick={toggleSound}
            aria-label="Toggle sound effects"
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-white/80 hover:text-[#00f5d4] transition cursor-pointer"
            title={soundEnabled ? 'Mute Sound Effects' : 'Unmute Sound Effects'}
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>

          <button
            type="button"
            disabled={isWaiting || isEnded}
            onClick={() => {
              soundEngine.playClick();
              onOpenSubmit();
            }}
            title={
              isEnded
                ? 'Round 2 has ended. Submissions are locked.'
                : isWaiting
                  ? 'Waiting for Admin to start the heist'
                  : 'Submit Final Heist'
            }
            className="game-bevel-sm vice-btn-primary px-5 sm:px-6 py-2.5 font-display text-xl tracking-wider text-white flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
            <span>Submit Heist</span>
          </button>
        </div>
      </div>
    </header>
  );
};
