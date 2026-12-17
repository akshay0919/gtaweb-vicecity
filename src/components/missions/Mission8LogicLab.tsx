import React, { useEffect, useState } from 'react';
import { AlertCircle, GitBranch, HelpCircle, Lock, Terminal, Unlock } from 'lucide-react';
import {
  MISSION8_HINT_CHALLENGE,
  MISSION8_OPTIONAL_HINT,
  validateMission8HintChallenge,
  validateMission8Solution,
} from '../../data/round2AnswerKey';
import { loadMissionDraft, saveMissionDraft } from '../../services/teamService';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  teamId: string;
  initialAnswer?: unknown;
  alreadyCompleted: boolean;
  onComplete: (answer: unknown, score?: number, isCorrect?: boolean) => Promise<void>;
}

interface Mission8Draft {
  hintUnlocked: boolean;
}

export const Mission8LogicLab: React.FC<MissionProps> = ({
  teamId,
  initialAnswer,
  alreadyCompleted,
  onComplete,
}) => {
  const saved = (initialAnswer as { output?: string; hintUsed?: boolean } | null) ?? {};
  const draft = loadMissionDraft<Mission8Draft>(teamId, 'mission8');

  const [output, setOutput] = useState<string>(saved.output ?? '');
  const [hintUnlocked, setHintUnlocked] = useState<boolean>(
    Boolean(saved.hintUsed || draft?.hintUnlocked)
  );
  const [hintInput, setHintInput] = useState('');
  const [hintError, setHintError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    saveMissionDraft(teamId, 'mission8', { hintUnlocked });
  }, [teamId, hintUnlocked]);

  const handleUnlockHint = () => {
    const res = validateMission8HintChallenge(hintInput);
    if (!res.valid) {
      soundEngine.playError();
      setHintError(res.message);
      return;
    }
    soundEngine.playClick();
    setHintError(null);
    setHintUnlocked(true);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    const check = validateMission8Solution(output);
    if (!check.valid) {
      soundEngine.playError();
      setError(check.message);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onComplete({ output: output.trim(), hintUsed: hintUnlocked }, 100, true);
    } catch (err) {
      soundEngine.playError();
      setError(err instanceof Error ? err.message : 'Failed to save submission.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Visual Execution Flowchart Diagram */}
      <div className="lg:col-span-7 rounded-2xl bg-[#f8fafc] border-2 border-[#9d4edd]/60 p-4 sm:p-5 shadow-[0_0_32px_rgba(157,78,221,0.25)]">
        <div className="flex items-center justify-between mb-2 text-xs font-mono-tech text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-slate-800">
            <GitBranch className="w-4 h-4 text-[#7c3aed]" />
            Intercepted Execution Flowchart
          </span>
          <span>Manual Trace Only</span>
        </div>

        <svg
          viewBox="0 0 640 500"
          className="w-full h-auto select-none"
          role="img"
          aria-label="Execution flowchart: START -> i=1, code=0 -> i <= 4? -> Yes: code = code + i * 2 -> i = i + 1 -> loop back; No: Print code -> END"
        >
          <defs>
            <marker
              id="flowArrow"
              markerWidth="10"
              markerHeight="10"
              refX="8"
              refY="3"
              orient="auto"
              markerUnits="strokeWidth"
            >
              <path d="M0,0 L0,6 L9,3 z" fill="#1e293b" />
            </marker>
          </defs>

          <ellipse cx="260" cy="36" rx="70" ry="22" fill="#e2e8f0" stroke="#1e293b" strokeWidth="2.2" />
          <text x="260" y="42" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="700" fontFamily="monospace">
            START
          </text>

          <line x1="260" y1="58" x2="260" y2="88" stroke="#1e293b" strokeWidth="2.2" markerEnd="url(#flowArrow)" />

          <rect x="165" y="92" width="190" height="58" fill="#f1f5f9" stroke="#1e293b" strokeWidth="2.2" />
          <text x="260" y="116" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="600" fontFamily="monospace">
            i = 1
          </text>
          <text x="260" y="138" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="600" fontFamily="monospace">
            code = 0
          </text>

          <line x1="260" y1="150" x2="260" y2="176" stroke="#1e293b" strokeWidth="2.2" markerEnd="url(#flowArrow)" />

          <polygon
            points="260,180 355,225 260,270 165,225"
            fill="#fef3c7"
            stroke="#1e293b"
            strokeWidth="2.2"
          />
          <text x="260" y="231" textAnchor="middle" fill="#0f172a" fontSize="17" fontWeight="700" fontFamily="monospace">
            i ≤ 4?
          </text>

          <text x="276" y="294" fill="#0f172a" fontSize="14" fontWeight="600" fontFamily="sans-serif">
            Yes
          </text>
          <line x1="260" y1="270" x2="260" y2="310" stroke="#1e293b" strokeWidth="2.2" markerEnd="url(#flowArrow)" />

          <rect x="120" y="314" width="280" height="54" fill="#f1f5f9" stroke="#1e293b" strokeWidth="2.2" />
          <text x="260" y="347" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="600" fontFamily="monospace">
            code = code + i × 2
          </text>

          <line x1="260" y1="368" x2="260" y2="412" stroke="#1e293b" strokeWidth="2.2" markerEnd="url(#flowArrow)" />

          <rect x="165" y="416" width="190" height="52" fill="#f1f5f9" stroke="#1e293b" strokeWidth="2.2" />
          <text x="260" y="448" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="600" fontFamily="monospace">
            i = i + 1
          </text>

          <polyline
            points="165,442 54,442 54,225 161,225"
            fill="none"
            stroke="#1e293b"
            strokeWidth="2.2"
            markerEnd="url(#flowArrow)"
          />

          <text x="415" y="212" fill="#0f172a" fontSize="14" fontWeight="600" fontFamily="sans-serif">
            No
          </text>
          <polyline
            points="355,225 520,225 520,310"
            fill="none"
            stroke="#1e293b"
            strokeWidth="2.2"
            markerEnd="url(#flowArrow)"
          />

          <polygon
            points="440,314 615,314 595,368 420,368"
            fill="#dcfce7"
            stroke="#1e293b"
            strokeWidth="2.2"
          />
          <text x="518" y="347" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="700" fontFamily="monospace">
            Print code
          </text>

          <line x1="518" y1="368" x2="518" y2="416" stroke="#1e293b" strokeWidth="2.2" markerEnd="url(#flowArrow)" />

          <ellipse cx="518" cy="442" rx="68" ry="22" fill="#e2e8f0" stroke="#1e293b" strokeWidth="2.2" />
          <text x="518" y="448" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="700" fontFamily="monospace">
            END
          </text>
        </svg>
      </div>

      {/* Right: Output Input & Hint Unlock Problem */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl bg-black/50 border border-[#9d4edd]/40 p-5 space-y-4">
          <span className="inline-flex items-center gap-2 text-xs font-mono-tech uppercase tracking-widest text-[#c77dff]">
            <Terminal className="w-4 h-4" />
            Final Protocol Output
          </span>

          <p className="text-xs text-white/75 leading-relaxed">
            Carefully trace the flowchart and predict the final output. Submit{' '}
            <strong className="text-white">only the number</strong> printed by the final{' '}
            <code className="text-[#00f5d4]">Print code</code> box. Solve manually without running
            code.
          </p>

          <div>
            <label className="block text-xs font-mono-tech uppercase tracking-wider text-white/65 mb-2">
              Printed Number (Final Output)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={output}
              onChange={(e) => {
                setError(null);
                setOutput(e.target.value.replace(/[^\d-]/g, ''));
              }}
              placeholder="Enter printed number..."
              className="w-full px-4 py-3 rounded-xl bg-black/75 border border-white/25 font-mono-tech text-2xl font-bold text-[#ffd166] text-center focus:outline-none focus:border-[#9d4edd]"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full vice-btn-primary py-3.5 rounded-xl font-display text-2xl tracking-wider text-white cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? 'VERIFYING...'
              : alreadyCompleted
                ? 'RE-SUBMIT OUTPUT'
                : 'EXECUTE FINAL PROTOCOL'}
          </button>
        </div>

        {/* Hint Unlock Challenge (No hint shown initially) */}
        <div
          className={`rounded-2xl p-4 border space-y-3 ${
            hintUnlocked
              ? 'bg-emerald-950/20 border-emerald-400/45'
              : 'bg-black/45 border-white/15'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono-tech uppercase tracking-wider text-[#ffd166]">
              <HelpCircle className="w-3.5 h-3.5" />
              {MISSION8_HINT_CHALLENGE.title}
            </span>
            {hintUnlocked ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono-tech text-emerald-300">
                <Unlock className="w-3 h-3" /> Unlocked
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono-tech text-white/50">
                <Lock className="w-3 h-3" /> Locked
              </span>
            )}
          </div>

          {hintUnlocked ? (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-100 leading-relaxed">
              <strong className="text-emerald-300 uppercase font-mono-tech block mb-0.5">
                Unlocked Hint:
              </strong>
              {MISSION8_OPTIONAL_HINT}
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-[11px] text-white/65">
                Solve this mini-problem manually to unlock the hint:
              </p>
              <pre className="p-3 rounded-xl bg-[#070312] border border-white/10 font-mono-tech text-xs text-purple-200 overflow-x-auto leading-relaxed">
                <code>{MISSION8_HINT_CHALLENGE.code}</code>
              </pre>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={hintInput}
                  onChange={(e) => {
                    setHintError(null);
                    setHintInput(e.target.value);
                  }}
                  placeholder="Predicted output..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-black/70 border border-white/20 text-white font-mono-tech text-xs focus:outline-none focus:border-[#9d4edd]"
                />
                <button
                  type="button"
                  onClick={handleUnlockHint}
                  className="px-3.5 py-2 rounded-xl bg-[#9d4edd]/25 hover:bg-[#9d4edd]/35 border border-[#c77dff]/45 text-xs font-mono-tech font-bold text-[#e0b3ff] cursor-pointer"
                >
                  Unlock Hint
                </button>
              </div>
              {hintError && <p className="text-xs text-rose-300">{hintError}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
