import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Lock } from 'lucide-react';
import { ViceBackdrop } from '../components/ViceBackdrop';
import { TopHud } from '../components/TopHud';
import { CityMap } from '../components/CityMap';
import { LiveLeaderboard } from '../components/LiveLeaderboard';
import { MissionModal } from '../components/MissionModal';
import { SubmitHeistModal } from '../components/SubmitHeistModal';
import { useGame } from '../context/GameContext';
import { useServerRoundCountdown } from '../hooks/useCountdown';
import type { BuildingMeta, EventStatus, MissionId } from '../types/game';

export const DashboardPage: React.FC = () => {
  const {
    team,
    eventConfig,
    globalEventState,
    roundTimers,
    loading,
    saveMissionSuccess,
    finalizeHeist,
  } = useGame();
  const navigate = useNavigate();
  const [activeBuilding, setActiveBuilding] = useState<BuildingMeta | null>(null);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);

  const r2Timer = roundTimers.round2;
  const countdown = useServerRoundCountdown(r2Timer);

  const isEnded =
    r2Timer.status === 'ended' ||
    eventConfig.status === 'ended' ||
    globalEventState.round2Status === 'ended' ||
    (r2Timer.status === 'running' && countdown.isExpired);
  const isPaused = !isEnded && (r2Timer.status === 'paused' || eventConfig.status === 'paused');
  const isWaiting = !isEnded && !isPaused && r2Timer.status === 'idle' && eventConfig.status !== 'running';

  const effectiveStatus: EventStatus = isEnded
    ? 'ended'
    : isPaused
      ? 'paused'
      : isWaiting
        ? 'waiting'
        : 'running';

  useEffect(() => {
    if (!loading && !team) {
      navigate('/login', { replace: true });
    } else if (!loading && team?.submitted) {
      navigate('/result', { replace: true });
    } else if (!loading && team && globalEventState.round2Status === 'locked') {
      navigate('/login', { replace: true });
    }
  }, [loading, team, globalEventState.round2Status, navigate]);

  // Close open mission/submit modals if Admin pauses, ends, resets, or timer reaches 00:00
  useEffect(() => {
    if (effectiveStatus !== 'running') {
      setActiveBuilding(null);
      if (effectiveStatus === 'ended') {
        setSubmitModalOpen(false);
      }
    }
  }, [effectiveStatus]);

  if (loading || !team) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#090414] text-white gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#ff2a85]" />
        <span className="font-mono-tech text-xs uppercase tracking-widest text-white/60">
          Loading Vice City Map...
        </span>
      </div>
    );
  }

  const handleSelectBuilding = (building: BuildingMeta) => {
    if (effectiveStatus !== 'running') return;
    if (building.id === 'vault') {
      setSubmitModalOpen(true);
    } else {
      setActiveBuilding(building);
    }
  };

  const handleMissionComplete = async (
    missionId: MissionId,
    answer: unknown,
    score = 100,
    isCorrect = true
  ) => {
    if (effectiveStatus !== 'running') {
      throw new Error('Round 2 has ended. Mission submissions are locked.');
    }
    await saveMissionSuccess(missionId, answer, score, isCorrect);
  };

  const handleConfirmHeistSubmit = async () => {
    if (effectiveStatus === 'ended') {
      throw new Error('Round 2 has ended.');
    }
    await finalizeHeist();
    setSubmitModalOpen(false);
    navigate('/result');
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col overflow-x-hidden">
      <ViceBackdrop variant="dashboard" />

      <TopHud onOpenSubmit={() => setSubmitModalOpen(true)} />

      {effectiveStatus === 'ended' && (
        <div className="relative z-20 w-full max-w-[1480px] mx-auto px-3 sm:px-6 pt-3">
          <div className="px-5 py-3 rounded-2xl bg-rose-500/20 border border-rose-400/55 text-rose-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 font-mono-tech text-sm font-bold">
              <Lock className="w-4 h-4 text-rose-300 shrink-0" />
              <span>Round 2 has ended.</span>
            </div>
            <span className="text-xs font-mono-tech uppercase tracking-wider text-rose-300">
              Mission Submissions Locked
            </span>
          </div>
        </div>
      )}

      <main className="relative z-10 flex-1 w-full max-w-[1480px] mx-auto px-3 sm:px-6 pt-4 pb-8 flex flex-col lg:flex-row items-stretch gap-5">
        <CityMap
          missions={team.missions}
          eventStatus={effectiveStatus}
          onSelectBuilding={handleSelectBuilding}
        />
        <LiveLeaderboard currentTeamId={team.id} />
      </main>

      <MissionModal
        building={activeBuilding}
        team={team}
        onClose={() => setActiveBuilding(null)}
        onMissionComplete={handleMissionComplete}
      />

      <SubmitHeistModal
        open={submitModalOpen}
        team={team}
        onClose={() => setSubmitModalOpen(false)}
        onConfirmSubmit={handleConfirmHeistSubmit}
      />
    </div>
  );
};
