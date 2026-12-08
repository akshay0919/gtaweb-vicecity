import React, { useState } from 'react';
import { AlertCircle, CheckSquare, Square } from 'lucide-react';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  initialAnswer?: unknown;
  alreadyCompleted: boolean;
  onComplete: (answer: unknown, score?: number) => Promise<void>;
}

interface AuditClaim {
  id: number;
  text: string;
  isHallucination: boolean;
}

const CLAIMS: AuditClaim[] = [
  {
    id: 1,
    text: 'Binary search requires a sorted array and operates in O(log n) worst-case time complexity.',
    isHallucination: false,
  },
  {
    id: 2,
    text: 'In CPython, standard Python lists are implemented as doubly-linked lists, allowing O(1) insertion at index 0.',
    isHallucination: true,
  },
  {
    id: 3,
    text: 'HTTP status code 404 indicates that the server could not find the requested resource.',
    isHallucination: false,
  },
  {
    id: 4,
    text: 'TCP establishes connections using a 2-way handshake that guarantees zero packet loss on Wi-Fi.',
    isHallucination: true,
  },
  {
    id: 5,
    text: 'In SQL databases, a PRIMARY KEY constraint enforces both uniqueness and NOT NULL values.',
    isHallucination: false,
  },
  {
    id: 6,
    text: 'Standard JSON (RFC 8259) natively supports // single-line comments and trailing commas.',
    isHallucination: true,
  },
];

export const Mission8LogicLab: React.FC<MissionProps> = ({
  initialAnswer,
  alreadyCompleted,
  onComplete,
}) => {
  const saved = (initialAnswer as { flaggedIds?: number[] } | null) ?? {};
  const [selected, setSelected] = useState<number[]>(saved.flaggedIds ?? []);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const toggle = (id: number) => {
    soundEngine.playClick();
    setError(null);
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async () => {
    const expected = CLAIMS.filter((c) => c.isHallucination).map((c) => c.id);
    const sortedSel = [...selected].sort((a, b) => a - b);
    const match =
      sortedSel.length === expected.length &&
      sortedSel.every((val, idx) => val === expected[idx]);

    if (!match) {
      soundEngine.playError();
      setError(
        'Not quite! Hint: Exactly 3 statements contain technical AI hallucinations. Re-verify data structures, networking, and JSON specs.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await onComplete({ flaggedIds: sortedSel }, 100);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-black/50 border border-[#9d4edd]/40 p-4 space-y-3">
        <div className="text-xs font-mono-tech uppercase tracking-widest text-[#c77dff]">
          AI-Generated Briefing Transcript — Flag All Hallucinations
        </div>

        <div className="space-y-2.5">
          {CLAIMS.map((claim) => {
            const active = selected.includes(claim.id);
            return (
              <button
                key={claim.id}
                type="button"
                onClick={() => toggle(claim.id)}
                className={`w-full text-left p-3.5 rounded-xl border transition flex items-start gap-3 cursor-pointer ${
                  active
                    ? 'bg-[#ff2a85]/20 border-[#ff2a85] text-white shadow-[0_0_18px_rgba(255,42,133,0.2)]'
                    : 'bg-white/5 border-white/10 text-white/80 hover:bg-white/10'
                }`}
              >
                {active ? (
                  <CheckSquare className="w-5 h-5 text-[#ff2a85] shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-5 h-5 text-white/35 shrink-0 mt-0.5" />
                )}
                <span className="text-sm leading-relaxed">
                  <strong className="font-mono-tech text-[#00f5d4] mr-2">
                    #{claim.id}
                  </strong>
                  {claim.text}
                </span>
              </button>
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

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <span className="text-xs font-mono-tech text-white/60">
          Flagged: {selected.length} statement(s)
        </span>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="vice-btn-primary px-8 py-3.5 rounded-xl font-display text-2xl tracking-wider text-white cursor-pointer disabled:opacity-60"
        >
          {submitting
            ? 'AUDITING...'
            : alreadyCompleted
              ? 'RE-SUBMIT AUDIT'
              : 'PURGE HALLUCINATIONS'}
        </button>
      </div>
    </div>
  );
};
