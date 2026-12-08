import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, CheckCircle, Loader2, LockOpen, X } from 'lucide-react';
import type { TeamDocument } from '../types/game';
import { TOTAL_MISSIONS } from '../types/game';
import { VaultProgressBar } from './VaultProgressBar';
import { useGame } from '../context/GameContext';
import { useCountdown } from '../hooks/useCountdown';
import { soundEngine } from '../utils/sound';

interface SubmitHeistModalProps {
  open: boolean;
  team: TeamDocument;
  onClose: () => void;
  onConfirmSubmit: () => Promise<void>;
}

export const SubmitHeistModal: React.FC<SubmitHeistModalProps> = ({
  open,
  team,
  onClose,
  onConfirmSubmit,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const { eventConfig } = useGame();
  const countdown = useCountdown(
    eventConfig.startedAt,
    team.submitted || eventConfig.status !== 'running',
    eventConfig.durationMs,
    eventConfig.status === 'paused' ? eventConfig.pausedRemainingMs : null
  );

  const handleConfirm = async () => {
    try {
      setSubmitting(true);
      await onConfirmSubmit();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            className="w-full max-w-lg glass-panel-pink rounded-3xl p-6 sm:p-8 relative"
          >
            <button
              type="button"
              onClick={() => {
                soundEngine.playModalClose();
                onClose();
              }}
              className="absolute top-5 right-5 p-2 rounded-xl bg-white/5 hover:bg-white/15 text-white/70 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#ffd166] to-[#ff7b00] flex items-center justify-center text-black shadow-[0_0_25px_rgba(255,209,102,0.5)]">
                <LockOpen className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-mono-tech uppercase tracking-widest text-[#ffd166]">
                  Final Vault Extraction
                </p>
                <h2 className="font-display text-3xl tracking-wider text-white">
                  Submit Final Heist?
                </h2>
              </div>
            </div>

            <p className="text-sm text-white/75 leading-relaxed mb-5">
              You can submit your heist at any time—even with partial missions completed. Once
              submitted, your crew&apos;s Vault Progress and answers are locked in for final judging.
            </p>

            <div className="rounded-2xl bg-black/45 border border-white/10 p-4 space-y-4 mb-6">
              <VaultProgressBar
                progress={team.progress}
                missionsCompleted={team.missionsCompleted}
              />

              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[11px] uppercase tracking-wider text-white/55">
                    Missions Done
                  </div>
                  <div className="font-mono-tech text-xl font-bold text-white mt-0.5">
                    {team.missionsCompleted} / {TOTAL_MISSIONS}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[11px] uppercase tracking-wider text-white/55">
                    Time Remaining
                  </div>
                  <div className="font-mono-tech text-xl font-bold text-[#00f5d4] mt-0.5">
                    {countdown.formatted}
                  </div>
                </div>
              </div>
            </div>

            {team.missionsCompleted < TOTAL_MISSIONS && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-200 text-xs mb-6">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <span>
                  You still have {TOTAL_MISSIONS - team.missionsCompleted} uncompleted mission(s).
                  You may still cash out right now, or return to the city map to earn more Vault
                  Progress.
                </span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="flex-1 py-3.5 px-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-semibold text-white transition cursor-pointer"
              >
                Return to Map
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={submitting}
                className="flex-1 vice-btn-primary py-3.5 px-5 rounded-xl font-display text-2xl tracking-wider text-white flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>CALCULATING...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-5 h-5" />
                    <span>CONFIRM SUBMIT</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
