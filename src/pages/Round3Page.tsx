import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Crosshair,
  FileCode2,
  Loader2,
  Lock,
  Maximize2,
  ShieldAlert,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ViceBackdrop } from '../components/ViceBackdrop';
import { useGame } from '../context/GameContext';
import { getRound3ProblemByNumber, ROUND3_CARD_COUNT } from '../data/round3Problems';
import {
  claimRound3Card,
  fetchRound3Assignments,
  subscribeRound3Assignments,
} from '../services/round3Service';
import type { Round3Assignment } from '../types/game';
import { soundEngine } from '../utils/sound';

function padCardNum(n: number): string {
  return String(n).padStart(2, '0');
}

export const Round3Page: React.FC = () => {
  const { team, round3Config, loading, soundEnabled, toggleSound } = useGame();
  const navigate = useNavigate();

  const [assignments, setAssignments] = useState<Round3Assignment[]>([]);
  const [claimingCard, setClaimingCard] = useState<number | null>(null);
  const [problemModalOpen, setProblemModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !team) {
      navigate('/login', { replace: true });
    }
  }, [loading, team, navigate]);

  useEffect(() => {
    const unsub = subscribeRound3Assignments((list) => {
      setAssignments(list);
    });
    return () => unsub();
  }, []);

  const myAssignment = useMemo(() => {
    if (!team) return null;
    return assignments.find((a) => a.teamId === team.id) ?? null;
  }, [assignments, team]);

  const claimedByCardMap = useMemo(() => {
    const map = new Map<number, Round3Assignment>();
    assignments.forEach((a) => {
      map.set(a.selectedCardNumber, a);
    });
    return map;
  }, [assignments]);

  const cardNumbers = useMemo(
    () => Array.from({ length: ROUND3_CARD_COUNT }, (_, idx) => idx + 1),
    []
  );

  const assignedProblem = useMemo(() => {
    if (!myAssignment) return null;
    return getRound3ProblemByNumber(myAssignment.assignedProblemNumber) ?? null;
  }, [myAssignment]);

  if (loading || !team) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#090414] text-white gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#00f5d4]" />
        <span className="font-mono-tech text-xs uppercase tracking-widest text-white/60">
          Loading Round 3 Arena...
        </span>
      </div>
    );
  }

  const isLockedByAdmin = round3Config.status === 'locked' && !myAssignment;

  const handleSelectCard = async (cardNumber: number) => {
    if (!team.round3Qualified || round3Config.status === 'locked' || claimingCard !== null) {
      return;
    }

    if (myAssignment) {
      return;
    }

    if (claimedByCardMap.has(cardNumber)) {
      soundEngine.playError();
      setError(
        `Card #${padCardNum(cardNumber)} was already chosen. Please choose another card.`
      );
      return;
    }

    soundEngine.playClick();
    setError(null);
    setClaimingCard(cardNumber);
    try {
      const created = await claimRound3Card(team, cardNumber, round3Config);
      setAssignments((prev) => {
        if (prev.some((a) => a.teamId === created.teamId)) return prev;
        return [...prev, created];
      });
      soundEngine.playMissionComplete();
      // Reveal card flip briefly, then open full problem statement modal
      window.setTimeout(() => {
        setProblemModalOpen(true);
      }, 650);
    } catch (err) {
      soundEngine.playError();
      setError(
        err instanceof Error
          ? err.message
          : `Card #${padCardNum(cardNumber)} was already chosen. Please choose another card.`
      );
      const latest = await fetchRound3Assignments();
      setAssignments(latest);
    } finally {
      setClaimingCard(null);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col overflow-x-hidden pb-12">
      <ViceBackdrop variant="login" />

      {/* Top HUD (No timer, no countdown, no scoring) */}
      <header className="relative z-20 w-full px-3 sm:px-6 pt-3 sm:pt-4">
        <div className="max-w-6xl mx-auto glass-panel rounded-2xl px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-4">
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
              <span className="text-[10px] font-mono-tech uppercase tracking-[0.22em] text-[#ffd166]">
                Level 3: The Final Operation • {team.name}
              </span>
              <h1 className="font-display text-2xl sm:text-3xl leading-none tracking-wider text-white">
                Neon City Task Force Draw
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`px-3 py-1 rounded-full text-[11px] font-mono-tech font-bold uppercase border ${
                isLockedByAdmin
                  ? 'bg-white/10 border-white/20 text-white/60'
                  : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
              }`}
            >
              {isLockedByAdmin ? 'LOCKED' : 'LIVE'}
            </span>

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

      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-6 space-y-6">
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              role="alert"
              className="sticky top-3 z-30 backdrop-blur-md px-4 py-3.5 rounded-2xl bg-[#2b0916]/90 border border-rose-400/70 text-rose-100 text-sm font-semibold flex items-center justify-between gap-3 shadow-[0_0_28px_rgba(244,63,94,0.4)]"
            >
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-rose-200 cursor-pointer shrink-0"
                aria-label="Dismiss notice"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 1. Not Qualified Screen */}
        {!team.round3Qualified && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-xl mx-auto mt-10 glass-panel-pink rounded-3xl p-8 sm:p-10 text-center space-y-5"
          >
            <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center text-rose-300">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <p className="text-xs font-mono-tech uppercase tracking-[0.26em] text-rose-300">
              Access Restricted • {team.name}
            </p>
            <h2 className="font-display text-4xl sm:text-5xl text-white tracking-wider">
              You have not qualified for Round 3.
            </h2>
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
          </motion.div>
        )}

        {/* 2. Locked Screen (when organizer locks Round 3) */}
        {team.round3Qualified && isLockedByAdmin && (
          <div className="max-w-xl mx-auto mt-10 glass-panel-pink rounded-3xl p-8 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/45 flex items-center justify-center text-amber-300">
              <Lock className="w-8 h-8" />
            </div>
            <h2 className="font-display text-4xl text-white tracking-wider">
              Round 3 is currently locked
            </h2>
            <p className="text-sm text-white/75">
              This round is currently locked by the organizer.
            </p>
          </div>
        )}

        {/* 3. Qualified Challenge Selection (Immediate "Choose your challenge.", no timer/countdown) */}
        {team.round3Qualified && !isLockedByAdmin && (
          <div className="space-y-6">
            {/* Banner / Choose your challenge */}
            <div className="glass-panel-pink rounded-3xl px-6 py-5 border border-[#00f5d4]/35 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-[0.22em] text-[#00f5d4]">
                  <Sparkles className="w-3.5 h-3.5 text-[#ffd166]" />
                  <span>Crew Qualified • {team.name}</span>
                </div>
                <h2 className="font-display text-4xl sm:text-5xl text-white tracking-wider leading-none mt-1">
                  {myAssignment
                    ? `Challenge Assigned: ${myAssignment.assignedProblemId}`
                    : 'Choose your challenge.'}
                </h2>
              </div>

              <div className="flex items-center gap-3">
                <span className="px-3.5 py-1.5 rounded-xl bg-black/50 border border-white/15 text-xs font-mono-tech text-[#00f5d4]">
                  {cardNumbers.length - claimedByCardMap.size} / {cardNumbers.length} Cards Available
                </span>
                {myAssignment && assignedProblem && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setProblemModalOpen(true);
                    }}
                    className="vice-btn-cyan px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Open Problem Modal</span>
                  </button>
                )}
              </div>
            </div>

            {/* Persistent Assigned Problem Dossier (always visible after selection & refresh) */}
            {myAssignment && assignedProblem && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-panel-pink rounded-3xl p-6 sm:p-8 border border-[#00f5d4]/60 shadow-[0_0_40px_rgba(0,245,212,0.22)] space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#00f5d4] to-[#9d4edd] flex items-center justify-center text-[#050914] shadow-[0_0_20px_rgba(0,245,212,0.45)]">
                      <FileCode2 className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[11px] font-mono-tech uppercase tracking-[0.22em] text-[#00f5d4]">
                        Card #{padCardNum(myAssignment.selectedCardNumber)} •{' '}
                        {assignedProblem.problemId}
                      </span>
                      <h3 className="font-display text-3xl sm:text-4xl text-white tracking-wider leading-none mt-0.5">
                        {assignedProblem.problemId} — {assignedProblem.title}
                      </h3>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-mono-tech font-bold uppercase">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Locked for {team.name}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-black/55 border border-white/15 p-5 space-y-2">
                    <div className="text-[10px] font-mono-tech uppercase tracking-widest text-[#ff85bc]">
                      Scenario / Problem Statement
                    </div>
                    <p className="text-sm text-white/90 leading-relaxed">
                      {assignedProblem.statement}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-black/55 border border-white/15 p-5 space-y-2">
                    <div className="text-[10px] font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                      Objective
                    </div>
                    <p className="text-sm text-white/90 leading-relaxed">
                      {assignedProblem.objective}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-black/55 border border-white/15 p-5 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono-tech uppercase tracking-widest text-[#ffd166]">
                      <ClipboardList className="w-3.5 h-3.5" />
                      <span>Minimum Prototype Requirements</span>
                    </div>
                    <ul className="space-y-1.5 text-sm text-white/85 list-disc list-inside">
                      {assignedProblem.minimumRequirements.map((req, idx) => (
                        <li key={idx}>{req}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl bg-black/55 border border-white/15 p-5 space-y-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono-tech uppercase tracking-widest text-emerald-300">
                      <Target className="w-3.5 h-3.5" />
                      <span>Expected Demonstration</span>
                    </div>
                    <p className="text-sm text-white/90 leading-relaxed">
                      {assignedProblem.expectedDemonstration}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}

            {/* 15 Numbered Cards Grid (5x3 on desktop: 01..15) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
              {cardNumbers.map((num) => {
                const claim = claimedByCardMap.get(num);
                const isMine = claim?.teamId === team.id;
                const isTakenByOther = Boolean(claim && !isMine);
                const isClaimingThis = claimingCard === num;
                const isLockedByOwnPick = Boolean(myAssignment && !isMine);
                const isDisabled = isLockedByOwnPick || claimingCard !== null;

                const cardProblem = isMine
                  ? getRound3ProblemByNumber(claim!.assignedProblemNumber)
                  : null;

                return (
                  <div key={num} style={{ perspective: '1200px' }} className="h-40 sm:h-44">
                    <motion.button
                      type="button"
                      disabled={isDisabled}
                      onClick={() => {
                        if (isMine) {
                          setProblemModalOpen(true);
                        } else {
                          handleSelectCard(num);
                        }
                      }}
                      animate={{ rotateY: isMine ? 180 : 0 }}
                      transition={{ duration: 0.75, type: 'spring', stiffness: 120, damping: 16 }}
                      style={{ transformStyle: 'preserve-3d' }}
                      className={`relative w-full h-full rounded-2xl text-left focus:outline-none ${
                        isMine
                          ? 'cursor-pointer'
                          : isTakenByOther
                            ? 'cursor-not-allowed'
                            : isDisabled
                              ? 'cursor-not-allowed'
                              : 'cursor-pointer group'
                      }`}
                    >
                      {/* Card Front: All 15 in order 01..15 */}
                      <div
                        style={{ backfaceVisibility: 'hidden' }}
                        className={`absolute inset-0 rounded-2xl border p-3.5 flex flex-col items-center justify-center transition ${
                          isTakenByOther
                            ? 'bg-rose-950/35 border-rose-500/45 opacity-80'
                            : isClaimingThis
                              ? 'bg-[#ff2a85]/25 border-[#ff2a85] shadow-[0_0_28px_rgba(255,42,133,0.45)]'
                              : isLockedByOwnPick
                                ? 'bg-black/45 border-white/10 opacity-45'
                                : 'bg-gradient-to-br from-[#190a36]/95 via-[#0d0820]/95 to-black/90 border-[#00f5d4]/45 hover:border-[#ff2a85] hover:shadow-[0_0_30px_rgba(255,42,133,0.38)]'
                        }`}
                      >
                        <div
                          className={`font-display text-5xl sm:text-6xl tracking-wider transition ${
                            isTakenByOther
                              ? 'text-white/45 line-through decoration-rose-400/70'
                              : 'text-white group-hover:text-[#00f5d4]'
                          }`}
                        >
                          {padCardNum(num)}
                        </div>
                        {isClaimingThis && (
                          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-mono-tech text-[#00f5d4]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>LOCKING...</span>
                          </div>
                        )}
                        {isTakenByOther && (
                          <div className="mt-2 flex flex-col items-center gap-1 text-center max-w-full">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/25 border border-rose-400/50 text-[10px] font-mono-tech font-bold text-rose-200 uppercase">
                              <Lock className="w-2.5 h-2.5 shrink-0" />
                              <span>Already Chosen</span>
                            </span>
                            <span className="text-[10px] font-mono-tech text-white/65 truncate max-w-full">
                              Choose another
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Card Back (Flipped — Assigned Problem ID & Title) */}
                      <div
                        style={{
                          backfaceVisibility: 'hidden',
                          transform: 'rotateY(180deg)',
                        }}
                        className="absolute inset-0 rounded-2xl border-2 border-[#00f5d4] bg-gradient-to-br from-[#00f5d4]/25 via-[#180b32]/95 to-black/95 p-3.5 flex flex-col justify-between shadow-[0_0_35px_rgba(0,245,212,0.35)]"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-[#00f5d4]/20 border border-[#00f5d4]/50 text-[10px] font-mono-tech font-bold text-[#00f5d4]">
                            #{padCardNum(num)}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#ff2a85]/20 border border-[#ff2a85]/50 text-[10px] font-mono-tech font-bold text-[#ff85bc]">
                            {claim?.assignedProblemId ?? 'PS'}
                          </span>
                        </div>

                        <div className="font-display text-xl text-white tracking-wider leading-tight line-clamp-2">
                          {cardProblem?.title ?? 'Assigned Challenge'}
                        </div>

                        <div className="flex items-center gap-1 text-[10px] font-mono-tech uppercase text-emerald-300">
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                          <span>View Details</span>
                        </div>
                      </div>
                    </motion.button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Complete Problem Statement Modal */}
      <AnimatePresence>
        {problemModalOpen && myAssignment && assignedProblem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82 backdrop-blur-md overflow-y-auto"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="w-full max-w-3xl glass-panel-pink rounded-3xl p-6 sm:p-8 space-y-5 my-auto border border-[#00f5d4]/50"
            >
              <div className="flex items-start justify-between gap-4 border-b border-white/15 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#ff2a85] to-[#ff7b00] flex items-center justify-center text-white shadow-[0_0_24px_rgba(255,42,133,0.45)]">
                    <Crosshair className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[11px] font-mono-tech uppercase tracking-[0.22em] text-[#00f5d4]">
                      Card #{padCardNum(myAssignment.selectedCardNumber)} •{' '}
                      {assignedProblem.problemId} • {team.name}
                    </span>
                    <h2 className="font-display text-3xl sm:text-4xl text-white tracking-wider leading-none mt-0.5">
                      {assignedProblem.problemId} — {assignedProblem.title}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setProblemModalOpen(false)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
                <div className="rounded-2xl bg-black/50 border border-white/15 p-4 space-y-1.5">
                  <div className="text-[10px] font-mono-tech uppercase tracking-widest text-[#ff85bc]">
                    Scenario / Complete Problem Statement
                  </div>
                  <p className="text-sm text-white/90 leading-relaxed">
                    {assignedProblem.statement}
                  </p>
                </div>

                <div className="rounded-2xl bg-black/50 border border-white/15 p-4 space-y-1.5">
                  <div className="text-[10px] font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                    Objective
                  </div>
                  <p className="text-sm text-white/90 leading-relaxed">
                    {assignedProblem.objective}
                  </p>
                </div>

                <div className="rounded-2xl bg-black/50 border border-white/15 p-4 space-y-2">
                  <div className="text-[10px] font-mono-tech uppercase tracking-widest text-[#ffd166]">
                    Minimum Prototype Requirements
                  </div>
                  <ul className="space-y-1.5 text-sm text-white/85 list-disc list-inside">
                    {assignedProblem.minimumRequirements.map((req, idx) => (
                      <li key={idx}>{req}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl bg-black/50 border border-white/15 p-4 space-y-1.5">
                  <div className="text-[10px] font-mono-tech uppercase tracking-widest text-emerald-300">
                    Expected Demonstration
                  </div>
                  <p className="text-sm text-white/90 leading-relaxed">
                    {assignedProblem.expectedDemonstration}
                  </p>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setProblemModalOpen(false)}
                  className="game-bevel-sm vice-btn-cyan px-7 py-2.5 font-display text-2xl tracking-wider cursor-pointer"
                >
                  CLOSE DOSSIER
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
