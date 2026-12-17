import React, { useState } from 'react';
import { AlertCircle, FileCode2, Lock } from 'lucide-react';
import { validateMission3Solution } from '../../data/round2AnswerKey';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  initialAnswer?: unknown;
  isLocked: boolean;
  onComplete: (answer: unknown, score?: number, isCorrect?: boolean) => Promise<void>;
}

export const Mission3DetectiveOffice: React.FC<MissionProps> = ({
  initialAnswer,
  isLocked,
  onComplete,
}) => {
  const saved =
    (initialAnswer as { blank1?: string; blank2?: string; blank3?: string } | null) ?? {};
  const [blank1, setBlank1] = useState(saved.blank1 ?? '');
  const [blank2, setBlank2] = useState(saved.blank2 ?? '');
  const [blank3, setBlank3] = useState(saved.blank3 ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (isLocked || submitting) return;
    if (!blank1.trim() || !blank2.trim() || !blank3.trim()) {
      soundEngine.playError();
      setError('Fill in all three missing expressions before locking your answer.');
      return;
    }

    const check = validateMission3Solution(blank1, blank2, blank3);
    setError(null);
    setSubmitting(true);
    try {
      await onComplete(
        {
          blank1: blank1.trim(),
          blank2: blank2.trim(),
          blank3: blank3.trim(),
        },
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
      {/* Left: Incomplete Blueprint Code */}
      <div className="lg:col-span-7 rounded-2xl bg-black/55 border border-[#ff7b00]/40 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-mono-tech uppercase tracking-widest text-[#ffb366]">
            <FileCode2 className="w-4 h-4" />
            Incomplete Python Blueprint
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-xs font-mono-tech text-emerald-300">
            Expected output: 30
          </span>
        </div>

        <pre className="p-4 rounded-xl bg-[#070312] border border-white/10 font-mono-tech text-sm leading-relaxed text-white/90 overflow-x-auto">
          <code>
            {'def mission(n):\n'}
            {'    total = 0\n'}
            {'    for i in range(1, '}
            <span className="px-1.5 py-0.5 rounded bg-[#ff7b00]/25 border border-[#ff7b00] text-[#ffd166]">
              {blank1.trim() || '______ (1)'}
            </span>
            {'):\n'}
            {'        if '}
            <span className="px-1.5 py-0.5 rounded bg-[#ff7b00]/25 border border-[#ff7b00] text-[#ffd166]">
              {blank2.trim() || '______ (2)'}
            </span>
            {':\n'}
            {'            total += i\n'}
            {'    return '}
            <span className="px-1.5 py-0.5 rounded bg-[#ff7b00]/25 border border-[#ff7b00] text-[#ffd166]">
              {blank3.trim() || '______ (3)'}
            </span>
            {'\n\n'}
            {'print(mission(10))'}
          </code>
        </pre>

        <p className="text-xs text-white/70 leading-relaxed">
          Reconstruct the function so it calculates the sum of all even numbers from{' '}
          <code className="text-[#00f5d4]">1</code> to <code className="text-[#00f5d4]">n</code>,
          inclusive. Single submission only — your expressions lock once submitted.
        </p>
      </div>

      {/* Right: 3 Expression Inputs */}
      <div className="lg:col-span-5 rounded-2xl bg-black/50 border border-white/15 p-5 space-y-4">
        <h4 className="font-display text-2xl tracking-wider text-white">
          Submit Missing Expressions
        </h4>

        <div>
          <label className="block text-xs font-mono-tech uppercase tracking-wider text-[#ffb366] mb-1.5">
            Blank 1 — range(1, ______)
          </label>
          <input
            type="text"
            disabled={isLocked}
            value={blank1}
            onChange={(e) => {
              setError(null);
              setBlank1(e.target.value);
            }}
            spellCheck={false}
            placeholder="Expression 1..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/70 border border-white/20 text-white font-mono-tech text-sm focus:outline-none focus:border-[#ff7b00] disabled:opacity-80"
          />
        </div>

        <div>
          <label className="block text-xs font-mono-tech uppercase tracking-wider text-[#ffb366] mb-1.5">
            Blank 2 — if ______:
          </label>
          <input
            type="text"
            disabled={isLocked}
            value={blank2}
            onChange={(e) => {
              setError(null);
              setBlank2(e.target.value);
            }}
            spellCheck={false}
            placeholder="Expression 2..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/70 border border-white/20 text-white font-mono-tech text-sm focus:outline-none focus:border-[#ff7b00] disabled:opacity-80"
          />
        </div>

        <div>
          <label className="block text-xs font-mono-tech uppercase tracking-wider text-[#ffb366] mb-1.5">
            Blank 3 — return ______
          </label>
          <input
            type="text"
            disabled={isLocked}
            value={blank3}
            onChange={(e) => {
              setError(null);
              setBlank3(e.target.value);
            }}
            spellCheck={false}
            placeholder="Expression 3..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/70 border border-white/20 text-white font-mono-tech text-sm focus:outline-none focus:border-[#ff7b00] disabled:opacity-80"
          />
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
            <span>Answer Locked — No Resubmission</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full vice-btn-primary py-3.5 rounded-xl font-display text-2xl tracking-wider text-white cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'LOCKING ANSWER...' : 'SUBMIT & LOCK ANSWER'}
          </button>
        )}
      </div>
    </div>
  );
};
