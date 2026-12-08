import React, { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  initialAnswer?: unknown;
  alreadyCompleted: boolean;
  onComplete: (answer: unknown, score?: number) => Promise<void>;
}

// 4x4 Sudoku: 0 represents an editable cell
const INITIAL_SUDOKU: number[][] = [
  [1, 0, 0, 4],
  [0, 4, 1, 0],
  [0, 1, 4, 0],
  [4, 0, 0, 1],
];

// Unique solution:
// [1, 2, 3, 4]
// [3, 4, 1, 2]
// [2, 1, 4, 3]
// [4, 3, 2, 1]

function validateSudoku(grid: number[][]): boolean {
  for (let r = 0; r < 4; r++) {
    const rowSet = new Set(grid[r]);
    if (rowSet.size !== 4 || rowSet.has(0)) return false;
  }
  for (let c = 0; c < 4; c++) {
    const colSet = new Set([grid[0][c], grid[1][c], grid[2][c], grid[3][c]]);
    if (colSet.size !== 4) return false;
  }
  for (let br = 0; br < 4; br += 2) {
    for (let bc = 0; bc < 4; bc += 2) {
      const box = new Set([
        grid[br][bc],
        grid[br][bc + 1],
        grid[br + 1][bc],
        grid[br + 1][bc + 1],
      ]);
      if (box.size !== 4) return false;
    }
  }
  return true;
}

export const Mission2PuzzlePark: React.FC<MissionProps> = ({
  initialAnswer,
  alreadyCompleted,
  onComplete,
}) => {
  const saved = (initialAnswer as { sequence?: string; pattern?: string; grid?: number[][] } | null) ?? {};
  const [sequence, setSequence] = useState(saved.sequence ?? '');
  const [pattern, setPattern] = useState(saved.pattern ?? '');
  const [grid, setGrid] = useState<number[][]>(() =>
    saved.grid ? saved.grid.map((r) => [...r]) : INITIAL_SUDOKU.map((r) => [...r])
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const cycleCell = (r: number, c: number) => {
    if (INITIAL_SUDOKU[r][c] !== 0) return;
    soundEngine.playClick();
    setError(null);
    setGrid((prev) => {
      const copy = prev.map((row) => [...row]);
      copy[r][c] = (copy[r][c] % 4) + 1;
      return copy;
    });
  };

  const handleSubmit = async () => {
    const seqNum = Number(sequence.trim());
    if (seqNum !== 189) {
      soundEngine.playError();
      setError('Lock 1 (Number Sequence) is incorrect. Look at how each step grows: ×2 + 3.');
      return;
    }
    if (pattern !== 'C') {
      soundEngine.playError();
      setError('Lock 2 (Pattern Matrix) is incorrect. Check the row sum rule!');
      return;
    }
    if (!validateSudoku(grid)) {
      soundEngine.playError();
      setError('Lock 3 (4×4 Vice Sudoku) is incomplete or has duplicate digits in a row, column, or 2×2 box.');
      return;
    }

    setSubmitting(true);
    try {
      await onComplete({ sequence: seqNum, pattern, grid }, 100);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Lock 1: Number Sequence */}
        <div className="rounded-2xl bg-black/45 border border-[#ff2a85]/35 p-5 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-mono-tech uppercase tracking-widest text-[#ff2a85]">
              Lock 01 • Number Sequence
            </span>
            <h4 className="font-display text-2xl text-white mt-1">Crack the Next Term</h4>
            <div className="mt-4 flex flex-wrap items-center gap-2 font-mono-tech text-base">
              {[3, 9, 21, 45, 93].map((n) => (
                <span
                  key={n}
                  className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 text-[#00f5d4]"
                >
                  {n}
                </span>
              ))}
              <span className="px-3 py-1.5 rounded-lg bg-[#ff2a85]/20 border border-[#ff2a85] text-[#ffd166] font-bold">
                ?
              </span>
            </div>
          </div>

          <div className="mt-5">
            <label className="block text-xs text-white/65 mb-1.5">Enter missing number:</label>
            <input
              type="number"
              value={sequence}
              onChange={(e) => {
                setError(null);
                setSequence(e.target.value);
              }}
              placeholder="e.g. 189"
              className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-white/20 text-white font-mono-tech focus:outline-none focus:border-[#ff2a85]"
            />
          </div>
        </div>

        {/* Lock 2: Pattern Matrix */}
        <div className="rounded-2xl bg-black/45 border border-[#ff2a85]/35 p-5 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-mono-tech uppercase tracking-widest text-[#ff2a85]">
              Lock 02 • Pattern Matrix
            </span>
            <h4 className="font-display text-2xl text-white mt-1">Find the Missing Value</h4>
            <div className="mt-4 grid grid-cols-3 gap-2 font-mono-tech text-center text-sm">
              {[4, 7, 11, 6, 9, 15, 8, 13, '?'].map((val, idx) => (
                <div
                  key={idx}
                  className={`py-2.5 rounded-lg border ${
                    val === '?'
                      ? 'bg-[#ff2a85]/20 border-[#ff2a85] text-[#ffd166] font-bold'
                      : 'bg-white/5 border-white/10 text-white'
                  }`}
                >
                  {val}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {[
              { key: 'A', label: '19' },
              { key: 'B', label: '20' },
              { key: 'C', label: '21' },
              { key: 'D', label: '24' },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setError(null);
                  setPattern(opt.key);
                }}
                className={`py-2 rounded-xl border font-mono-tech text-sm cursor-pointer transition ${
                  pattern === opt.key
                    ? 'bg-[#ff2a85]/25 border-[#ff2a85] text-white'
                    : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                }`}
              >
                {opt.key}. {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Lock 3: Interactive 4x4 Vice Sudoku */}
        <div className="rounded-2xl bg-black/45 border border-[#ff2a85]/35 p-5 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-mono-tech uppercase tracking-widest text-[#ff2a85]">
              Lock 03 • 4×4 Vice Sudoku
            </span>
            <h4 className="font-display text-2xl text-white mt-1">Tap Cells to Fill 1–4</h4>
            <p className="text-xs text-white/60 mt-1">
              Each row, column, and 2×2 box must contain digits 1, 2, 3, 4 once.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-1.5 max-w-[230px] mx-auto w-full">
            {grid.map((row, r) =>
              row.map((cell, c) => {
                const locked = INITIAL_SUDOKU[r][c] !== 0;
                const boxBorder = `${r === 1 ? 'mb-1.5' : ''} ${c === 1 ? 'mr-1.5' : ''}`;
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    disabled={locked}
                    onClick={() => cycleCell(r, c)}
                    className={`h-12 rounded-lg font-mono-tech text-lg font-bold flex items-center justify-center border transition ${boxBorder} ${
                      locked
                        ? 'bg-white/15 border-white/25 text-[#00f5d4] cursor-default'
                        : 'bg-[#ff2a85]/15 border-[#ff2a85]/50 text-white hover:bg-[#ff2a85]/30 cursor-pointer'
                    }`}
                  >
                    {cell === 0 ? '·' : cell}
                  </button>
                );
              })
            )}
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
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="vice-btn-primary px-8 py-3.5 rounded-xl font-display text-2xl tracking-wider text-white cursor-pointer disabled:opacity-60"
        >
          {submitting ? 'DECRYPTING...' : alreadyCompleted ? 'RE-SUBMIT LOCKS' : 'UNLOCK PARK VAULT'}
        </button>
      </div>
    </div>
  );
};
