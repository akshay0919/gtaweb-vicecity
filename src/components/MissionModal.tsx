import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Clock, Lock, Sparkles, X, XCircle } from 'lucide-react';
import {
  isMissionLocked,
  PROGRESS_PER_MISSION,
  type BuildingMeta,
  type MissionId,
  type TeamDocument,
} from '../types/game';
import { Mission1PoliceHQ } from './missions/Mission1PoliceHQ';
import { Mission2PuzzlePark } from './missions/Mission2PuzzlePark';
import { Mission3DetectiveOffice } from './missions/Mission3DetectiveOffice';
import { Mission4HackerCafe } from './missions/Mission4HackerCafe';
import { Mission5AIStudio } from './missions/Mission5AIStudio';
import { Mission6EscapeGarage } from './missions/Mission6EscapeGarage';
import { Mission7RadioTower } from './missions/Mission7RadioTower';
import { Mission8LogicLab } from './missions/Mission8LogicLab';
import { soundEngine } from '../utils/sound';

interface MissionModalProps {
  building: BuildingMeta | null;
  team: TeamDocument;
  onClose: () => void;
  onMissionComplete: (
    missionId: MissionId,
    answer: unknown,
    score?: number,
    isCorrect?: boolean
  ) => Promise<void>;
}

export const MissionModal: React.FC<MissionModalProps> = ({
  building,
  team,
  onClose,
  onMissionComplete,
}) => {
  const [submittedOutcome, setSubmittedOutcome] = useState<'correct' | 'wrong' | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    setSubmittedOutcome(null);
    setElapsedSec(0);
    if (!building) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [building]);

  if (!building || building.id === 'vault') return null;

  const missionId = building.id as MissionId;
  const missionState = team.missions[missionId];
  const locked = isMissionLocked(missionState, missionId);
  const alreadyCompleted = Boolean(missionState?.completed);

  const handleComplete = async (answer: unknown, score = 100, correct = true) => {
    await onMissionComplete(missionId, answer, score, correct);
    setSubmittedOutcome(correct ? 'correct' : 'wrong');
  };

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto"
      >
        <motion.div
          initial={{ scale: 0.94, opacity: 0, y: 18 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 12 }}
          className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto glass-panel-pink rounded-3xl p-5 sm:p-8 my-auto"
        >
          {/* Top Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-white/10">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-[#ff2a85]/20 border border-[#ff2a85]/45 text-[#ff85bc] text-xs font-mono-tech uppercase">
                  Mission {String(building.number).padStart(2, '0')} • {building.district}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[#00f5d4] text-xs font-mono-tech uppercase">
                  {building.category}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#ffd166]/15 border border-[#ffd166]/40 text-[#ffd166] text-xs font-mono-tech uppercase">
                  {building.difficulty}
                  {building.suggestedTime ? ` • ${building.suggestedTime}` : ''}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-mono-tech uppercase">
                  +{PROGRESS_PER_MISSION}%
                </span>

                {locked && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-xs font-semibold ${
                      alreadyCompleted
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                        : 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                    }`}
                  >
                    {alreadyCompleted ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" />
                    )}
                    {alreadyCompleted ? 'Correct • Locked' : 'Wrong • Locked'}
                  </span>
                )}

                {!locked && alreadyCompleted && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Completed
                  </span>
                )}
              </div>
              <h2 className="font-display text-4xl sm:text-5xl tracking-wider text-white leading-none">
                {building.missionTitle}
              </h2>
              <p className="mt-2 text-sm text-white/75 max-w-3xl">{building.instructions}</p>
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/45 border border-white/15 font-mono-tech text-xs text-white/75">
                <Clock className="w-3.5 h-3.5 text-[#00f5d4]" />
                <span>{mins}:{secs}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playModalClose();
                  onClose();
                }}
                aria-label="Close mission"
                className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Outcome Screen OR Mission Content */}
          {submittedOutcome ? (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="py-12 px-4 text-center flex flex-col items-center justify-center"
            >
              {submittedOutcome === 'correct' ? (
                <>
                  <div className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center shadow-[0_0_45px_rgba(16,185,129,0.5)] mb-5">
                    <Sparkles className="w-10 h-10 text-emerald-300" />
                  </div>
                  <p className="text-xs font-mono-tech uppercase tracking-[0.28em] text-[#00f5d4] mb-2">
                    {building.missionTitle} Cleared
                  </p>
                  <h3 className="font-display text-5xl sm:text-6xl tracking-wider vice-gradient-text">
                    MISSION COMPLETE
                  </h3>
                  <p className="mt-3 text-base text-white/80">
                    Reward Unlocked:{' '}
                    <span className="font-mono-tech font-bold text-[#ffd166]">
                      +{PROGRESS_PER_MISSION}% Vault Progress
                    </span>
                  </p>
                </>
              ) : (
                <>
                  <div className="w-20 h-20 rounded-full bg-rose-500/20 border-2 border-rose-400 flex items-center justify-center shadow-[0_0_45px_rgba(244,63,94,0.45)] mb-5">
                    <XCircle className="w-10 h-10 text-rose-300" />
                  </div>
                  <p className="text-xs font-mono-tech uppercase tracking-[0.28em] text-rose-300 mb-2">
                    {building.missionTitle} — Answer Locked
                  </p>
                  <h3 className="font-display text-5xl sm:text-6xl tracking-wider text-rose-300">
                    WRONG ANSWER
                  </h3>
                  <p className="mt-3 text-sm text-white/80 max-w-md">
                    Your selected option has been saved and locked (+0% Vault Progress). Mission 2
                    allows only one submission.
                  </p>
                </>
              )}

              <p className="mt-2 text-sm text-white/60">
                Total Vault Cracked: <strong className="text-white">{team.progress}%</strong> (
                {team.missionsCompleted} / 8 Missions)
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                {locked && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSubmittedOutcome(null);
                    }}
                    className="px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-sm font-semibold text-white flex items-center gap-2 cursor-pointer"
                  >
                    <Lock className="w-4 h-4 text-[#00f5d4]" />
                    <span>VIEW LOCKED ANSWER</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playModalClose();
                    onClose();
                  }}
                  className="vice-btn-primary px-10 py-3.5 rounded-2xl font-display text-2xl tracking-wider text-white cursor-pointer"
                >
                  RETURN TO MAP
                </button>
              </div>
            </motion.div>
          ) : (
            <div className="pt-6 space-y-5">
              {locked && (
                <div
                  className={`rounded-2xl px-4 py-3.5 border flex flex-wrap items-center justify-between gap-3 ${
                    alreadyCompleted
                      ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-100'
                      : 'bg-rose-500/15 border-rose-400/50 text-rose-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 text-sm font-semibold">
                    {alreadyCompleted ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-300 shrink-0" />
                    )}
                    <span>
                      {alreadyCompleted
                        ? `Correct Answer! +${PROGRESS_PER_MISSION}% awarded — locked.`
                        : 'Wrong Answer (+0%). Your Mission 2 selection is locked.'}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/45 border border-white/15 text-[11px] font-mono-tech uppercase">
                    <Lock className="w-3 h-3" />
                    Locked
                  </span>
                </div>
              )}

              {missionId === 'mission1' && (
                <Mission1PoliceHQ
                  initialAnswer={missionState?.answer}
                  alreadyCompleted={alreadyCompleted}
                  onComplete={handleComplete}
                />
              )}
              {missionId === 'mission2' && (
                <Mission2PuzzlePark
                  initialAnswer={missionState?.answer}
                  isLocked={locked}
                  onComplete={handleComplete}
                />
              )}
              {missionId === 'mission3' && (
                <Mission3DetectiveOffice
                  initialAnswer={missionState?.answer}
                  alreadyCompleted={alreadyCompleted}
                  onComplete={handleComplete}
                />
              )}
              {missionId === 'mission4' && (
                <Mission4HackerCafe
                  teamId={`${team.id}_${team.createdAt}`}
                  initialAnswer={missionState?.answer}
                  alreadyCompleted={alreadyCompleted}
                  onComplete={handleComplete}
                />
              )}
              {missionId === 'mission5' && (
                <Mission5AIStudio
                  initialAnswer={missionState?.answer}
                  alreadyCompleted={alreadyCompleted}
                  onComplete={handleComplete}
                />
              )}
              {missionId === 'mission6' && (
                <Mission6EscapeGarage
                  teamId={`${team.id}_${team.createdAt}`}
                  initialAnswer={missionState?.answer}
                  alreadyCompleted={alreadyCompleted}
                  onComplete={handleComplete}
                />
              )}
              {missionId === 'mission7' && (
                <Mission7RadioTower
                  teamId={`${team.id}_${team.createdAt}`}
                  initialAnswer={missionState?.answer}
                  alreadyCompleted={alreadyCompleted}
                  onComplete={handleComplete}
                />
              )}
              {missionId === 'mission8' && (
                <Mission8LogicLab
                  initialAnswer={missionState?.answer}
                  alreadyCompleted={alreadyCompleted}
                  onComplete={handleComplete}
                />
              )}
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
