import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Lock, Unlock } from 'lucide-react';
import {
  MISSION4_CHALLENGES,
  MISSION4_COMBINED_SEQUENCE,
  MISSION4_FINAL_INSTRUCTION,
  validateMission4Challenge,
  validateMission4FinalWord,
} from '../../data/round2AnswerKey';
import { loadMissionDraft, saveMissionDraft } from '../../services/teamService';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  teamId: string;
  initialAnswer?: unknown;
  isLocked: boolean;
  onComplete: (answer: unknown, score?: number, isCorrect?: boolean) => Promise<void>;
}

interface Mission4Draft {
  inputs: Record<1 | 2 | 3, string>;
  fragments: Partial<Record<1 | 2 | 3, string>>;
  finalWord: string;
}

export const Mission4HackerCafe: React.FC<MissionProps> = ({
  teamId,
  initialAnswer,
  isLocked,
  onComplete,
}) => {
  const saved =
    (initialAnswer as {
      challenge1?: string;
      challenge2?: string;
      challenge3?: string;
      finalWord?: string;
    } | null) ?? {};

  const draft = loadMissionDraft<Mission4Draft>(teamId, 'mission4');

  const [inputs, setInputs] = useState<Record<1 | 2 | 3, string>>(() => ({
    1: saved.challenge1 ?? draft?.inputs?.[1] ?? '',
    2: saved.challenge2 ?? draft?.inputs?.[2] ?? '',
    3: saved.challenge3 ?? draft?.inputs?.[3] ?? '',
  }));

  const [fragments, setFragments] = useState<Partial<Record<1 | 2 | 3, string>>>(() => {
    if (isLocked) {
      return { 1: '03 – 12', 2: '15 – 21', 3: '04' };
    }
    return draft?.fragments ?? {};
  });

  const [finalWord, setFinalWord] = useState<string>(
    saved.finalWord ?? draft?.finalWord ?? ''
  );
  const [challengeErrors, setChallengeErrors] = useState<Partial<Record<1 | 2 | 3, string>>>({});
  const [finalError, setFinalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    saveMissionDraft(teamId, 'mission4', {
      inputs,
      fragments,
      finalWord,
    });
  }, [teamId, inputs, fragments, finalWord]);

  const allThreeUnlocked = Boolean(fragments[1] && fragments[2] && fragments[3]);

  const handleVerifyChallenge = (id: 1 | 2 | 3) => {
    if (isLocked) return;
    const res = validateMission4Challenge(id, inputs[id]);
    if (!res.valid || !res.fragment) {
      soundEngine.playError();
      setChallengeErrors((prev) => ({ ...prev, [id]: res.message }));
      return;
    }

    soundEngine.playClick();
    setChallengeErrors((prev) => ({ ...prev, [id]: undefined }));
    setFragments((prev) => ({ ...prev, [id]: res.fragment }));
  };

  const handleSubmitFinal = async () => {
    if (isLocked || submitting) return;
    if (!allThreeUnlocked) {
      soundEngine.playError();
      setFinalError('Recover all three encrypted fragments before locking your final access word.');
      return;
    }
    if (!finalWord.trim()) {
      soundEngine.playError();
      setFinalError('Enter the five-letter access word before submitting.');
      return;
    }

    const check = validateMission4FinalWord(finalWord);
    setFinalError(null);
    setSubmitting(true);
    try {
      await onComplete(
        {
          challenge1: inputs[1].trim(),
          challenge2: inputs[2].trim().toUpperCase(),
          challenge3: inputs[3].trim(),
          fragments: [fragments[1], fragments[2], fragments[3]],
          finalWord: finalWord.trim().toUpperCase(),
        },
        check.valid ? 100 : 0,
        check.valid
      );
    } catch (err) {
      soundEngine.playError();
      setFinalError(err instanceof Error ? err.message : 'Failed to save submission.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Three Mini-Challenges */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {MISSION4_CHALLENGES.map((ch) => {
          const unlockedFrag = fragments[ch.id];
          const err = challengeErrors[ch.id];
          return (
            <div
              key={ch.id}
              className={`rounded-2xl p-4 border flex flex-col justify-between gap-4 transition ${
                unlockedFrag
                  ? 'bg-emerald-950/25 border-emerald-400/50'
                  : 'bg-black/50 border-[#9d4edd]/40'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono-tech uppercase tracking-wider text-[#c77dff]">
                    Challenge {ch.id} / 3
                  </span>
                  {unlockedFrag ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-[10px] font-mono-tech text-emerald-300">
                      <Unlock className="w-3 h-3" /> Fragment Unlocked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-mono-tech text-white/55">
                      <Lock className="w-3 h-3" /> Encrypted
                    </span>
                  )}
                </div>

                <h4 className="font-display text-2xl text-white tracking-wider leading-tight">
                  {ch.title}
                </h4>

                <p className="text-xs text-white/75">{ch.prompt}</p>

                <div className="p-3 rounded-xl bg-[#070312] border border-white/10 font-mono-tech text-base text-[#00f5d4] text-center tracking-wider">
                  {ch.sequence}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    disabled={isLocked || Boolean(unlockedFrag)}
                    value={inputs[ch.id]}
                    onChange={(e) => {
                      setChallengeErrors((prev) => ({ ...prev, [ch.id]: undefined }));
                      setInputs((prev) => ({ ...prev, [ch.id]: e.target.value }));
                    }}
                    placeholder={ch.placeholder}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-black/70 border border-white/20 text-white font-mono-tech text-sm uppercase focus:outline-none focus:border-[#9d4edd] disabled:opacity-75"
                  />
                  <button
                    type="button"
                    disabled={isLocked || Boolean(unlockedFrag)}
                    onClick={() => handleVerifyChallenge(ch.id)}
                    className="px-3.5 py-2 rounded-xl bg-[#9d4edd]/30 hover:bg-[#9d4edd]/45 border border-[#c77dff]/50 text-xs font-mono-tech font-bold text-white cursor-pointer disabled:opacity-50 disabled:cursor-default"
                  >
                    {unlockedFrag ? 'OK' : 'Verify'}
                  </button>
                </div>

                {err && <p className="text-xs text-rose-300">{err}</p>}

                {unlockedFrag && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs font-mono-tech text-emerald-200 flex items-center justify-between">
                    <span>Recovered Fragment #{ch.id}:</span>
                    <strong className="text-[#ffd166] text-sm">{unlockedFrag}</strong>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Fragment Summary & Final Reveal */}
      <div
        className={`rounded-2xl p-5 border transition ${
          allThreeUnlocked
            ? 'bg-gradient-to-br from-[#00f5d4]/15 via-[#180a2e]/90 to-black/90 border-[#00f5d4]/60 shadow-[0_0_28px_rgba(0,245,212,0.18)]'
            : 'bg-black/45 border-white/15'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-widest text-[#00f5d4]">
            <KeyRound className="w-4 h-4" />
            <span>Evidence Recovery Console (Order: 1 → 2 → 3)</span>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono-tech">
            {[1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`px-2.5 py-1 rounded-lg border ${
                  fragments[idx as 1 | 2 | 3]
                    ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                    : 'bg-white/5 border-white/10 text-white/40'
                }`}
              >
                F{idx}: {fragments[idx as 1 | 2 | 3] ?? 'LOCKED'}
              </span>
            ))}
          </div>
        </div>

        {!allThreeUnlocked ? (
          <p className="text-sm text-white/65">
            Solve all three mini-challenges above to recover every encrypted fragment and unlock
            the final decoding instruction.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-black/65 border border-[#00f5d4]/40 text-center space-y-1.5">
              <div className="text-[11px] font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                Combined Fragments Revealed
              </div>
              <div className="font-mono-tech text-2xl sm:text-3xl font-bold text-[#ffd166] tracking-[0.2em]">
                {MISSION4_COMBINED_SEQUENCE}
              </div>
              <p className="text-xs text-white/80 max-w-2xl mx-auto pt-1">
                {MISSION4_FINAL_INSTRUCTION}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <input
                type="text"
                disabled={isLocked}
                maxLength={12}
                value={finalWord}
                onChange={(e) => {
                  setFinalError(null);
                  setFinalWord(e.target.value);
                }}
                placeholder="Enter 5-letter secret access word..."
                className="flex-1 px-4 py-3 rounded-xl bg-black/70 border border-white/25 text-white font-mono-tech text-base uppercase tracking-[0.2em] focus:outline-none focus:border-[#00f5d4] disabled:opacity-80"
              />
              {isLocked ? (
                <div className="px-6 py-3 rounded-xl bg-white/10 border border-white/15 text-xs font-mono-tech uppercase tracking-wider text-white/70 flex items-center justify-center gap-2">
                  <Lock className="w-4 h-4" />
                  <span>Locked: {finalWord || '—'}</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmitFinal}
                  disabled={submitting}
                  className="vice-btn-cyan px-8 py-3 rounded-xl font-display text-2xl tracking-wider cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>{submitting ? 'LOCKING ANSWER...' : 'SUBMIT & LOCK WORD'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {finalError && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{finalError}</span>
        </div>
      )}
    </div>
  );
};
