import type { MissionId } from '../types/game';
import { compilePythonFunction, runPythonScript } from '../utils/pythonRunner';

export interface ValidationResult {
  valid: boolean;
  message: string;
}

// ---------------------------------------------------------------------------
// Mission 01 — Glitch in the System
// ---------------------------------------------------------------------------
export function validateMission1Solution(code: string): ValidationResult {
  if (!code.trim()) {
    return { valid: false, message: 'Enter your corrected Python 3 code before submitting.' };
  }

  try {
    const { outputs, hasLoopOrSum } = runPythonScript(code, 5000);
    if (!hasLoopOrSum) {
      return {
        valid: false,
        message: 'Incorrect solution. Restore the program logic rather than hardcoding the answer.',
      };
    }

    const joined = outputs.map((o) => o.trim()).join('\n').trim();
    if (joined !== '15') {
      return {
        valid: false,
        message: 'Incorrect output. Fix the errors and try again.',
      };
    }

    return { valid: true, message: 'System restored! Output verified: 15.' };
  } catch {
    return {
      valid: false,
      message: 'Syntax or runtime error detected. Review your Python code and try again.',
    };
  }
}

// ---------------------------------------------------------------------------
// Mission 02 — The Insider
// ---------------------------------------------------------------------------
export function validateMission2Solution(selectedOption: string): ValidationResult {
  const norm = selectedOption.trim().toUpperCase();
  if (!norm) {
    return { valid: false, message: 'Select one option before submitting.' };
  }
  if (norm !== 'C') {
    return {
      valid: false,
      message: 'Incorrect option selected.',
    };
  }
  return { valid: true, message: 'Insider trace verified.' };
}

// ---------------------------------------------------------------------------
// Mission 03 — Missing Blueprint
// ---------------------------------------------------------------------------
export function validateMission3Solution(
  blank1: string,
  blank2: string,
  blank3: string
): ValidationResult {
  const b1 = blank1.trim();
  const b2 = blank2.trim();
  const b3 = blank3.trim();

  if (!b1 || !b2 || !b3) {
    return { valid: false, message: 'Fill in all three missing expressions in order.' };
  }

  if (/[;\n:]/.test(b1) || /[;\n:]/.test(b2) || /[;\n:]/.test(b3)) {
    return { valid: false, message: 'Enter valid Python expressions only (no colons or statements).' };
  }

  const program = [
    'def mission(n):',
    '    total = 0',
    `    for i in range(1, ${b1}):`,
    `        if ${b2}:`,
    '            total += i',
    `    return ${b3}`,
  ].join('\n');

  try {
    const fn = compilePythonFunction<[number], unknown>(program, 'mission', 20000);
    const checks: [number, number][] = [
      [1, 0],
      [2, 2],
      [5, 6],
      [10, 30],
      [11, 30],
      [15, 56],
      [20, 110],
    ];

    for (const [input, expected] of checks) {
      const actual = fn(input);
      if (actual !== expected) {
        return {
          valid: false,
          message: 'Incorrect expressions. Verify your logic works for general valid n and try again.',
        };
      }
    }

    return { valid: true, message: 'Blueprint reconstructed and verified across general n cases.' };
  } catch {
    return {
      valid: false,
      message: 'Invalid Python expression in one or more blanks. Check and try again.',
    };
  }
}

// ---------------------------------------------------------------------------
// Mission 04 — Decode the Evidence
// ---------------------------------------------------------------------------
export interface Mission4ChallengeSpec {
  id: 1 | 2 | 3;
  title: string;
  prompt: string;
  sequence: string;
  placeholder: string;
}

export const MISSION4_CHALLENGES: Mission4ChallengeSpec[] = [
  {
    id: 1,
    title: 'Mini-challenge 1 — The Missing Signal',
    prompt: 'Find the missing number:',
    sequence: '3, 6, 12, 24, ?',
    placeholder: 'Missing number...',
  },
  {
    id: 2,
    title: 'Mini-challenge 2 — The Broken Transmission',
    prompt: 'Find the next character:',
    sequence: 'A, C, E, G, ?',
    placeholder: 'Next character...',
  },
  {
    id: 3,
    title: 'Mini-challenge 3 — Identify the Impostor',
    prompt: 'Find the number that does not belong:',
    sequence: '4, 9, 16, 25, 30, 36',
    placeholder: 'Impostor number...',
  },
];

const MISSION4_FRAGMENTS: Record<1 | 2 | 3, { answer: string; fragment: string }> = {
  1: { answer: '48', fragment: '03 – 12' },
  2: { answer: 'I', fragment: '15 – 21' },
  3: { answer: '30', fragment: '04' },
};

export function validateMission4Challenge(
  challengeId: 1 | 2 | 3,
  input: string
): { valid: boolean; fragment?: string; message: string } {
  const cleaned = input.trim().toUpperCase();
  if (!cleaned) {
    return { valid: false, message: 'Enter an answer to unlock this encrypted fragment.' };
  }

  const spec = MISSION4_FRAGMENTS[challengeId];
  if (cleaned !== spec.answer) {
    return { valid: false, message: 'Signal mismatch. Re-check the pattern and try again.' };
  }

  return {
    valid: true,
    fragment: spec.fragment,
    message: `Fragment ${challengeId} recovered: ${spec.fragment}`,
  };
}

export const MISSION4_COMBINED_SEQUENCE = '03 — 12 — 15 — 21 — 04';
export const MISSION4_FINAL_INSTRUCTION =
  'Each number represents its corresponding position in the English alphabet. Combine the fragments in challenge order and submit the secret five-letter access word.';

export function validateMission4FinalWord(word: string): ValidationResult {
  const cleaned = word.trim().toUpperCase();
  if (!cleaned) {
    return { valid: false, message: 'Enter the five-letter decoded access word.' };
  }
  if (cleaned !== 'CLOUD') {
    return {
      valid: false,
      message: 'Incorrect access word. Check your decoding and try again.',
    };
  }
  return { valid: true, message: 'Confidential transmission decoded.' };
}

// ---------------------------------------------------------------------------
// Mission 05 — Crack the Vault
// ---------------------------------------------------------------------------
export function validateMission5Solution(passcode: string): ValidationResult {
  const cleaned = passcode.trim();
  if (!/^\d{4}$/.test(cleaned)) {
    return { valid: false, message: 'Enter a valid four-digit numeric passcode.' };
  }
  if (cleaned !== '4653') {
    return {
      valid: false,
      message: 'Incorrect passcode. Re-check the clues and try again.',
    };
  }
  return { valid: true, message: 'Vault passcode accepted!' };
}

// ---------------------------------------------------------------------------
// Mission 06 — Speed Run (Main Function + Two Independent Hint Challenges)
// ---------------------------------------------------------------------------
export const MISSION6_HINTS = {
  hint1: {
    title: 'Hint Unlock Challenge 1',
    difficulty: 'Easy–Medium',
    code: `count = 0\nfor i in [2, 5, 8, 3]:\n    if i % 2 == 0:\n        count += 2\n    else:\n        count -= 1\nprint(count)`,
    expectedOutput: '2',
    hintText:
      'Think about what should happen to your current streak whenever a failed connection appears.',
  },
  hint2: {
    title: 'Hint Unlock Challenge 2',
    difficulty: 'Medium',
    code: `total = 0\nbest = 0\nfor i in [3, 1, 4, 2, 5]:\n    if i % 2 == 1:\n        total += i\n    else:\n        total -= i\n    best = max(best, total)\nprint(total, best)`,
    expectedOutput: '3 4',
    hintText:
      'The longest streak may have occurred before the current position. Consider keeping track of two different values.',
  },
} as const;

export function validateMission6HintChallenge(
  hintKey: 'hint1' | 'hint2',
  response: string
): { valid: boolean; hintText?: string; message: string } {
  const normalized = response.trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return { valid: false, message: 'Enter the predicted output to unlock this hint.' };
  }

  const target = MISSION6_HINTS[hintKey];
  if (normalized !== target.expectedOutput) {
    return {
      valid: false,
      message: 'Incorrect output prediction. Trace the loop manually and retry.',
    };
  }

  return {
    valid: true,
    hintText: target.hintText,
    message: 'Hint unlocked!',
  };
}

export interface SpeedRunTestSummary {
  passed: boolean;
  exampleResults: { inputLabel: string; expected: number; actual: string; ok: boolean }[];
  hiddenPassedCount: number;
  hiddenTotalCount: number;
  message: string;
}

const EXAMPLE_CASES: { input: number[]; expected: number; label: string }[] = [
  { input: [1, 1, 0, 1, 1, 1, 0, 1], expected: 3, label: '[1, 1, 0, 1, 1, 1, 0, 1]' },
  { input: [1, 1, 1, 1, 0, 1], expected: 4, label: '[1, 1, 1, 1, 0, 1]' },
  { input: [0, 0, 0], expected: 0, label: '[0, 0, 0]' },
];

const HIDDEN_CASES: { input: number[]; expected: number }[] = [
  { input: [1], expected: 1 },
  { input: [0], expected: 0 },
  { input: [1, 1, 1], expected: 3 },
  { input: [1, 1, 1, 0, 1], expected: 3 },
  { input: [0, 1, 1, 0, 1, 1, 1], expected: 3 },
  { input: [1, 0, 1, 0, 1], expected: 1 },
  { input: Array.from({ length: 10000 }, () => 1), expected: 10000 },
];

export function evaluateMission6SpeedRun(
  code: string,
  includeHidden = true
): SpeedRunTestSummary {
  if (!code.trim()) {
    return {
      passed: false,
      exampleResults: [],
      hiddenPassedCount: 0,
      hiddenTotalCount: HIDDEN_CASES.length,
      message: 'Write def speedRun(arr): before running or submitting.',
    };
  }

  try {
    const fn = compilePythonFunction<[number[]], unknown>(code, 'speedRun', 120000);

    const exampleResults = EXAMPLE_CASES.map((tc) => {
      const actual = fn([...tc.input]);
      const ok = typeof actual === 'number' && Number.isInteger(actual) && actual === tc.expected;
      return {
        inputLabel: tc.label,
        expected: tc.expected,
        actual: actual === undefined ? 'None (did not return)' : String(actual),
        ok,
      };
    });

    const allExamplesOk = exampleResults.every((r) => r.ok);

    if (!includeHidden) {
      return {
        passed: allExamplesOk,
        exampleResults,
        hiddenPassedCount: 0,
        hiddenTotalCount: HIDDEN_CASES.length,
        message: allExamplesOk
          ? 'All 3 example tests passed! Submit to verify against hidden & O(N) performance tests.'
          : 'One or more example test cases failed. Make sure your function returns an integer.',
      };
    }

    let hiddenPassedCount = 0;
    for (const hc of HIDDEN_CASES) {
      const actual = fn([...hc.input]);
      if (typeof actual === 'number' && Number.isInteger(actual) && actual === hc.expected) {
        hiddenPassedCount++;
      }
    }

    const passed = allExamplesOk && hiddenPassedCount === HIDDEN_CASES.length;
    return {
      passed,
      exampleResults,
      hiddenPassedCount,
      hiddenTotalCount: HIDDEN_CASES.length,
      message: passed
        ? `Passed all 3 example tests and all ${HIDDEN_CASES.length} hidden verification tests (O(N) verified).`
        : !allExamplesOk
          ? 'Example tests failed. Check your logic and return value.'
          : `Passed ${hiddenPassedCount}/${HIDDEN_CASES.length} hidden verification tests. Check edge cases and try again.`,
    };
  } catch (err) {
    return {
      passed: false,
      exampleResults: [],
      hiddenPassedCount: 0,
      hiddenTotalCount: HIDDEN_CASES.length,
      message: err instanceof Error ? err.message : 'Python syntax or runtime error.',
    };
  }
}

// ---------------------------------------------------------------------------
// Mission 07 — The Hidden Evidence (Hint unlocked by solving hint challenge)
// ---------------------------------------------------------------------------
export const MISSION7_OPTIONAL_HINT = 'Quantity matters more than position.';

export const MISSION7_HINT_CHALLENGE = {
  title: 'Hint Unlock Challenge',
  code: `items = ['A', 'B', 'A', 'C', 'A', 'B']\nprint(items.count('A') * 10 + items.count('B'))`,
  expectedOutput: '32',
} as const;

export function validateMission7HintChallenge(response: string): {
  valid: boolean;
  hintText?: string;
  message: string;
} {
  const normalized = response.trim();
  if (!normalized) {
    return { valid: false, message: 'Enter the predicted output to unlock the hint.' };
  }
  if (normalized !== MISSION7_HINT_CHALLENGE.expectedOutput) {
    return { valid: false, message: 'Incorrect output prediction. Try again.' };
  }
  return { valid: true, hintText: MISSION7_OPTIONAL_HINT, message: 'Hint unlocked!' };
}

export function validateMission7Solution(passcode: string): ValidationResult {
  const cleaned = passcode.trim();
  if (!/^\d{4}$/.test(cleaned)) {
    return { valid: false, message: 'Submit the four-digit numeric passcode only.' };
  }
  if (cleaned !== '5423') {
    return {
      valid: false,
      message: 'Incorrect passcode. Try again.',
    };
  }
  return { valid: true, message: 'Evidence passcode verified!' };
}

// ---------------------------------------------------------------------------
// Mission 08 — The Final Protocol (Hint unlocked by solving hint challenge)
// ---------------------------------------------------------------------------
export const MISSION8_OPTIONAL_HINT = 'Update the value of code after every iteration.';

export const MISSION8_HINT_CHALLENGE = {
  title: 'Hint Unlock Challenge',
  code: `val = 1\nfor k in range(1, 4):\n    val = val + k * 2\nprint(val)`,
  expectedOutput: '13',
} as const;

export function validateMission8HintChallenge(response: string): {
  valid: boolean;
  hintText?: string;
  message: string;
} {
  const normalized = response.trim();
  if (!normalized) {
    return { valid: false, message: 'Enter the predicted output to unlock the hint.' };
  }
  if (normalized !== MISSION8_HINT_CHALLENGE.expectedOutput) {
    return { valid: false, message: 'Incorrect output prediction. Try again.' };
  }
  return { valid: true, hintText: MISSION8_OPTIONAL_HINT, message: 'Hint unlocked!' };
}

export function validateMission8Solution(output: string): ValidationResult {
  const cleaned = output.trim();
  if (!cleaned) {
    return { valid: false, message: 'Enter the final printed number from the flowchart.' };
  }
  if (cleaned !== '20') {
    return {
      valid: false,
      message: 'Incorrect output. Try again.',
    };
  }
  return { valid: true, message: 'Final Protocol output verified: 20.' };
}

// ---------------------------------------------------------------------------
// Admin Panel Answer Key Verification Summary (Organizer Only)
// ---------------------------------------------------------------------------
export const ADMIN_MISSION_KEYS: Record<MissionId, string> = {
  mission1: 'Fix colon after for + totall -> total; prints 15',
  mission2: 'Option C — 14 5',
  mission3: 'n + 1 ; i % 2 == 0 ; total',
  mission4: 'Challenges: 48, I, 30 -> Final word: CLOUD',
  mission5: '4653',
  mission6: 'Valid O(N) def speedRun(arr) passing all 10 tests',
  mission7: '5423',
  mission8: '20',
};

export function verifyTeamMissionAgainstKey(
  missionId: MissionId,
  answer: unknown
): 'VERIFIED' | 'MISMATCH' | 'PENDING' {
  if (answer === null || answer === undefined) return 'PENDING';
  const obj = answer as Record<string, unknown>;

  switch (missionId) {
    case 'mission1': {
      const code = typeof obj.code === 'string' ? obj.code : '';
      if (!code) return 'PENDING';
      return validateMission1Solution(code).valid ? 'VERIFIED' : 'MISMATCH';
    }
    case 'mission2': {
      const opt = typeof obj.option === 'string' ? obj.option : '';
      if (!opt) return 'PENDING';
      return validateMission2Solution(opt).valid ? 'VERIFIED' : 'MISMATCH';
    }
    case 'mission3': {
      const b1 = typeof obj.blank1 === 'string' ? obj.blank1 : '';
      const b2 = typeof obj.blank2 === 'string' ? obj.blank2 : '';
      const b3 = typeof obj.blank3 === 'string' ? obj.blank3 : '';
      if (!b1 && !b2 && !b3) return 'PENDING';
      return validateMission3Solution(b1, b2, b3).valid ? 'VERIFIED' : 'MISMATCH';
    }
    case 'mission4': {
      const c1 = String(obj.challenge1 ?? '');
      const c2 = String(obj.challenge2 ?? '');
      const c3 = String(obj.challenge3 ?? '');
      const finalWord = String(obj.finalWord ?? '');
      if (!finalWord) return 'PENDING';
      const ok =
        validateMission4Challenge(1, c1).valid &&
        validateMission4Challenge(2, c2).valid &&
        validateMission4Challenge(3, c3).valid &&
        validateMission4FinalWord(finalWord).valid;
      return ok ? 'VERIFIED' : 'MISMATCH';
    }
    case 'mission5': {
      const passcode = String(obj.passcode ?? '');
      if (!passcode) return 'PENDING';
      return validateMission5Solution(passcode).valid ? 'VERIFIED' : 'MISMATCH';
    }
    case 'mission6': {
      const code = typeof obj.code === 'string' ? obj.code : '';
      if (!code) return 'PENDING';
      return evaluateMission6SpeedRun(code, true).passed ? 'VERIFIED' : 'MISMATCH';
    }
    case 'mission7': {
      const passcode = String(obj.passcode ?? '');
      if (!passcode) return 'PENDING';
      return validateMission7Solution(passcode).valid ? 'VERIFIED' : 'MISMATCH';
    }
    case 'mission8': {
      const output = String(obj.output ?? '');
      if (!output) return 'PENDING';
      return validateMission8Solution(output).valid ? 'VERIFIED' : 'MISMATCH';
    }
  }
}
