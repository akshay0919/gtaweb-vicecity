import React, { useState } from 'react';
import { AlertCircle, HelpCircle } from 'lucide-react';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  initialAnswer?: unknown;
  alreadyCompleted: boolean;
  onComplete: (answer: unknown, score?: number) => Promise<void>;
}

const SIGNALS = [
  {
    id: 'binary',
    type: 'Binary (8-bit ASCII)',
    cipher: '01010110 01001001 01000011 01000101',
    answer: 'VICE',
    hint: '65=A, 66=B ... 86=V, 73=I, 67=C, 69=E',
  },
  {
    id: 'ascii',
    type: 'ASCII Decimal',
    cipher: '67  73  84  89',
    answer: 'CITY',
    hint: 'Convert each decimal number to its uppercase ASCII letter.',
  },
  {
    id: 'morse',
    type: 'Morse Code',
    cipher: '....  .  ..  ...  -',
    answer: 'HEIST',
    hint: '.... = H | . = E | .. = I | ... = S | - = T',
  },
  {
    id: 'caesar',
    type: 'Caesar Cipher (Shift +3)',
    cipher: 'YDXOW',
    answer: 'VAULT',
    hint: 'Shift each letter backward by 3 in the alphabet (Y -> V).',
  },
] as const;

export const Mission7RadioTower: React.FC<MissionProps> = ({
  initialAnswer,
  alreadyCompleted,
  onComplete,
}) => {
  const saved = (initialAnswer as Record<string, string> | null) ?? {};
  const [inputs, setInputs] = useState<Record<string, string>>({
    binary: saved.binary ?? '',
    ascii: saved.ascii ?? '',
    morse: saved.morse ?? '',
    caesar: saved.caesar ?? '',
  });
  const [showHints, setShowHints] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const wrong = SIGNALS.filter(
      (s) => inputs[s.id].trim().toUpperCase() !== s.answer
    );
    if (wrong.length > 0) {
      soundEngine.playError();
      setError(
        `Decoded output mismatch in: ${wrong.map((w) => w.type).join(', ')}. Check capitalization/spelling and retry.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const normalized = Object.fromEntries(
        Object.entries(inputs).map(([k, v]) => [k, v.trim().toUpperCase()])
      );
      await onComplete(normalized, 100);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-xs text-white/70">
          Decode all 4 intercepted frequencies into uppercase English words.
        </p>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setShowHints((s) => !s);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00f5d4]/15 border border-[#00f5d4]/40 text-xs text-[#00f5d4] cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>{showHints ? 'Hide Decoder Key' : 'Show Decoder Hints'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SIGNALS.map((sig) => (
          <div
            key={sig.id}
            className="rounded-2xl bg-black/50 border border-[#00f5d4]/30 p-4 space-y-3"
          >
            <div className="text-[11px] font-mono-tech uppercase tracking-widest text-[#00f5d4]">
              {sig.type}
            </div>
            <div className="p-3 rounded-xl bg-[#070312] border border-white/10 font-mono-tech text-sm sm:text-base text-[#ffd166] tracking-wider break-all">
              {sig.cipher}
            </div>

            {showHints && (
              <p className="text-xs text-white/60 font-mono-tech">{sig.hint}</p>
            )}

            <input
              type="text"
              value={inputs[sig.id]}
              onChange={(e) => {
                setError(null);
                setInputs((prev) => ({ ...prev, [sig.id]: e.target.value }));
              }}
              placeholder="Decoded word..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-white/20 text-white font-mono-tech uppercase focus:outline-none focus:border-[#00f5d4]"
            />
          </div>
        ))}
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
          className="vice-btn-cyan px-8 py-3.5 rounded-xl font-display text-2xl tracking-wider cursor-pointer disabled:opacity-60"
        >
          {submitting ? 'TRANSMITTING...' : alreadyCompleted ? 'RE-SUBMIT SIGNAL' : 'BROADCAST PASSCODE'}
        </button>
      </div>
    </div>
  );
};
