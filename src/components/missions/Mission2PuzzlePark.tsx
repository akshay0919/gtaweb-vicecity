import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Code2, Lock } from 'lucide-react';
import { validateMission2Solution } from '../../data/round2AnswerKey';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  initialAnswer?: unknown;
  isLocked: boolean;
  onComplete: (answer: unknown, score?: number, isCorrect?: boolean) => Promise<void>;
}

const INSIDER_CODE = `x = 5
y = 2
for i in range(3):
    x = x + y
    y = y + 1
print(x, y)`;

const OPTIONS = [
  { key: 'A', output: '11 5' },
  { key: 'B', output: '14 4' },
  { key: 'C', output: '14 5' },
  { key: 'D', output: '17 5' },
] as const;

export const Mission2PuzzlePark: React.FC<MissionProps> = ({
  initialAnswer,
  isLocked,
  onComplete,
}) => {
  const saved = (initialAnswer as { option?: string } | null) ?? {};
  const [selected, setSelected] = useState<string>(saved.option ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (isLocked || submitting) return;
    if (!selected.trim()) {
      soundEngine.playError();
      setError('Select one option before locking your answer.');
      return;
    }

    const check = validateMission2Solution(selected);
    const picked = OPTIONS.find((o) => o.key === selected.toUpperCase());
    setError(null);
    setSubmitting(true);
    try {
      await onComplete(
        { option: selected.toUpperCase(), output: picked?.output ?? '' },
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
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Intercepted Program */}
        <div className="lg:col-span-6 rounded-2xl bg-black/50 border border-[#ff2a85]/35 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono-tech uppercase tracking-widest text-[#ff85bc]">
              <Code2 className="w-4 h-4" />
              Intercepted Python Program
            </span>
            <span className="text-[11px] font-mono-tech text-white/55">Manual Trace Only</span>
          </div>

          <pre className="p-4 rounded-xl bg-[#070312] border border-white/10 text-sm font-mono-tech text-[#00f5d4] overflow-x-auto leading-relaxed">
            <code>{INSIDER_CODE}</code>
          </pre>

          <p className="text-xs text-white/75 leading-relaxed">
            Select <strong className="text-white">exactly one option</strong> that matches the
            output printed by <code className="text-[#ffd166] font-mono-tech">print(x, y)</code>.
            Single submission only — your selection locks once submitted.
          </p>
        </div>

        {/* Right: Option / Output Selection Table */}
        <div className="lg:col-span-6 rounded-2xl bg-black/50 border border-[#ff2a85]/35 overflow-hidden">
          <div className="grid grid-cols-12 px-4 py-3 bg-white/5 border-b border-white/10 text-[11px] font-mono-tech uppercase tracking-widest text-white/60">
            <span className="col-span-4">Option</span>
            <span className="col-span-6">Output</span>
            <span className="col-span-2 text-right">Select</span>
          </div>

          <div className="divide-y divide-white/10">
            {OPTIONS.map((opt) => {
              const active = selected === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={isLocked}
                  onClick={() => {
                    soundEngine.playClick();
                    setError(null);
                    setSelected(opt.key);
                  }}
                  className={`w-full grid grid-cols-12 items-center px-4 py-3.5 text-left transition ${
                    active
                      ? 'bg-[#ff2a85]/20 text-white'
                      : 'hover:bg-white/5 text-white/80'
                  } ${isLocked ? 'cursor-default opacity-85' : 'cursor-pointer'}`}
                >
                  <span className="col-span-4 font-mono-tech font-bold text-base text-[#ff85bc]">
                    Option {opt.key}
                  </span>
                  <span className="col-span-6 font-mono-tech text-base text-[#ffd166]">
                    {opt.output}
                  </span>
                  <span className="col-span-2 flex justify-end">
                    <span
                      className={`w-6 h-6 rounded-full border flex items-center justify-center ${
                        active
                          ? 'bg-[#ff2a85] border-[#ff2a85] text-white'
                          : 'border-white/25 text-transparent'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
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
            <span>Answer Locked — Option {selected || '—'}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="vice-btn-primary px-8 py-3.5 rounded-xl font-display text-2xl tracking-wider text-white cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'LOCKING ANSWER...' : 'SUBMIT & LOCK ANSWER'}
          </button>
        )}
      </div>
    </div>
  );
};
