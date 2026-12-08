import React, { useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  initialAnswer?: unknown;
  alreadyCompleted: boolean;
  onComplete: (answer: unknown, score?: number) => Promise<void>;
}

interface DebugChallenge {
  id: 'py' | 'java' | 'c';
  language: string;
  code: string;
  question: string;
  options: { key: string; label: string }[];
  correct: string;
}

const CHALLENGES: DebugChallenge[] = [
  {
    id: 'py',
    language: 'Python 3',
    code: `def calc_vault_sum(n):
    total = 0
    for i in range(1, n):
        total += i
    return total

# Expected calc_vault_sum(5) -> 15 (1+2+3+4+5)`,
    question: 'Why does calc_vault_sum(5) return 10 instead of 15?',
    options: [
      { key: 'A', label: 'total should start at 1 instead of 0' },
      { key: 'B', label: 'range(1, n) excludes n; it must be range(1, n + 1)' },
      { key: 'C', label: '+= operator cannot be used inside a for loop' },
    ],
    correct: 'B',
  },
  {
    id: 'java',
    language: 'Java',
    code: `String badge = new String("VICE");
if (badge == "VICE") {
    System.out.println("ACCESS GRANTED");
} else {
    System.out.println("DENIED");
}`,
    question: 'Why does this Java check print "DENIED" even though badge holds "VICE"?',
    options: [
      { key: 'A', label: 'String variables cannot be declared with new String()' },
      { key: 'B', label: 'System.out.println requires single quotes' },
      { key: 'C', label: '== compares object references; use badge.equals("VICE")' },
    ],
    correct: 'C',
  },
  {
    id: 'c',
    language: 'C',
    code: `#include <stdio.h>
int main() {
    int code = 7;
    if (code = 10) {
        printf("UNLOCKED");
    }
    return 0;
}`,
    question: 'What is the bug inside the if condition in C?',
    options: [
      { key: 'A', label: 'Uses assignment (=) instead of equality comparison (==)' },
      { key: 'B', label: 'int main() cannot return 0 in C' },
      { key: 'C', label: 'printf needs &code to print strings' },
    ],
    correct: 'A',
  },
];

export const Mission1PoliceHQ: React.FC<MissionProps> = ({
  initialAnswer,
  alreadyCompleted,
  onComplete,
}) => {
  const saved = (initialAnswer as Record<string, string> | null) ?? {};
  const [answers, setAnswers] = useState<Record<string, string>>({
    py: saved.py ?? '',
    java: saved.java ?? '',
    c: saved.c ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSelect = (id: string, key: string) => {
    soundEngine.playClick();
    setError(null);
    setAnswers((prev) => ({ ...prev, [id]: key }));
  };

  const handleSubmit = async () => {
    if (!answers.py || !answers.java || !answers.c) {
      soundEngine.playError();
      setError('Please answer all 3 debugging checks before submitting.');
      return;
    }

    const wrong = CHALLENGES.filter((ch) => answers[ch.id] !== ch.correct);
    if (wrong.length > 0) {
      soundEngine.playError();
      setError(
        `${wrong.length} snippet(s) still have the wrong diagnosis (${wrong
          .map((w) => w.language)
          .join(', ')}). Inspect the code carefully and retry!`
      );
      return;
    }

    setSubmitting(true);
    try {
      await onComplete(answers, 100);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {CHALLENGES.map((ch) => (
          <div
            key={ch.id}
            className="rounded-2xl bg-black/50 border border-[#00f5d4]/25 p-4 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono-tech font-bold bg-[#00f5d4]/15 text-[#00f5d4] border border-[#00f5d4]/35">
                  {ch.language}
                </span>
                {answers[ch.id] && (
                  <CheckCircle2 className="w-4 h-4 text-[#00f5d4]" />
                )}
              </div>

              <pre className="p-3 rounded-xl bg-[#070312] border border-white/10 text-xs font-mono-tech text-emerald-300 overflow-x-auto leading-relaxed">
                <code>{ch.code}</code>
              </pre>

              <p className="mt-3 text-sm font-medium text-white">{ch.question}</p>
            </div>

            <div className="space-y-2">
              {ch.options.map((opt) => {
                const selected = answers[ch.id] === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => handleSelect(ch.id, opt.key)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs transition flex items-start gap-2 cursor-pointer ${
                      selected
                        ? 'bg-[#00f5d4]/20 border-[#00f5d4] text-white shadow-[0_0_15px_rgba(0,245,212,0.25)]'
                        : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    <span className="font-mono-tech font-bold text-[#00f5d4]">{opt.key}.</span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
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
          {submitting
            ? 'VERIFYING...'
            : alreadyCompleted
              ? 'RE-SUBMIT PATCH'
              : 'BREACH FIREWALL'}
        </button>
      </div>
    </div>
  );
};
