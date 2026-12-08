import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Award, CheckCircle2, Home, Music, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { ViceBackdrop } from '../components/ViceBackdrop';
import { VaultProgressBar } from '../components/VaultProgressBar';
import { useGame } from '../context/GameContext';
import { TOTAL_MISSIONS } from '../types/game';
import { getCompletionEvaluation } from '../data/missions';
import { soundEngine } from '../utils/sound';

export const ResultPage: React.FC = () => {
  const { team, loading, resetSession, soundEnabled, musicEnabled, toggleSound, toggleMusic } = useGame();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !team) {
      navigate('/', { replace: true });
    }
  }, [loading, team, navigate]);

  if (!team) return null;

  const evalInfo = getCompletionEvaluation(team.progress);

  const handleNewCrew = async () => {
    soundEngine.playClick();
    await resetSession();
    navigate('/');
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center px-4 py-10 overflow-hidden">
      <ViceBackdrop intense variant="result" />

      <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleMusic}
          aria-label="Toggle GTA VI theme music"
          className={`p-2.5 rounded-xl glass-panel border transition cursor-pointer ${
            soundEnabled && musicEnabled
              ? 'border-[#ff2a85]/50 text-[#ff85bc]'
              : 'border-white/15 text-white/55 hover:text-white'
          }`}
          title={musicEnabled ? 'Pause GTA VI Theme Music' : 'Play GTA VI Theme Music'}
        >
          <Music className={`w-4 h-4 ${soundEnabled && musicEnabled ? 'animate-pulse' : ''}`} />
        </button>
        <button
          type="button"
          onClick={toggleSound}
          aria-label="Toggle audio"
          className="p-2.5 rounded-xl glass-panel text-white/80 hover:text-[#00f5d4] transition cursor-pointer"
          title={soundEnabled ? 'Mute Audio' : 'Enable Audio'}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.93, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.55 }}
        className="relative z-10 w-full max-w-2xl glass-panel-pink rounded-3xl p-7 sm:p-10 text-center"
      >
        <div className="font-gta text-2xl sm:text-3xl gta-text-outline tracking-tight mb-3">
          Grand Tech Ai
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#00f5d4]/15 border border-[#00f5d4]/40 text-[#00f5d4] text-xs font-mono-tech uppercase tracking-[0.25em] mb-4">
          <Trophy className="w-4 h-4 text-[#ffd166]" />
          <span>Official Extraction</span>
        </div>

        <h1 className="font-display text-6xl sm:text-7xl tracking-wider vice-gradient-text leading-none">
          HEIST COMPLETE
        </h1>

        <div className="mt-6 rounded-2xl bg-black/50 border border-white/15 p-6 space-y-5">
          <div>
            <div className="text-xs uppercase tracking-[0.25em] text-white/55">
              Vault Cracked
            </div>
            <div className="font-display text-7xl sm:text-8xl leading-none text-white neon-text-cyan mt-1">
              {team.progress}%
            </div>
          </div>

          <VaultProgressBar
            progress={team.progress}
            missionsCompleted={team.missionsCompleted}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/50">Crew Name</div>
              <div className="font-display text-2xl tracking-wider text-white mt-0.5 truncate">
                {team.name}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/50">
                Missions Completed
              </div>
              <div className="font-mono-tech text-2xl font-bold text-[#00f5d4] mt-0.5">
                {team.missionsCompleted} / {TOTAL_MISSIONS}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/50">
                Completion Rating
              </div>
              <div className="font-display text-2xl tracking-wider text-[#ffd166] mt-0.5">
                {evalInfo.rating}
              </div>
            </div>
          </div>
        </div>

        {/* Crew Rank Message */}
        <div className="mt-6 p-5 rounded-2xl bg-gradient-to-r from-[#ff2a85]/15 via-[#9d4edd]/15 to-[#00f5d4]/15 border border-white/15">
          <div className="flex items-center justify-center gap-2 mb-1">
            <Award className={`w-6 h-6 ${evalInfo.accent}`} />
            <h2 className={`font-display text-4xl tracking-wider ${evalInfo.accent}`}>
              {evalInfo.crewTitle}
            </h2>
          </div>
          <p className="text-sm text-white/80 max-w-md mx-auto">{evalInfo.message}</p>
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 text-xs font-mono-tech text-emerald-300">
          <CheckCircle2 className="w-4 h-4" />
          <span>
            Final score & answers synced at{' '}
            {team.submittedAt ? new Date(team.submittedAt).toLocaleTimeString() : 'just now'}
          </span>
        </div>

        <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              navigate('/');
            }}
            className="game-bevel-sm px-7 py-3 bg-white/10 hover:bg-white/15 border border-white/20 font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Title Screen</span>
          </button>
          <button
            type="button"
            onClick={handleNewCrew}
            className="game-bevel-sm vice-btn-primary px-7 py-3 font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Start New Crew Session</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
