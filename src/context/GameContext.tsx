import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { HEIST_DURATION_MS, type EventConfig, type MissionId, type TeamDocument } from '../types/game';
import {
  completeMission as completeMissionService,
  getStoredTeamId,
  joinHeistTeam,
  leaveTeamSession,
  loadTeamById,
  submitFinalHeist as submitFinalHeistService,
  subscribeAuthUser,
  subscribeEventConfig,
  subscribeTeam,
} from '../services/teamService';
import { soundEngine } from '../utils/sound';

interface GameContextValue {
  team: TeamDocument | null;
  eventConfig: EventConfig;
  loading: boolean;
  soundEnabled: boolean;
  musicEnabled: boolean;
  toggleSound: () => void;
  toggleMusic: () => void;
  joinTeam: (name: string) => Promise<TeamDocument>;
  saveMissionSuccess: (missionId: MissionId, answer: unknown, score?: number) => Promise<TeamDocument>;
  finalizeHeist: () => Promise<TeamDocument>;
  resetSession: () => Promise<void>;
}

const GameContext = createContext<GameContextValue | null>(null);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [team, setTeam] = useState<TeamDocument | null>(null);
  const [eventConfig, setEventConfig] = useState<EventConfig>({
    status: 'waiting',
    startedAt: null,
    durationMs: HEIST_DURATION_MS,
  });
  const [loading, setLoading] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [activeTeamId, setActiveTeamId] = useState<string | null>(() => getStoredTeamId());
  const prevEventStatusRef = useRef<EventConfig['status']>('waiting');
  const prevMissionsDoneRef = useRef<number | null>(null);

  // Unlock Web Audio context & start GTA 6 theme music on first user gesture
  useEffect(() => {
    const handleUnlock = () => {
      soundEngine.unlock();
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const unsubAuth = subscribeAuthUser(async (user) => {
      if (!mounted) return;
      if (user && user.isAnonymous) {
        setActiveTeamId(user.id);
      } else {
        const stored = getStoredTeamId();
        if (stored) {
          const found = await loadTeamById(stored);
          if (mounted && found) {
            setActiveTeamId(found.id);
          }
        }
      }
      if (mounted) setLoading(false);
    });
    return () => {
      mounted = false;
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    const unsubEvent = subscribeEventConfig((cfg) => {
      if (prevEventStatusRef.current === 'waiting' && cfg.status === 'running') {
        soundEngine.playMissionStart();
      }
      prevEventStatusRef.current = cfg.status;
      setEventConfig(cfg);
    });
    return () => unsubEvent();
  }, []);

  useEffect(() => {
    if (!activeTeamId) {
      prevMissionsDoneRef.current = null;
      setTeam(null);
      return;
    }
    const unsubTeam = subscribeTeam(activeTeamId, (doc) => {
      if (
        doc &&
        prevMissionsDoneRef.current !== null &&
        doc.missionsCompleted > prevMissionsDoneRef.current
      ) {
        window.setTimeout(() => soundEngine.playWantedStar(), 520);
      }
      prevMissionsDoneRef.current = doc ? doc.missionsCompleted : null;
      setTeam(doc);
      setLoading(false);
    });
    return () => unsubTeam();
  }, [activeTeamId]);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      if (next) {
        soundEngine.unlock();
        soundEngine.playClick();
      }
      return next;
    });
  };

  const toggleMusic = () => {
    setMusicEnabled((prev) => {
      const next = !prev;
      soundEngine.setMusicEnabled(next);
      if (next && soundEnabled) {
        soundEngine.unlock();
      }
      soundEngine.playClick();
      return next;
    });
  };

  const joinTeam = async (name: string): Promise<TeamDocument> => {
    const joined = await joinHeistTeam(name);
    setActiveTeamId(joined.id);
    setTeam(joined);
    soundEngine.unlock();
    soundEngine.playMissionStart();
    return joined;
  };

  const saveMissionSuccess = async (
    missionId: MissionId,
    answer: unknown,
    score = 100
  ): Promise<TeamDocument> => {
    if (!team) {
      throw new Error('No active team session.');
    }
    const updated = await completeMissionService(team, missionId, answer, score);
    setTeam(updated);
    soundEngine.playMissionComplete();
    return updated;
  };

  const finalizeHeist = async (): Promise<TeamDocument> => {
    if (!team) {
      throw new Error('No active team session.');
    }
    const updated = await submitFinalHeistService(team);
    setTeam(updated);
    soundEngine.playHeistSubmit();
    return updated;
  };

  const resetSession = async (): Promise<void> => {
    await leaveTeamSession();
    setActiveTeamId(null);
    setTeam(null);
  };

  return (
    <GameContext.Provider
      value={{
        team,
        eventConfig,
        loading,
        soundEnabled,
        musicEnabled,
        toggleSound,
        toggleMusic,
        joinTeam,
        saveMissionSuccess,
        finalizeHeist,
        resetSession,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGame must be used inside GameProvider');
  }
  return ctx;
}
