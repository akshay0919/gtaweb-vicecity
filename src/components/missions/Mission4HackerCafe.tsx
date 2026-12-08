import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Play } from 'lucide-react';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  initialAnswer?: unknown;
  alreadyCompleted: boolean;
  onComplete: (answer: unknown, score?: number) => Promise<void>;
}

const STARTER_CODE = {
  palindrome: `function isPalindrome(str) {
  // Return true if str reads same forwards & backwards (case-insensitive)
  const clean = str.toLowerCase();
  return clean === clean.split('').reverse().join('');
}`,
  prime: `function isPrime(n) {
  // Return true if n is a prime number (n > 1), else false
  if (n <= 1) return false;
  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) return false;
  }
  return true;
}`,
  reverse: `function reverseNumber(n) {
  // Return integer with digits reversed (e.g. 1234 -> 4321, 500 -> 5)
  let rev = 0;
  while (n > 0) {
    rev = rev * 10 + (n % 10);
    n = Math.floor(n / 10);
  }
  return rev;
}`,
};

// Blanked student-friendly templates so students actually solve them!
const STUDENT_TEMPLATES = {
  palindrome: `function isPalindrome(str) {
  // Return true if str reads the same forwards & backwards (ignore case)
  const clean = str.toLowerCase();
  // TODO: complete the return check
  return false;
}`,
  prime: `function isPrime(n) {
  // Return true if n is prime (greater than 1), otherwise false
  if (n <= 1) return false;
  // TODO: loop from 2 to Math.sqrt(n)
  return true;
}`,
  reverse: `function reverseNumber(n) {
  // Reverse digits of positive integer n (e.g. 1234 -> 4321)
  let rev = 0;
  // TODO: extract digits using % 10 and Math.floor(n / 10)
  return rev;
}`,
};

function runChallengeTests(
  key: 'palindrome' | 'prime' | 'reverse',
  code: string
): { passed: boolean; details: string } {
  try {
    if (key === 'palindrome') {
      const fn = new Function(`${code}; return isPalindrome;`)() as (s: string) => boolean;
      const ok =
        fn('madam') === true &&
        fn('RaceCar') === true &&
        fn('vice') === false &&
        fn('12321') === true;
      return {
        passed: ok,
        details: ok
          ? 'Passed all 4 test cases (madam, RaceCar, vice, 12321).'
          : 'Failed test cases. Ensure case-insensitive palindrome check.',
      };
    }
    if (key === 'prime') {
      const fn = new Function(`${code}; return isPrime;`)() as (n: number) => boolean;
      const ok =
        fn(1) === false &&
        fn(2) === true &&
        fn(17) === true &&
        fn(25) === false &&
        fn(9) === false;
      return {
        passed: ok,
        details: ok
          ? 'Passed all 5 test cases (1, 2, 9, 17, 25).'
          : 'Failed test cases. Check edge cases like 1, 9, and 25.',
      };
    }
    const fn = new Function(`${code}; return reverseNumber;`)() as (n: number) => number;
    const ok = fn(1234) === 4321 && fn(907) === 709 && fn(500) === 5;
    return {
      passed: ok,
      details: ok
        ? 'Passed all 3 test cases (1234 -> 4321, 907 -> 709, 500 -> 5).'
        : 'Failed test cases. Ensure digits reverse properly (e.g. 500 -> 5).',
    };
  } catch (err) {
    return {
      passed: false,
      details: err instanceof Error ? err.message : 'Syntax error in function.',
    };
  }
}

export const Mission4HackerCafe: React.FC<MissionProps> = ({
  initialAnswer,
  alreadyCompleted,
  onComplete,
}) => {
  const saved = (initialAnswer as { codes?: typeof STUDENT_TEMPLATES } | null) ?? {};
  const [activeTab, setActiveTab] = useState<'palindrome' | 'prime' | 'reverse'>('palindrome');
  const [codes, setCodes] = useState<typeof STUDENT_TEMPLATES>(() => ({
    palindrome: saved.codes?.palindrome ?? STUDENT_TEMPLATES.palindrome,
    prime: saved.codes?.prime ?? STUDENT_TEMPLATES.prime,
    reverse: saved.codes?.reverse ?? STUDENT_TEMPLATES.reverse,
  }));
  const [results, setResults] = useState<Record<string, { passed: boolean; details: string }>>(() => {
    if (alreadyCompleted && saved.codes) {
      return {
        palindrome: runChallengeTests('palindrome', saved.codes.palindrome),
        prime: runChallengeTests('prime', saved.codes.prime),
        reverse: runChallengeTests('reverse', saved.codes.reverse),
      };
    }
    const empty: Record<string, { passed: boolean; details: string }> = {};
    return empty;
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRunTest = (key: 'palindrome' | 'prime' | 'reverse') => {
    const res = runChallengeTests(key, codes[key]);
    if (res.passed) {
      soundEngine.playClick();
    } else {
      soundEngine.playError();
    }
    setError(null);
    setResults((prev) => ({ ...prev, [key]: res }));
  };

  const handleSubmit = async () => {
    const pal = runChallengeTests('palindrome', codes.palindrome);
    const pri = runChallengeTests('prime', codes.prime);
    const rev = runChallengeTests('reverse', codes.reverse);
    setResults({ palindrome: pal, prime: pri, reverse: rev });

    if (!pal.passed || !pri.passed || !rev.passed) {
      soundEngine.playError();
      setError('All 3 coding challenges must pass their test suites before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      await onComplete({ codes }, 100);
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: { key: 'palindrome' | 'prime' | 'reverse'; title: string }[] = [
    { key: 'palindrome', title: '1. Palindrome' },
    { key: 'prime', title: '2. Prime Check' },
    { key: 'reverse', title: '3. Reverse Number' },
  ];

  // Keep reference variable referenced cleanly in case needed for future hint toggle
  void STARTER_CODE;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const passed = results[t.key]?.passed;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab(t.key);
              }}
              className={`px-4 py-2 rounded-xl border text-sm font-medium flex items-center gap-2 cursor-pointer transition ${
                activeTab === t.key
                  ? 'bg-[#9d4edd]/25 border-[#9d4edd] text-white'
                  : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
              }`}
            >
              <span>{t.title}</span>
              {passed && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl bg-[#070312] border border-[#9d4edd]/40 p-4 space-y-3">
        <div className="flex items-center justify-between text-xs font-mono-tech text-white/60">
          <span>hacker_cafe_{activeTab}.js</span>
          <button
            type="button"
            onClick={() => handleRunTest(activeTab)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00f5d4]/20 border border-[#00f5d4]/50 text-[#00f5d4] hover:bg-[#00f5d4]/30 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run Tests</span>
          </button>
        </div>

        <textarea
          value={codes[activeTab]}
          onChange={(e) =>
            setCodes((prev) => ({
              ...prev,
              [activeTab]: e.target.value,
            }))
          }
          rows={9}
          spellCheck={false}
          className="w-full p-3.5 rounded-xl bg-black/70 border border-white/15 font-mono-tech text-sm text-emerald-300 focus:outline-none focus:border-[#00f5d4] leading-relaxed"
        />

        {results[activeTab] && (
          <div
            className={`px-4 py-2.5 rounded-xl text-xs font-mono-tech border ${
              results[activeTab].passed
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
            }`}
          >
            {results[activeTab].details}
          </div>
        )}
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
          className="vice-btn-primary px-8 py-3.5 rounded-xl font-display text-2xl tracking-wider text-white cursor-pointer disabled:opacity-60"
        >
          {submitting
            ? 'RUNNING SUITE...'
            : alreadyCompleted
              ? 'RE-SUBMIT CODE'
              : 'EXECUTE & COMPLETE'}
        </button>
      </div>
    </div>
  );
};
