import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Flame, Loader2, Music, Users, Volume2, VolumeX } from 'lucide-react';
import { ViceBackdrop } from '../components/ViceBackdrop';
import { useGame } from '../context/GameContext';
import { soundEngine } from '../utils/sound';

export const LoginPage: React.FC = () => {
  const [teamName, setTeamName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { joinTeam, soundEnabled, musicEnabled, toggleSound, toggleMusic } = useGame();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (teamName.trim().length < 2) {
      soundEngine.playError();
      setError('Crew Name must be at least 2 characters.');
      return;
    }

    try {
      setSubmitting(true);
      await joinTeam(teamName);
      navigate('/dashboard');
    } catch (err) {
      soundEngine.playError();
      setError(err instanceof Error ? err.message : 'Unable to authenticate crew. Retry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center px-4 py-12 overflow-hidden">
      <ViceBackdrop intense variant="login" />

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

      <div className="relative z-10 w-full max-w-md">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            navigate('/');
          }}
          className="mb-5 inline-flex items-center gap-2 text-sm text-white/70 hover:text-[#00f5d4] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Title Screen</span>
        </button>

        <div className="mb-4 text-center">
          <div className="font-gta text-3xl sm:text-4xl gta-text-outline tracking-tight leading-none">
            Grand Tech Ai
          </div>
          <div className="text-[11px] font-mono-tech uppercase tracking-[0.26em] text-[#00f5d4] mt-1">
            Vice City Heist
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="glass-panel-pink rounded-3xl p-7 sm:p-9"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#ff2a85] to-[#ff7b00] flex items-center justify-center shadow-[0_0_20px_rgba(255,42,133,0.45)]">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-[11px] font-mono-tech uppercase tracking-[0.22em] text-[#00f5d4]">
                Crew Registration
              </p>
              <h2 className="font-display text-3xl sm:text-4xl tracking-wider text-white leading-none">
                Assemble Your Crew
              </h2>
            </div>
          </div>

          <p className="text-sm text-white/70 mt-3 mb-6">
            Enter your official Team Name to establish an encrypted anonymous uplink and begin your
            60-minute Vice City Heist.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="teamName"
                className="block text-xs uppercase tracking-widest text-white/70 font-semibold mb-2"
              >
                Team Name
              </label>
              <input
                id="teamName"
                type="text"
                autoFocus
                maxLength={40}
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. Neon Syndicate"
                className="w-full px-4 py-3.5 rounded-xl bg-black/50 border border-white/20 text-white placeholder-white/35 focus:outline-none focus:border-[#00f5d4] focus:shadow-[0_0_20px_rgba(0,245,212,0.25)] transition text-base"
              />
            </div>

            {error && (
              <div className="px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-300 text-sm">
                {error}
              </div>
            )}

            <motion.button
              type="submit"
              disabled={submitting}
              whileTap={{ scale: 0.98 }}
              className="w-full game-bevel vice-btn-primary py-4 font-display text-2xl tracking-[0.14em] text-white flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>ESTABLISHING UPLINK...</span>
                </>
              ) : (
                <>
                  <Flame className="w-5 h-5" />
                  <span>JOIN HEIST</span>
                </>
              )}
            </motion.button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/10 flex items-center justify-between text-xs text-white/50">
            <span>Anonymous Auth + Live Autosave</span>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="text-[#ff2a85] hover:underline cursor-pointer"
            >
              Organizer Login
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
