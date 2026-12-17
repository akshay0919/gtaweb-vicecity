import React, { useState } from 'react';
import { AlertCircle, GitBranch, HelpCircle, Terminal } from 'lucide-react';
import {
  MISSION8_OPTIONAL_HINT,
  validateMission8Solution,
} from '../../data/round2AnswerKey';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  initialAnswer?: unknown;
  alreadyCompleted: boolean;
  onComplete: (answer: unknown, score?: number) => Promise<void>;
}

export const Mission8LogicLab: React.FC<MissionProps> = ({
  initialAnswer,
  alreadyCompleted,
  onComplete,
}) => {
  const saved = (initialAnswer as { output?: string; hintUsed?: boolean } | null) ?? {};
  const [output, setOutput] = useState<string>(saved.output ?? '');
  const [showHint, setShowHint] = useState<boolean>(Boolean(saved.hintUsed));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const check = validateMission8Solution(output);
    if (!check.valid) {
      soundEngine.playError();
      setError(check.message);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onComplete({ output: output.trim(), hintUsed: showHint }, 100);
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

          {/* START Oval */}
          <ellipse cx="260" cy="36" rx="70" ry="22" fill="#e2e8f0" stroke="#1e293b" strokeWidth="2.2" />
          <text x="260" y="42" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="700" fontFamily="monospace">
            START
          </text>

          {/* Arrow START -> Init */}
          <line x1="260" y1="58" x2="260" y2="88" stroke="#1e293b" strokeWidth="2.2" markerEnd="url(#flowArrow)" />

          {/* Init Rectangle */}
          <rect x="165" y="92" width="190" height="58" fill="#f1f5f9" stroke="#1e293b" strokeWidth="2.2" />
          <text x="260" y="116" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="600" fontFamily="monospace">
            i = 1
          </text>
          <text x="260" y="138" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="600" fontFamily="monospace">
            code = 0
          </text>

          {/* Arrow Init -> Decision */}
          <line x1="260" y1="150" x2="260" y2="176" stroke="#1e293b" strokeWidth="2.2" markerEnd="url(#flowArrow)" />

          {/* Decision Diamond: i <= 4? */}
          <polygon
            points="260,180 355,225 260,270 165,225"
            fill="#fef3c7"
            stroke="#1e293b"
            strokeWidth="2.2"
          />
          <text x="260" y="231" textAnchor="middle" fill="#0f172a" fontSize="17" fontWeight="700" fontFamily="monospace">
            i ≤ 4?
          </text>

          {/* Yes Label & Arrow down */}
          <text x="276" y="294" fill="#0f172a" fontSize="14" fontWeight="600" fontFamily="sans-serif">
            Yes
          </text>
          <line x1="260" y1="270" x2="260" y2="310" stroke="#1e293b" strokeWidth="2.2" markerEnd="url(#flowArrow)" />

          {/* Update code Rectangle */}
          <rect x="120" y="314" width="280" height="54" fill="#f1f5f9" stroke="#1e293b" strokeWidth="2.2" />
          <text x="260" y="347" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="600" fontFamily="monospace">
            code = code + i × 2
          </text>

          {/* Arrow Update code -> Increment i */}
          <line x1="260" y1="368" x2="260" y2="412" stroke="#1e293b" strokeWidth="2.2" markerEnd="url(#flowArrow)" />

          {/* Increment i Rectangle */}
          <rect x="165" y="416" width="190" height="52" fill="#f1f5f9" stroke="#1e293b" strokeWidth="2.2" />
          <text x="260" y="448" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="600" fontFamily="monospace">
            i = i + 1
          </text>

          {/* Loop back arrow from left side of i = i + 1 back to left point of diamond */}
          <polyline
            points="165,442 54,442 54,225 161,225"
            fill="none"
            stroke="#1e293b"
            strokeWidth="2.2"
            markerEnd="url(#flowArrow)"
          />

          {/* No Branch right & down to Print code */}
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

          {/* Parallelogram: Print code */}
          <polygon
            points="440,314 615,314 595,368 420,368"
            fill="#dcfce7"
            stroke="#1e293b"
            strokeWidth="2.2"
          />
          <text x="518" y="347" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="700" fontFamily="monospace">
            Print code
          </text>

          {/* Arrow Print code -> END */}
          <line x1="518" y1="368" x2="518" y2="416" stroke="#1e293b" strokeWidth="2.2" markerEnd="url(#flowArrow)" />

          {/* END Oval */}
          <ellipse cx="518" cy="442" rx="68" ry="22" fill="#e2e8f0" stroke="#1e293b" strokeWidth="2.2" />
          <text x="518" y="448" textAnchor="middle" fill="#0f172a" fontSize="16" fontWeight="700" fontFamily="monospace">
            END
          </text>
        </svg>
      </div>

      {/* Right: Output Input & Optional Hint */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl bg-black/50 border border-[#9d4edd]/40 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-mono-tech uppercase tracking-widest text-[#c77dff]">
              <Terminal className="w-4 h-4" />
              Final Protocol Output
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowHint((h) => !h);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#9d4edd]/20 border border-[#c77dff]/45 text-xs text-[#e0b3ff] cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{showHint ? 'Hide Hint' : 'Request Optional Hint'}</span>
            </button>
          </div>

          <p className="text-xs text-white/75 leading-relaxed">
            Carefully trace the flowchart and predict the final output. Submit{' '}
            <strong className="text-white">only the number</strong> printed by the final{' '}
            <code className="text-[#00f5d4]">Print code</code> box. Solve manually without running
            code.
          </p>

          {showHint && (
            <div className="p-3.5 rounded-xl bg-[#9d4edd]/15 border border-[#c77dff]/45 text-xs text-purple-100">
              <strong className="uppercase font-mono-tech text-[#d8b4fe] block mb-0.5">
                Authorised Optional Hint:
              </strong>
              {MISSION8_OPTIONAL_HINT}
            </div>
          )}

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
      </div>
    </div>
  );
};
