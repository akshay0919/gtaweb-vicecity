import React, { useState } from 'react';
import { AlertCircle, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { validateMission5Solution } from '../../data/round2AnswerKey';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  initialAnswer?: unknown;
  isLocked: boolean;
  onComplete: (answer: unknown, score?: number, isCorrect?: boolean) => Promise<void>;
}

const VAULT_CLUES = [
  'All four digits are different.',
  'The second digit is twice the fourth digit.',
  'The third digit is one greater than the first digit.',
  'The sum of the first and fourth digits is 7.',
  'The sum of all four digits is 18.',
];

export const Mission5AIStudio: React.FC<MissionProps> = ({
  initialAnswer,
  isLocked,
  onComplete,
}) => {
  const saved = (initialAnswer as { passcode?: string } | null) ?? {};
  const [passcode, setPasscode] = useState<string>(saved.passcode ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (isLocked || submitting) return;
    if (!/^\d{4}$/.test(passcode.trim())) {
      soundEngine.playError();
      setError('Enter all 4 digits before locking your passcode.');
      return;
    }

    const check = validateMission5Solution(passcode);
    setError(null);
    setSubmitting(true);
    try {
      await onComplete(
        { passcode: passcode.trim() },
        check.valid ? 100 : 0,
        check.valid
      );
    } catch (err) {
      soundEngine.playError();
      setError(err instanceof Error ? err.message : 'Failed to save submission.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Intelligence Report */}
      <div className="lg:col-span-7 rounded-2xl bg-black/50 border border-[#ff2a85]/40 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-xs font-mono-tech uppercase tracking-widest text-[#ff85bc]">
            <ShieldCheck className="w-4 h-4" />
            Intelligence Reports — 4-Digit Vault Lock
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-mono-tech text-white/65">
            No Hints Available
          </span>
        </div>

        <ul className="space-y-2.5">
          {VAULT_CLUES.map((clue, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 p-3 rounded-xl bg-[#070312] border border-white/10 text-sm text-white/90"
            >
              <span className="px-2 py-0.5 rounded bg-[#ff2a85]/20 border border-[#ff2a85]/45 font-mono-tech text-xs font-bold text-[#ff85bc] shrink-0">
                0{idx + 1}
              </span>
              <span>{clue}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Right: Vault Keypad Input */}
      <div className="lg:col-span-5 rounded-2xl bg-black/50 border border-white/15 p-5 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#ff2a85]/20 border border-[#ff2a85]/50 flex items-center justify-center text-[#ff85bc]">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-display text-2xl tracking-wider text-white leading-none">
              Enter Vault Passcode
            </h4>
            <p className="text-xs text-white/60 mt-1">
              Single submission only — passcode locks once submitted.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-mono-tech uppercase tracking-wider text-white/65 mb-2">
            4-Digit Passcode
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-[#ffd166] absolute left-3.5 top-4" />
            <input
              type="text"
              inputMode="numeric"
              disabled={isLocked}
              maxLength={4}
              value={passcode}
              onChange={(e) => {
                setError(null);
                setPasscode(e.target.value.replace(/\D/g, '').slice(0, 4));
              }}
              placeholder="_ _ _ _"
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-black/75 border border-white/25 font-mono-tech text-2xl font-bold tracking-[0.45em] text-[#ffd166] text-center focus:outline-none focus:border-[#ff2a85] disabled:opacity-80"
            />
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {isLocked ? (
          <div className="w-full py-3 rounded-xl bg-white/10 border border-white/15 text-xs font-mono-tech uppercase tracking-wider text-white/70 flex items-center justify-center gap-2">
            <Lock className="w-4 h-4" />
            <span>Passcode Locked: {passcode || '—'}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full vice-btn-primary py-3.5 rounded-xl font-display text-2xl tracking-wider text-white cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'LOCKING ANSWER...' : 'SUBMIT & LOCK PASSCODE'}
          </button>
        )}
      </div>
    </div>
  );
};
