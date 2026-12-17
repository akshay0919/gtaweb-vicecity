import React, { useEffect, useState } from 'react';
import { AlertCircle, HelpCircle, KeyRound, Lock, ShieldCheck, Unlock } from 'lucide-react';
import {
  MISSION7_HINT_CHALLENGE,
  MISSION7_OPTIONAL_HINT,
  validateMission7HintChallenge,
  validateMission7Solution,
} from '../../data/round2AnswerKey';
import { loadMissionDraft, saveMissionDraft } from '../../services/teamService';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  teamId: string;
  initialAnswer?: unknown;
  alreadyCompleted: boolean;
  onComplete: (answer: unknown, score?: number, isCorrect?: boolean) => Promise<void>;
}

type EvidenceIconType = 'laptop' | 'cloud' | 'lock' | 'floppy' | 'gear';

// Exact 4x4 grid coordinates from Mission 07 evidence snapshot
const EVIDENCE_GRID: EvidenceIconType[][] = [
  ['laptop', 'cloud', 'lock', 'floppy'],
  ['cloud', 'laptop', 'gear', 'laptop'],
  ['floppy', 'cloud', 'laptop', 'lock'],
  ['laptop', 'floppy', 'cloud', 'gear'],
];

const SEQUENCE_ORDER: EvidenceIconType[] = ['laptop', 'cloud', 'lock', 'floppy'];

const EvidenceIconSvg: React.FC<{ type: EvidenceIconType; sizeClass?: string }> = ({
  type,
  sizeClass = 'w-11 h-11 sm:w-12 sm:h-12',
}) => {
  switch (type) {
    case 'laptop':
      return (
        <svg viewBox="0 0 64 64" className={sizeClass} aria-label="Laptop">
          <rect x="11" y="12" width="42" height="29" rx="3" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" />
          <rect x="14" y="15" width="36" height="23" rx="1.5" fill="#2563eb" />
          <path d="M5,42 L59,42 L62,50 L2,50 Z" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.8" />
          <rect x="24" y="45" width="16" height="2.5" rx="1" fill="#475569" />
        </svg>
      );
    case 'cloud':
      return (
        <svg viewBox="0 0 64 64" className={sizeClass} aria-label="Cloud">
          <defs>
            <linearGradient id="cloudGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>
          <path
            d="M19,48 H47 C53,48 57,43.5 57,38 C57,33 53.5,28.8 48.5,28 C47.3,20.5 40.8,15 33,15 C26.2,15 20.4,19.3 18.2,25.5 C12.4,26.2 8,31.2 8,37.2 C8,43.2 12.8,48 19,48 Z"
            fill="url(#cloudGrad)"
            stroke="#94a3b8"
            strokeWidth="1.8"
          />
        </svg>
      );
    case 'lock':
      return (
        <svg viewBox="0 0 64 64" className={sizeClass} aria-label="Padlock">
          <path
            d="M21,28 V21 C21,14.5 25.8,10 32,10 C38.2,10 43,14.5 43,21 V28"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <rect x="15" y="27" width="34" height="27" rx="5" fill="#f59e0b" stroke="#b45309" strokeWidth="2" />
          <circle cx="32" cy="38.5" r="3.6" fill="#1e293b" />
          <path d="M30,40 L34,40 L35.2,48 L28.8,48 Z" fill="#1e293b" />
        </svg>
      );
    case 'floppy':
      return (
        <svg viewBox="0 0 64 64" className={sizeClass} aria-label="Floppy Disk">
          <path
            d="M11,10 H47 L54,17 V53 C54,54.5 52.8,56 51,56 H13 C11.2,56 10,54.5 10,53 V13 C10,11.2 11,10 11,10 Z"
            fill="#2563eb"
            stroke="#1e40af"
            strokeWidth="2"
          />
          <rect x="18" y="10" width="24" height="15" rx="1.5" fill="#e2e8f0" />
          <rect x="33" y="13" width="6" height="9" rx="1" fill="#475569" />
          <rect x="17" y="34" width="30" height="18" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="21" y1="40" x2="43" y2="40" stroke="#94a3b8" strokeWidth="2" />
          <line x1="21" y1="45" x2="39" y2="45" stroke="#94a3b8" strokeWidth="2" />
        </svg>
      );
    case 'gear':
      return (
        <svg viewBox="0 0 64 64" className={sizeClass} aria-label="Gear">
          <path
            d="M28,8 H36 L38,14.5 C39.8,15 41.5,15.8 43,16.8 L49,13.5 L54.5,19 L51.2,25 C52.2,26.5 53,28.2 53.5,30 L60,32 V40 L53.5,42 C53,43.8 52.2,45.5 51.2,47 L54.5,53 L49,58.5 L43,55.2 C41.5,56.2 39.8,57 38,57.5 L36,64 H28 L26,57.5 C24.2,57 22.5,56.2 21,55.2 L15,58.5 L9.5,53 L12.8,47 C11.8,45.5 11,43.8 10.5,42 L4,40 V32 L10.5,30 C11,28.2 11.8,26.5 12.8,25 L9.5,19 L15,13.5 L21,16.8 C22.5,15.8 24.2,15 26,14.5 Z"
            transform="scale(0.88) translate(4.5, -2)"
            fill="#cbd5e1"
            stroke="#64748b"
            strokeWidth="2"
          />
          <circle cx="32" cy="34" r="9.5" fill="#0f172a" stroke="#64748b" strokeWidth="2.5" />
        </svg>
      );
  }
};

interface Mission7Draft {
  hintUnlocked: boolean;
}

export const Mission7RadioTower: React.FC<MissionProps> = ({
  teamId,
  initialAnswer,
  alreadyCompleted,
  onComplete,
}) => {
  const saved = (initialAnswer as { passcode?: string; hintUsed?: boolean } | null) ?? {};
  const draft = loadMissionDraft<Mission7Draft>(teamId, 'mission7');

  const [passcode, setPasscode] = useState<string>(saved.passcode ?? '');
  const [hintUnlocked, setHintUnlocked] = useState<boolean>(
    Boolean(saved.hintUsed || draft?.hintUnlocked)
  );
  const [hintInput, setHintInput] = useState('');
  const [hintError, setHintError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    saveMissionDraft(teamId, 'mission7', { hintUnlocked });
  }, [teamId, hintUnlocked]);

  const handleUnlockHint = () => {
    const res = validateMission7HintChallenge(hintInput);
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
    const check = validateMission7Solution(passcode);
    if (!check.valid) {
      soundEngine.playError();
      setError(check.message);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onComplete({ passcode: passcode.trim(), hintUsed: hintUnlocked }, 100, true);
    } catch (err) {
      soundEngine.playError();
      setError(err instanceof Error ? err.message : 'Failed to save submission.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Intercepted Evidence Image */}
      <div className="lg:col-span-7 rounded-3xl overflow-hidden border-2 border-[#00f5d4]/60 bg-gradient-to-br from-[#2b0938] via-[#130829] to-[#081b33] p-4 sm:p-5 shadow-[0_0_40px_rgba(0,245,212,0.2)] space-y-4">
        <div className="text-center space-y-1">
          <div className="inline-block px-4 py-1 rounded-full bg-[#ff2a85]/25 border border-[#ff2a85]/70 text-xs font-mono-tech font-bold tracking-[0.22em] text-[#ff85bc] uppercase">
            MISSION 07
          </div>
          <h4 className="font-display text-3xl sm:text-4xl tracking-[0.14em] text-[#00f5d4] drop-shadow-[0_0_12px_rgba(0,245,212,0.5)]">
            THE HIDDEN EVIDENCE
          </h4>
        </div>

        <div className="rounded-2xl border-2 border-[#00f5d4]/50 bg-[#050819]/85 overflow-hidden">
          <div className="grid grid-cols-4 divide-x divide-y divide-[#00f5d4]/30">
            {EVIDENCE_GRID.flat().map((icon, idx) => (
              <div
                key={idx}
                className="aspect-square flex items-center justify-center p-2.5 sm:p-3.5 bg-gradient-to-b from-white/[0.03] to-transparent"
              >
                <EvidenceIconSvg type={icon} />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border-2 border-[#ff2a85]/55 bg-[#080418]/90 px-4 py-3 text-center space-y-2">
          <div className="text-[11px] font-mono-tech font-bold uppercase tracking-[0.22em] text-[#00f5d4]">
            ACCESS CODE SEQUENCE
          </div>
          <div className="flex items-center justify-center gap-2 sm:gap-4 flex-wrap">
            {SEQUENCE_ORDER.map((icon, idx) => (
              <React.Fragment key={icon}>
                <div className="p-1.5 rounded-xl bg-white/5 border border-white/10">
                  <EvidenceIconSvg type={icon} sizeClass="w-8 h-8 sm:w-10 sm:h-10" />
                </div>
                {idx < SEQUENCE_ORDER.length - 1 && (
                  <span className="font-mono-tech text-xl font-bold text-[#00f5d4]">→</span>
                )}
              </React.Fragment>
            ))}
          </div>
          <div className="text-[10px] font-mono-tech uppercase tracking-[0.22em] text-white/75 pt-0.5">
            DECODE THE FOUR-DIGIT ACCESS CODE
          </div>
        </div>
      </div>

      {/* Right: Submission & Hint Unlock Problem */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl bg-black/50 border border-[#00f5d4]/30 p-5 space-y-4">
          <span className="inline-flex items-center gap-2 text-xs font-mono-tech uppercase tracking-widest text-[#00f5d4]">
            <ShieldCheck className="w-4 h-4" />
            Evidence Decoder
          </span>

          <p className="text-xs text-white/75 leading-relaxed">
            Examine the intercepted evidence grid and decode the four-digit security passcode
            using the displayed sequence. The access code sequence is a guide, not additional
            evidence. Submit the four digits only.
          </p>

          <div>
            <label className="block text-xs font-mono-tech uppercase tracking-wider text-white/65 mb-2">
              4-Digit Access Code
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#ffd166] absolute left-3.5 top-4" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={passcode}
                onChange={(e) => {
                  setError(null);
                  setPasscode(e.target.value.replace(/\D/g, '').slice(0, 4));
                }}
                placeholder="_ _ _ _"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-black/75 border border-white/25 font-mono-tech text-2xl font-bold tracking-[0.45em] text-[#ffd166] text-center focus:outline-none focus:border-[#00f5d4]"
              />
            </div>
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
            className="w-full vice-btn-cyan py-3.5 rounded-xl font-display text-2xl tracking-wider cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? 'VERIFYING...'
              : alreadyCompleted
                ? 'RE-SUBMIT CODE'
                : 'UNLOCK TRANSMISSION'}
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
              {MISSION7_HINT_CHALLENGE.title}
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
              {MISSION7_OPTIONAL_HINT}
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-[11px] text-white/65">
                Solve this mini-problem manually to unlock the hint:
              </p>
              <pre className="p-3 rounded-xl bg-[#070312] border border-white/10 font-mono-tech text-xs text-cyan-200 overflow-x-auto leading-relaxed">
                <code>{MISSION7_HINT_CHALLENGE.code}</code>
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
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-black/70 border border-white/20 text-white font-mono-tech text-xs focus:outline-none focus:border-[#00f5d4]"
                />
                <button
                  type="button"
                  onClick={handleUnlockHint}
                  className="px-3.5 py-2 rounded-xl bg-[#00f5d4]/20 hover:bg-[#00f5d4]/30 border border-[#00f5d4]/45 text-xs font-mono-tech font-bold text-[#00f5d4] cursor-pointer"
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
