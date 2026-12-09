import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BrainCircuit, CheckCircle2, Lock, MapPin, Play, Radio, ShieldCheck } from 'lucide-react';
import { useGame } from '../context/GameContext';
import type { RoundControlStatus } from '../types/game';
import { soundEngine } from '../utils/sound';

interface RoundSelectModalProps {
  open: boolean;
  onClose?: () => void;
}

function getStatusBadge(status: RoundControlStatus): { label: string; cls: string } {
  switch (status) {
    case 'active':
      return {
        label: 'LIVE NOW',
        cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50',
      };
    case 'unlocked':
      return {
        label: 'UNLOCKED',
        cls: 'bg-[#00f5d4]/20 text-[#00f5d4] border-[#00f5d4]/50',
      };
    case 'ended':
      return {
        label: 'ENDED',
        cls: 'bg-rose-500/20 text-rose-300 border-rose-400/50',
      };
    case 'locked':
    default:
      return {
        label: 'LOCKED',
        cls: 'bg-white/10 text-white/60 border-white/20',
      };
  }
}

export const RoundSelectModal: React.FC<RoundSelectModalProps> = ({ open }) => {
  const { team, globalEventState, roundSettings } = useGame();
  const navigate = useNavigate();

  if (!team) return null;

  const r1Locked = globalEventState.round1Status === 'locked';
  const r2Locked = globalEventState.round2Status === 'locked';
  const r1Badge = getStatusBadge(globalEventState.round1Status);
  const r2Badge = getStatusBadge(globalEventState.round2Status);

  const handleEnterRound1 = () => {
    if (r1Locked) {
      soundEngine.playError();
      return;
    }
    soundEngine.playClick();
    navigate('/round1');
  };

  const handleEnterRound2 = () => {
    if (r2Locked) {
      soundEngine.playError();
      return;
    }
    soundEngine.playClick();
    navigate(team.submitted ? '/result' : '/dashboard');
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82 backdrop-blur-md overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.3 }}
            className="w-full max-w-3xl glass-panel-pink rounded-3xl p-6 sm:p-8 space-y-6 my-auto"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#ff2a85] to-[#ff7b00] flex items-center justify-center shadow-[0_0_24px_rgba(255,42,133,0.5)]">
                  <ShieldCheck className="w-6 h-6 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2 text-[11px] font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                    <Radio className="w-3.5 h-3.5 animate-pulse" />
                    <span>Crew Verified • {team.name}</span>
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl text-white tracking-wider leading-none mt-0.5">
                    Select Event Round
                  </h2>
                </div>
              </div>

              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-mono-tech text-white/75 uppercase">
                Live Organizer Sync
              </span>
            </div>

            <p className="text-sm text-white/75">
              Choose an unlocked round below. Locked rounds unlock automatically in real time as soon
              as the event organizer opens them.
            </p>

            {/* Two Round Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Round 1 – Quiz */}
              <div
                className={`rounded-2xl p-5 border flex flex-col justify-between gap-4 transition ${
                  r1Locked
                    ? 'bg-black/45 border-white/15 opacity-80'
                    : 'bg-gradient-to-br from-[#00f5d4]/15 via-[#140a2b]/85 to-black/75 border-[#00f5d4]/55 shadow-[0_0_28px_rgba(0,245,212,0.18)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="w-11 h-11 rounded-xl bg-[#00f5d4]/20 border border-[#00f5d4]/45 flex items-center justify-center text-[#00f5d4]">
                      {r1Locked ? <Lock className="w-5 h-5" /> : <BrainCircuit className="w-6 h-6" />}
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono-tech font-bold border ${r1Badge.cls}`}
                    >
                      {r1Badge.label}
                    </span>
                  </div>

                  <h3 className="font-display text-3xl text-white tracking-wider">
                    {roundSettings.round1.title}
                  </h3>
                  <p className="text-xs text-white/75 mt-1.5 leading-relaxed">
                    {roundSettings.round1.description}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-mono-tech text-white/70">
                    <span className="px-2.5 py-1 rounded-lg bg-black/45 border border-white/10">
                      {roundSettings.round1.totalQuestions} MCQs
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-black/45 border border-white/10">
                      {roundSettings.round1.durationMinutes} Mins
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {r1Locked && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-400/35 text-xs text-amber-200">
                      <Lock className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                      <span>This round is currently locked by the organizer.</span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={r1Locked}
                    onClick={handleEnterRound1}
                    className={`w-full game-bevel-sm py-3.5 px-4 font-display text-2xl tracking-wider flex items-center justify-center gap-2 transition ${
                      r1Locked
                        ? 'bg-white/10 border border-white/15 text-white/40 cursor-not-allowed'
                        : 'vice-btn-cyan cursor-pointer'
                    }`}
                  >
                    {r1Locked ? (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>ROUND 1 LOCKED</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" />
                        <span>ENTER ROUND 1</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Round 2 – Vice City Heist */}
              <div
                className={`rounded-2xl p-5 border flex flex-col justify-between gap-4 transition ${
                  r2Locked
                    ? 'bg-black/45 border-white/15 opacity-80'
                    : 'bg-gradient-to-br from-[#ff2a85]/20 via-[#1f0830]/85 to-black/75 border-[#ff2a85]/55 shadow-[0_0_28px_rgba(255,42,133,0.2)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="w-11 h-11 rounded-xl bg-[#ff2a85]/20 border border-[#ff2a85]/45 flex items-center justify-center text-[#ff2a85]">
                      {r2Locked ? <Lock className="w-5 h-5" /> : <MapPin className="w-6 h-6" />}
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono-tech font-bold border ${r2Badge.cls}`}
                    >
                      {r2Badge.label}
                    </span>
                  </div>

                  <h3 className="font-display text-3xl text-white tracking-wider">
                    {roundSettings.round2.title}
                  </h3>
                  <p className="text-xs text-white/75 mt-1.5 leading-relaxed">
                    {roundSettings.round2.description}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-mono-tech text-white/70">
                    <span className="px-2.5 py-1 rounded-lg bg-black/45 border border-white/10">
                      8 Missions
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-black/45 border border-white/10">
                      {roundSettings.round2.durationMinutes} Mins
                    </span>
                    {team.submitted && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                        <CheckCircle2 className="w-3 h-3" /> Submitted
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {r2Locked && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-400/35 text-xs text-amber-200">
                      <Lock className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                      <span>This round is currently locked by the organizer.</span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={r2Locked}
                    onClick={handleEnterRound2}
                    className={`w-full game-bevel-sm py-3.5 px-4 font-display text-2xl tracking-wider flex items-center justify-center gap-2 transition ${
                      r2Locked
                        ? 'bg-white/10 border border-white/15 text-white/40 cursor-not-allowed'
                        : 'vice-btn-primary text-white cursor-pointer'
                    }`}
                  >
                    {r2Locked ? (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>ROUND 2 LOCKED</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-white" />
                        <span>{team.submitted ? 'VIEW ROUND 2 RESULT' : 'ENTER ROUND 2'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
