import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ViceBackdrop } from '../components/ViceBackdrop';
import { TopHud } from '../components/TopHud';
import { CityMap } from '../components/CityMap';
import { LiveLeaderboard } from '../components/LiveLeaderboard';
import { MissionModal } from '../components/MissionModal';
import { SubmitHeistModal } from '../components/SubmitHeistModal';
import { useGame } from '../context/GameContext';
import type { BuildingMeta, MissionId } from '../types/game';

export const DashboardPage: React.FC = () => {
  const { team, eventConfig, loading, saveMissionSuccess, finalizeHeist } = useGame();
  const navigate = useNavigate();
  const [activeBuilding, setActiveBuilding] = useState<BuildingMeta | null>(null);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);

  useEffect(() => {
    if (!loading && !team) {
      navigate('/login', { replace: true });
    } else if (!loading && team?.submitted) {
      navigate('/result', { replace: true });
    }
  }, [loading, team, navigate]);

  // Close open mission modal if Admin resets/stops the event mid-round
  useEffect(() => {
    if (eventConfig.status !== 'running') {
      setActiveBuilding(null);
    }
  }, [eventConfig.status]);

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
    if (eventConfig.status !== 'running') return;
    if (building.id === 'vault') {
      setSubmitModalOpen(true);
    } else {
      setActiveBuilding(building);
    }
  };

  const handleMissionComplete = async (missionId: MissionId, answer: unknown, score = 100) => {
    await saveMissionSuccess(missionId, answer, score);
  };

  const handleConfirmHeistSubmit = async () => {
    await finalizeHeist();
    setSubmitModalOpen(false);
    navigate('/result');
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col overflow-x-hidden">
      <ViceBackdrop variant="dashboard" />

      <TopHud onOpenSubmit={() => setSubmitModalOpen(true)} />

      <main className="relative z-10 flex-1 w-full max-w-[1480px] mx-auto px-3 sm:px-6 pt-4 pb-8 flex flex-col lg:flex-row items-stretch gap-5">
        <CityMap
          missions={team.missions}
          eventStatus={eventConfig.status}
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
