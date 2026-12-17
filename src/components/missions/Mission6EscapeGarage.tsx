import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  Lock,
  Play,
  RotateCcw,
  Terminal,
  Unlock,
} from 'lucide-react';
import {
  evaluateMission6SpeedRun,
  MISSION6_HINTS,
  type SpeedRunTestSummary,
  validateMission6HintChallenge,
} from '../../data/round2AnswerKey';
import { loadMissionDraft, saveMissionDraft } from '../../services/teamService';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  teamId: string;
  initialAnswer?: unknown;
  alreadyCompleted: boolean;
  onComplete: (answer: unknown, score?: number, isCorrect?: boolean) => Promise<void>;
}

const STARTER_CODE = `def speedRun(arr):
    # Write your code here
    `;

interface Mission6Draft {
  code: string;
  hint1Input: string;
  hint2Input: string;
  unlockedHints: { hint1?: string; hint2?: string };
}

export const Mission6EscapeGarage: React.FC<MissionProps> = ({
  teamId,
  initialAnswer,
  alreadyCompleted,
  onComplete,
}) => {
  const saved =
    (initialAnswer as {
      code?: string;
      hintsUnlocked?: string[];
    } | null) ?? {};

  const draft = loadMissionDraft<Mission6Draft>(teamId, 'mission6');

  const [code, setCode] = useState<string>(saved.code ?? draft?.code ?? STARTER_CODE);
  const [hint1Input, setHint1Input] = useState<string>(draft?.hint1Input ?? '');
  const [hint2Input, setHint2Input] = useState<string>(draft?.hint2Input ?? '');
  const [unlockedHints, setUnlockedHints] = useState<{ hint1?: string; hint2?: string }>(() => ({
    hint1:
      draft?.unlockedHints?.hint1 ??
      (saved.hintsUnlocked?.includes('hint1') ? MISSION6_HINTS.hint1.hintText : undefined),
    hint2:
      draft?.unlockedHints?.hint2 ??
      (saved.hintsUnlocked?.includes('hint2') ? MISSION6_HINTS.hint2.hintText : undefined),
  }));
  const [hintErrors, setHintErrors] = useState<{ hint1?: string; hint2?: string }>({});
  const [testSummary, setTestSummary] = useState<SpeedRunTestSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    saveMissionDraft(teamId, 'mission6', {
      code,
      hint1Input,
      hint2Input,
      unlockedHints,
    });
  }, [teamId, code, hint1Input, hint2Input, unlockedHints]);

  const handleRunExamples = () => {
    const res = evaluateMission6SpeedRun(code, false);
    setTestSummary(res);
    setError(null);
    if (res.passed) {
      soundEngine.playClick();
    } else {
      soundEngine.playError();
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    const start = target.selectionStart;
    const end = target.selectionEnd;
    const value = target.value;

    if (e.key === 'Enter') {
      e.preventDefault();
      const before = value.slice(0, start);
      const after = value.slice(end);
      const lastNewline = before.lastIndexOf('\n');
      const currentLine = before.slice(lastNewline + 1);
      const indentMatch = currentLine.match(/^[ \t]*/);
      const baseIndent = indentMatch ? indentMatch[0] : '';
      const lineNoComment = currentLine.replace(/#.*$/, '').trimEnd();
      const nextIndent = lineNoComment.endsWith(':') ? `${baseIndent}    ` : baseIndent;
      const nextPos = start + 1 + nextIndent.length;

      setError(null);
      setCode(`${before}\n${nextIndent}${after}`);
      requestAnimationFrame(() => {
        target.selectionStart = nextPos;
        target.selectionEnd = nextPos;
      });
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      setError(null);
      if (e.shiftKey) {
        const lineStart = value.lastIndexOf('\n', start - 1) + 1;
        const match = value.slice(lineStart).match(/^ {1,4}/);
        if (match) {
          const removeLen = match[0].length;
          const nextPos = Math.max(lineStart, start - removeLen);
          setCode(value.slice(0, lineStart) + value.slice(lineStart + removeLen));
          requestAnimationFrame(() => {
            target.selectionStart = nextPos;
            target.selectionEnd = nextPos;
          });
        }
        return;
      }
      const nextPos = start + 4;
      setCode(`${value.slice(0, start)}    ${value.slice(end)}`);
      requestAnimationFrame(() => {
        target.selectionStart = nextPos;
        target.selectionEnd = nextPos;
      });
    }
  };

  const handleUnlockHint = (key: 'hint1' | 'hint2') => {
    const val = key === 'hint1' ? hint1Input : hint2Input;
    const res = validateMission6HintChallenge(key, val);
    if (!res.valid || !res.hintText) {
      soundEngine.playError();
      setHintErrors((prev) => ({ ...prev, [key]: res.message }));
      return;
    }

    soundEngine.playClick();
    setHintErrors((prev) => ({ ...prev, [key]: undefined }));
    setUnlockedHints((prev) => ({ ...prev, [key]: res.hintText }));
  };

  const handleSubmit = async () => {
    if (submitting) return;
    const res = evaluateMission6SpeedRun(code, true);
    setTestSummary(res);

    if (!res.passed) {
      soundEngine.playError();
      setError(res.message);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const hintList = [
        unlockedHints.hint1 ? 'hint1' : null,
        unlockedHints.hint2 ? 'hint2' : null,
      ].filter(Boolean);
      await onComplete(
        {
          code: code.trim(),
          testsPassed: `3/3 examples + ${res.hiddenPassedCount}/${res.hiddenTotalCount} hidden`,
          hintsUnlocked: hintList,
        },
        100,
        true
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
        {/* Left: Examples Table & Constraints */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-black/50 border border-[#ff7b00]/40 overflow-hidden">
            <div className="grid grid-cols-12 px-4 py-2.5 bg-white/5 border-b border-white/10 text-[11px] font-mono-tech uppercase tracking-wider text-white/60">
              <span className="col-span-8">Example input</span>
              <span className="col-span-4 text-right">Expected output</span>
            </div>
            <div className="divide-y divide-white/10 font-mono-tech text-xs">
              <div className="grid grid-cols-12 px-4 py-2.5 text-white/90">
                <span className="col-span-8 text-[#00f5d4]">[1, 1, 0, 1, 1, 1, 0, 1]</span>
                <span className="col-span-4 text-right font-bold text-[#ffd166]">3</span>
              </div>
              <div className="grid grid-cols-12 px-4 py-2.5 text-white/90">
                <span className="col-span-8 text-[#00f5d4]">[1, 1, 1, 1, 0, 1]</span>
                <span className="col-span-4 text-right font-bold text-[#ffd166]">4</span>
              </div>
              <div className="grid grid-cols-12 px-4 py-2.5 text-white/90">
                <span className="col-span-8 text-[#00f5d4]">[0, 0, 0]</span>
                <span className="col-span-4 text-right font-bold text-[#ffd166]">0</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-black/50 border border-white/15 p-4 text-xs text-white/80 space-y-1.5 leading-relaxed">
            <div className="font-mono-tech uppercase tracking-widest text-[#ffb366]">
              Constraints &amp; Rules
            </div>
            <p>
              • <code className="text-[#00f5d4]">1 ≤ len(arr) ≤ 10,000</code>; each element is{' '}
              <code className="text-[#00f5d4]">0</code> or <code className="text-[#00f5d4]">1</code>.
            </p>
            <p>
              • Expected time complexity: <code className="text-[#ffd166]">O(N)</code>.
            </p>
            <p>
              • <strong>Return</strong> an integer, not a printed message.
            </p>
          </div>
        </div>

        {/* Right: Python 3 Editor & Runner */}
        <div className="lg:col-span-7 rounded-2xl bg-[#070312] border border-[#ff7b00]/45 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tech">
            <span className="flex items-center gap-2 text-[#ffb366]">
              <Terminal className="w-4 h-4" />
              speed_run.py (Python 3)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setError(null);
                  setTestSummary(null);
                  setCode(STARTER_CODE);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white/80 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
              <button
                type="button"
                onClick={handleRunExamples}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00f5d4]/20 border border-[#00f5d4]/50 text-[#00f5d4] hover:bg-[#00f5d4]/30 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" /> Run Examples
              </button>
            </div>
          </div>

          <textarea
            value={code}
            onKeyDown={handleEditorKeyDown}
            onChange={(e) => {
              setError(null);
              setCode(e.target.value);
            }}
            rows={10}
            spellCheck={false}
            className="w-full p-4 rounded-xl bg-black/75 border border-white/15 font-mono-tech text-sm text-emerald-300 focus:outline-none focus:border-[#ff7b00] leading-relaxed"
          />

          {testSummary && (
            <div className="space-y-2">
              {testSummary.exampleResults.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {testSummary.exampleResults.map((r, i) => (
                    <div
                      key={i}
                      className={`p-2.5 rounded-xl border text-[11px] font-mono-tech ${
                        r.ok
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                          : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                      }`}
                    >
                      <div className="truncate text-white/75">{r.inputLabel}</div>
                      <div className="mt-1">
                        Expected: <strong>{r.expected}</strong> • Got: <strong>{r.actual}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-mono-tech ${
                  testSummary.passed
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                }`}
              >
                {testSummary.message}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Two Optional Independent Hint-Unlock Challenges */}
      <div className="rounded-2xl bg-black/45 border border-white/15 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-widest text-[#00f5d4]">
            <HelpCircle className="w-4 h-4" />
            <span>Hint Unlock Challenges (Solve to Reveal Hint)</span>
          </div>
          <span className="text-[11px] text-white/55">
            Solve without executing hint code • No progress penalty
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(['hint1', 'hint2'] as const).map((key) => {
            const spec = MISSION6_HINTS[key];
            const unlockedText = unlockedHints[key];
            const hintErr = hintErrors[key];
            const val = key === 'hint1' ? hint1Input : hint2Input;

            return (
              <div
                key={key}
                className={`rounded-2xl p-4 border space-y-3 ${
                  unlockedText
                    ? 'bg-emerald-950/20 border-emerald-400/45'
                    : 'bg-[#070312] border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono-tech font-bold text-[#ffd166]">
                    {spec.title} ({spec.difficulty})
                  </span>
                  {unlockedText ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono-tech text-emerald-300">
                      <Unlock className="w-3 h-3" /> Unlocked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono-tech text-white/50">
                      <Lock className="w-3 h-3" /> Locked
                    </span>
                  )}
                </div>

                <pre className="p-3 rounded-xl bg-black/70 border border-white/10 font-mono-tech text-xs text-cyan-200 overflow-x-auto leading-relaxed">
                  <code>{spec.code}</code>
                </pre>

                {unlockedText ? (
                  <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-100 leading-relaxed">
                    <strong className="text-emerald-300 uppercase font-mono-tech block mb-0.5">
                      Unlocked Hint:
                    </strong>
                    {unlockedText}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={val}
                        onChange={(e) => {
                          setHintErrors((prev) => ({ ...prev, [key]: undefined }));
                          if (key === 'hint1') setHint1Input(e.target.value);
                          else setHint2Input(e.target.value);
                        }}
                        placeholder="Predicted exact output..."
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-black/70 border border-white/20 text-white font-mono-tech text-xs focus:outline-none focus:border-[#00f5d4]"
                      />
                      <button
                        type="button"
                        onClick={() => handleUnlockHint(key)}
                        className="px-3.5 py-2 rounded-xl bg-[#00f5d4]/20 hover:bg-[#00f5d4]/30 border border-[#00f5d4]/45 text-xs font-mono-tech font-bold text-[#00f5d4] cursor-pointer"
                      >
                        Unlock Hint
                      </button>
                    </div>
                    {hintErr && <p className="text-xs text-rose-300">{hintErr}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="vice-btn-primary px-8 py-3.5 rounded-xl font-display text-2xl tracking-wider text-white cursor-pointer disabled:opacity-60 flex items-center gap-2"
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>
            {submitting
              ? 'VERIFYING...'
              : alreadyCompleted
                ? 'RE-SUBMIT SOLUTION'
                : 'SUBMIT SPEED RUN'}
          </span>
        </button>
      </div>
    </div>
  );
};
