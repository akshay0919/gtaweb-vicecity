import React from 'react';
import { TOTAL_MISSIONS } from '../types/game';

interface VaultProgressBarProps {
  progress: number;
  missionsCompleted: number;
  compact?: boolean;
}

export const VaultProgressBar: React.FC<VaultProgressBarProps> = ({
  progress,
  missionsCompleted,
  compact = false,
}) => {
  const segments = Array.from({ length: TOTAL_MISSIONS }, (_, idx) => idx < missionsCompleted);

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <div className="flex items-center justify-between text-xs uppercase tracking-wider">
        <span className="text-white/70 font-semibold">Vault Progress</span>
        <span className="font-mono-tech font-bold text-[#00f5d4] neon-text-cyan">
          {progress}%
        </span>
      </div>

      {/* Segmented GTA Vault Bar (e.g. ██████░░) */}
      <div className={`grid grid-cols-8 gap-1 ${compact ? 'h-2.5' : 'h-3.5'}`}>
        {segments.map((filled, idx) => (
          <div
            key={idx}
            className={`rounded-sm transition-all duration-500 ${
              filled
                ? 'bg-gradient-to-r from-[#ff2a85] via-[#ff7b00] to-[#00f5d4] shadow-[0_0_12px_rgba(0,245,212,0.55)]'
                : 'bg-white/10 border border-white/10'
            }`}
          />
        ))}
      </div>
    </div>
  );
};
