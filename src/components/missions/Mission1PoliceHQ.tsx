import React, { useState } from 'react';
import { AlertCircle, Lock, RotateCcw, Terminal } from 'lucide-react';
import { validateMission1Solution } from '../../data/round2AnswerKey';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  initialAnswer?: unknown;
  isLocked: boolean;
  onComplete: (answer: unknown, score?: number, isCorrect?: boolean) => Promise<void>;
}

const CORRUPTED_CODE = `total = 0
for i in range(1, 6)
    total = total + i
print(totall)`;

export const Mission1PoliceHQ: React.FC<MissionProps> = ({
  initialAnswer,
  isLocked,
  onComplete,
}) => {
  const saved = (initialAnswer as { code?: string } | null) ?? {};
  const [code, setCode] = useState<string>(saved.code ?? CORRUPTED_CODE);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (isLocked || submitting) return;
    if (!code.trim() || code.trim() === CORRUPTED_CODE.trim()) {
      soundEngine.playError();
      setError('Fix the Python errors in the editor before locking your answer.');
      return;
    }

    const check = validateMission1Solution(code);
    setError(null);
    setSubmitting(true);
    try {
      await onComplete(
        { code: code.trim(), validationNote: check.message },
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
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Corrupted Source Reference & Task */}
        <div className="lg:col-span-5 rounded-2xl bg-black/50 border border-[#00f5d4]/30 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono-tech font-bold bg-[#00f5d4]/15 text-[#00f5d4] border border-[#00f5d4]/35">
              Python 3 • Corrupted Script
            </span>
            <span className="text-[11px] font-mono-tech text-white/55">
              Expected Output: 15
            </span>
          </div>

          <pre className="p-4 rounded-xl bg-[#070312] border border-white/10 text-xs sm:text-sm font-mono-tech text-rose-300 overflow-x-auto leading-relaxed">
            <code>{CORRUPTED_CODE}</code>
          </pre>

          <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 text-xs text-white/80 leading-relaxed">
            <strong className="text-[#00f5d4] uppercase font-mono-tech block mb-1">
              Task
            </strong>
            Submit the corrected Python 3 code so that it computes the sum and prints{' '}
            <code className="text-[#ffd166] font-mono-tech">15</code>. Single submission only —
            your answer locks once submitted.
          </div>
        </div>

        {/* Right: Code Patch Editor */}
        <div className="lg:col-span-7 rounded-2xl bg-[#070312] border border-[#00f5d4]/40 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono-tech text-white/70">
            <span className="flex items-center gap-2 text-[#00f5d4]">
              <Terminal className="w-4 h-4" />
              glitch_fix.py {isLocked ? '(LOCKED)' : ''}
            </span>
            {!isLocked && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setError(null);
                  setCode(CORRUPTED_CODE);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white/80 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Code</span>
              </button>
            )}
          </div>

          <textarea
            value={code}
            readOnly={isLocked}
            disabled={isLocked}
            onChange={(e) => {
              setError(null);
              setCode(e.target.value);
            }}
            rows={8}
            spellCheck={false}
            className="w-full p-4 rounded-xl bg-black/75 border border-white/15 font-mono-tech text-sm text-emerald-300 focus:outline-none focus:border-[#00f5d4] leading-relaxed disabled:opacity-80"
          />
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex justify-end">
        {isLocked ? (
          <div className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/10 border border-white/15 text-xs font-mono-tech uppercase tracking-wider text-white/70">
            <Lock className="w-4 h-4" />
            <span>Answer Locked — No Resubmission Allowed</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="vice-btn-cyan px-8 py-3.5 rounded-xl font-display text-2xl tracking-wider cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'LOCKING ANSWER...' : 'SUBMIT & LOCK ANSWER'}
          </button>
        )}
      </div>
    </div>
  );
};
