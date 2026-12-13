import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  FileCode2,
  Loader2,
  Lock,
  Radio,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ViceBackdrop } from '../components/ViceBackdrop';
import { useGame } from '../context/GameContext';
import { getRound3ProblemByNumber } from '../data/round3Problems';
import { claimRound3Card, subscribeRound3Assignments } from '../services/round3Service';
import type { Round3Assignment, Round3Status } from '../types/game';
import { soundEngine } from '../utils/sound';

function padCardNum(n: number): string {
  return String(n).padStart(2, '0');
}

export const Round3Page: React.FC = () => {
  const { team, round3Config, loading, soundEnabled, toggleSound } = useGame();
  const navigate = useNavigate();

  const [assignments, setAssignments] = useState<Round3Assignment[]>([]);
  const [claimingCard, setClaimingCard] = useState<number | null>(null);
  const [launchCountdown, setLaunchCountdown] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const prevStatusRef = useRef<Round3Status | null>(null);
  const launchEndAtRef = useRef<number | null>(null);
  const lastBeepSecRef = useRef<number | null>(null);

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

  // Trigger 10 -> 0 launch countdown when Admin starts Round 3
  useEffect(() => {
    const prevStatus = prevStatusRef.current;
    prevStatusRef.current = round3Config.status;

    if (!team?.round3Qualified || myAssignment) {
      launchEndAtRef.current = null;
      setLaunchCountdown(0);
      return;
    }

    if (round3Config.status !== 'active') {
      launchEndAtRef.current = null;
      setLaunchCountdown(0);
      return;
    }

    // Live transition from waiting -> active while participant is watching
    if (prevStatus !== null && prevStatus !== 'active') {
      launchEndAtRef.current = Date.now() + 10000;
      lastBeepSecRef.current = 10;
      setLaunchCountdown(10);
      soundEngine.playClick();
      return;
    }

    // Entered / refreshed right after Admin started Round 3
    if (prevStatus === null && round3Config.startedAt) {
      const elapsedMs = Math.max(0, Date.now() - round3Config.startedAt);
      if (elapsedMs < 10000) {
        const remainingMs = 10000 - elapsedMs;
        launchEndAtRef.current = Date.now() + remainingMs;
        const sec = Math.min(10, Math.max(1, Math.ceil(remainingMs / 1000)));
        lastBeepSecRef.current = sec;
        setLaunchCountdown(sec);
      } else {
        launchEndAtRef.current = null;
        setLaunchCountdown(0);
      }
    }
  }, [round3Config.status, round3Config.startedAt, team?.round3Qualified, myAssignment]);

  useEffect(() => {
    if (launchCountdown <= 0 || !launchEndAtRef.current) return;

    const tick = () => {
      if (!launchEndAtRef.current) return;
      const remMs = launchEndAtRef.current - Date.now();
      const remSec = Math.max(0, Math.ceil(remMs / 1000));
      setLaunchCountdown(remSec);
      if (remSec > 0 && lastBeepSecRef.current !== remSec) {
        lastBeepSecRef.current = remSec;
        soundEngine.playHover();
      } else if (remSec === 0) {
        launchEndAtRef.current = null;
        soundEngine.playMissionStart();
      }
    };

    const id = window.setInterval(tick, 100);
    tick();
    return () => window.clearInterval(id);
  }, [launchCountdown]);

  const claimedByCardMap = useMemo(() => {
    const map = new Map<number, Round3Assignment>();
    assignments.forEach((a) => {
      map.set(a.selectedCardNumber, a);
    });
    return map;
  }, [assignments]);

  const cardNumbers = useMemo(
    () => Array.from({ length: round3Config.cardCount }, (_, idx) => idx + 1),
    [round3Config.cardCount]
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

  const handleSelectCard = async (cardNumber: number) => {
    if (
      !team.round3Qualified ||
      round3Config.status !== 'active' ||
      myAssignment ||
      claimingCard !== null ||
      claimedByCardMap.has(cardNumber)
    ) {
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
    } catch (err) {
      soundEngine.playError();
      setError(err instanceof Error ? err.message : 'Could not select this card. Try another.');
    } finally {
      setClaimingCard(null);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col overflow-x-hidden pb-12">
      <ViceBackdrop variant="login" />

      {/* Top HUD (No timer, no submission form, no scoring) */}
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
                Round 3 – Final Challenge • {team.name}
              </span>
              <h1 className="font-display text-2xl sm:text-3xl leading-none tracking-wider text-white">
                Vice City Contract Draw
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`px-3 py-1 rounded-full text-[11px] font-mono-tech font-bold uppercase border ${
                round3Config.status === 'active'
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : round3Config.status === 'unlocked'
                    ? 'bg-[#00f5d4]/20 border-[#00f5d4]/50 text-[#00f5d4]'
                    : 'bg-white/10 border-white/20 text-white/60'
              }`}
            >
              {round3Config.status === 'active'
                ? 'LIVE SELECTION'
                : round3Config.status === 'unlocked'
                  ? 'STANDBY'
                  : 'LOCKED'}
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
        {error && (
          <div className="px-4 py-3 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-sm">
            {error}
          </div>
        )}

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
            <p className="text-sm text-white/75 leading-relaxed">
              Only qualified crews can draw a Round 3 problem statement card. If you believe this is
              an error, please contact the event organizer.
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
          </motion.div>
        )}

        {/* 2. Locked Screen (for qualified crew when Round 3 is locked) */}
        {team.round3Qualified && round3Config.status === 'locked' && !myAssignment && (
          <div className="max-w-xl mx-auto mt-10 glass-panel-pink rounded-3xl p-8 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/45 flex items-center justify-center text-amber-300">
              <Lock className="w-8 h-8" />
            </div>
            <h2 className="font-display text-4xl text-white tracking-wider">
              Round 3 is currently locked
            </h2>
            <p className="text-sm text-white/75">
              Waiting for the organizer to unlock and start Round 3.
            </p>
          </div>
        )}

        {/* 3. Waiting Screen (qualified participant, Round 3 unlocked but NOT yet started) */}
        {team.round3Qualified && round3Config.status === 'unlocked' && !myAssignment && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-xl mx-auto mt-10 glass-panel-pink rounded-3xl p-8 sm:p-10 text-center space-y-5"
          >
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#00f5d4]/15 border border-[#00f5d4]/45 flex items-center justify-center text-[#00f5d4]">
              <Radio className="w-8 h-8 animate-pulse" />
            </div>
            <p className="text-xs font-mono-tech uppercase tracking-[0.26em] text-[#00f5d4]">
              Crew Qualified • {team.name}
            </p>
            <h2 className="font-display text-4xl sm:text-5xl text-white tracking-wider">
              Waiting for the organizer to start Round 3.
            </h2>
            <p className="text-sm text-white/80 leading-relaxed">
              The challenge card grid will unlock automatically the instant the organizer starts
              Round 3. Each qualified crew will draw one unique problem statement card.
            </p>
          </motion.div>
        )}

        {/* 3b. Pre-Selection Launch Countdown (10 -> 0 after Admin clicks Start Round 3) */}
        {team.round3Qualified &&
          round3Config.status === 'active' &&
          !myAssignment &&
          launchCountdown > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-xl mx-auto mt-8 glass-panel-pink rounded-3xl p-8 sm:p-12 text-center space-y-5 border border-[#ff2a85]/60 shadow-[0_0_50px_rgba(255,42,133,0.3)]"
            >
              <p className="text-xs font-mono-tech uppercase tracking-[0.3em] text-[#00f5d4]">
                Round 3 Launching • Get Ready
              </p>
              <motion.div
                key={launchCountdown}
                initial={{ scale: 1.3, opacity: 0.5 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.25 }}
                className="font-mono-tech text-8xl sm:text-9xl font-black vice-gradient-text leading-none tabular-nums"
              >
                {launchCountdown}
              </motion.div>
              <h2 className="font-display text-3xl sm:text-4xl text-white tracking-wider">
                Cards Unlock at 0
              </h2>
              <p className="text-sm text-white/75">
                Get ready to choose ONE numbered card for <strong>{team.name}</strong>.
              </p>
            </motion.div>
          )}

        {/* 4. Active Selection & Revealed Problem Statement (only after 10 -> 0 finishes) */}
        {team.round3Qualified &&
          ((round3Config.status === 'active' && launchCountdown === 0) || Boolean(myAssignment)) && (
          <div className="space-y-6">
            {/* Revealed Problem Dossier once a card has been selected */}
            {myAssignment && assignedProblem && (
              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.45 }}
                className="glass-panel-pink rounded-3xl p-6 sm:p-8 border border-[#00f5d4]/60 shadow-[0_0_40px_rgba(0,245,212,0.22)] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#00f5d4] to-[#9d4edd] flex items-center justify-center text-[#050914] shadow-[0_0_20px_rgba(0,245,212,0.45)]">
                      <FileCode2 className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[11px] font-mono-tech uppercase tracking-[0.22em] text-[#00f5d4]">
                        Card #{padCardNum(myAssignment.selectedCardNumber)} Claimed • Problem #
                        {assignedProblem.problemNumber}
                      </span>
                      <h2 className="font-display text-3xl sm:text-4xl text-white tracking-wider leading-none mt-0.5">
                        {assignedProblem.title}
                      </h2>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-mono-tech font-bold uppercase">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Locked for {team.name}
                  </span>
                </div>

                <div className="rounded-2xl bg-black/55 border border-white/15 p-5 sm:p-6">
                  <div className="text-[10px] font-mono-tech uppercase tracking-widest text-[#ff85bc] mb-2">
                    Official Round 3 Problem Statement
                  </div>
                  <p className="text-sm sm:text-base text-white/90 leading-relaxed">
                    {assignedProblem.statement}
                  </p>
                </div>
              </motion.div>
            )}

            {/* Instructions Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 glass-panel rounded-2xl px-5 py-3.5 border border-white/15">
              <div className="flex items-center gap-2.5 text-sm text-white/85">
                <Sparkles className="w-4 h-4 text-[#ffd166] shrink-0" />
                <span>
                  {myAssignment
                    ? `You claimed Card #${padCardNum(myAssignment.selectedCardNumber)}. Selection is permanently locked.`
                    : 'Pick ONE numbered card below to reveal and lock your team’s random Round 3 problem statement.'}
                </span>
              </div>
              <span className="text-xs font-mono-tech text-[#00f5d4]">
                {cardNumbers.length - claimedByCardMap.size} / {cardNumbers.length} Cards Available
              </span>
            </div>

            {/* Numbered Card Grid with 3D Cyberpunk Flip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {cardNumbers.map((num) => {
                const claim = claimedByCardMap.get(num);
                const isMine = claim?.teamId === team.id;
                const isTakenByOther = Boolean(claim && !isMine);
                const isClaimingThis = claimingCard === num;
                const isDisabled =
                  Boolean(myAssignment) ||
                  isTakenByOther ||
                  claimingCard !== null ||
                  round3Config.status !== 'active';

                const cardProblem = isMine
                  ? getRound3ProblemByNumber(claim!.assignedProblemNumber)
                  : null;

                return (
                  <div key={num} style={{ perspective: '1200px' }} className="h-44 sm:h-48">
                    <motion.button
                      type="button"
                      disabled={isDisabled && !isMine}
                      onClick={() => handleSelectCard(num)}
                      animate={{ rotateY: isMine ? 180 : 0 }}
                      transition={{ duration: 0.75, type: 'spring', stiffness: 120, damping: 16 }}
                      style={{ transformStyle: 'preserve-3d' }}
                      className={`relative w-full h-full rounded-2xl text-left focus:outline-none ${
                        isMine
                          ? 'cursor-default'
                          : isDisabled
                            ? 'cursor-not-allowed'
                            : 'cursor-pointer group'
                      }`}
                    >
                      {/* Card Front (Number Only / Claimed State) */}
                      <div
                        style={{ backfaceVisibility: 'hidden' }}
                        className={`absolute inset-0 rounded-2xl border p-4 flex flex-col items-center justify-center transition ${
                          isTakenByOther
                            ? 'bg-black/60 border-white/10 opacity-45'
                            : isClaimingThis
                              ? 'bg-[#ff2a85]/25 border-[#ff2a85] shadow-[0_0_28px_rgba(255,42,133,0.45)]'
                              : isDisabled
                                ? 'bg-black/45 border-white/10 opacity-50'
                                : 'bg-gradient-to-br from-[#190a36]/95 via-[#0d0820]/95 to-black/90 border-[#00f5d4]/45 hover:border-[#ff2a85] hover:shadow-[0_0_30px_rgba(255,42,133,0.35)]'
                        }`}
                      >
                        <div className="font-display text-5xl sm:text-6xl tracking-wider text-white group-hover:text-[#00f5d4] transition">
                          {padCardNum(num)}
                        </div>
                        {isClaimingThis && (
                          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-mono-tech text-[#00f5d4]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>LOCKING...</span>
                          </div>
                        )}
                        {isTakenByOther && (
                          <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-mono-tech text-white/75 uppercase max-w-full truncate">
                            <Lock className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{claim?.teamName}</span>
                          </div>
                        )}
                      </div>

                      {/* Card Back (Flipped — Assigned Problem Title & Number) */}
                      <div
                        style={{
                          backfaceVisibility: 'hidden',
                          transform: 'rotateY(180deg)',
                        }}
                        className="absolute inset-0 rounded-2xl border-2 border-[#00f5d4] bg-gradient-to-br from-[#00f5d4]/25 via-[#180b32]/95 to-black/95 p-4 flex flex-col justify-between shadow-[0_0_35px_rgba(0,245,212,0.35)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-[#00f5d4]/20 border border-[#00f5d4]/50 text-[10px] font-mono-tech font-bold text-[#00f5d4]">
                            CARD {padCardNum(num)}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#ff2a85]/20 border border-[#ff2a85]/50 text-[10px] font-mono-tech font-bold text-[#ff85bc]">
                            PROB #{claim?.assignedProblemNumber ?? '—'}
                          </span>
                        </div>

                        <div className="font-display text-xl sm:text-2xl text-white tracking-wider leading-tight line-clamp-3">
                          {cardProblem?.title ?? 'Assigned Challenge'}
                        </div>

                        <div className="flex items-center gap-1 text-[10px] font-mono-tech uppercase text-emerald-300">
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                          <span>Assigned • Locked</span>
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
    </div>
  );
};
