import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  HEIST_DURATION_MS,
  type EventConfig,
  type GlobalEventState,
  type MissionId,
  type QuizCategory,
  type Round3Config,
  type RoundControlStatus,
  type RoundSetting,
  type RoundTimer,
  type TeamDocument,
} from '../types/game';
import {
  DEFAULT_ROUND3_CONFIG,
  subscribeRound3Config,
} from '../services/round3Service';
import {
  DEFAULT_ROUND_TIMERS,
  subscribeRoundTimers,
} from '../services/timerService';
import {
  completeMission as completeMissionService,
  getStoredTeamId,
  joinHeistTeam,
  leaveTeamSession,
  loadTeamById,
  setTeamQuizCategory,
  submitFinalHeist as submitFinalHeistService,
  subscribeAuthUser,
  subscribeTeam,
} from '../services/teamService';
import {
  DEFAULT_GLOBAL_EVENT_STATE,
  DEFAULT_ROUND1_CATEGORY_STATUS,
  DEFAULT_ROUND_SETTINGS,
  subscribeGlobalEventState,
  subscribeRound1CategoryStatuses,
  subscribeRoundSettings,
} from '../services/eventService';
import { soundEngine } from '../utils/sound';

interface GameContextValue {
  team: TeamDocument | null;
  eventConfig: EventConfig;
  globalEventState: GlobalEventState;
  roundSettings: Record<'round1' | 'round2', RoundSetting>;
  roundTimers: Record<'round1' | 'round2', RoundTimer>;
  round1CategoryStatus: Record<QuizCategory, RoundControlStatus>;
  round3Config: Round3Config;
  loading: boolean;
  soundEnabled: boolean;
  toggleSound: () => void;
  joinTeam: (name: string) => Promise<TeamDocument>;
  selectQuizCategory: (category: QuizCategory) => Promise<TeamDocument>;
  saveMissionSuccess: (
    missionId: MissionId,
    answer: unknown,
    score?: number,
    isCorrect?: boolean
  ) => Promise<TeamDocument>;
  finalizeHeist: () => Promise<TeamDocument>;
  resetSession: () => Promise<void>;
}

const GameContext = createContext<GameContextValue | null>(null);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [team, setTeam] = useState<TeamDocument | null>(null);
  const [globalEventState, setGlobalEventState] = useState<GlobalEventState>(
    DEFAULT_GLOBAL_EVENT_STATE
  );
  const [roundSettings, setRoundSettings] = useState<Record<'round1' | 'round2', RoundSetting>>(
    DEFAULT_ROUND_SETTINGS
  );
  const [roundTimers, setRoundTimers] = useState<Record<'round1' | 'round2', RoundTimer>>(
    DEFAULT_ROUND_TIMERS
  );
  const [round1CategoryStatus, setRound1CategoryStatus] = useState<
    Record<QuizCategory, RoundControlStatus>
  >(DEFAULT_ROUND1_CATEGORY_STATUS);
  const [round3Config, setRound3Config] = useState<Round3Config>(DEFAULT_ROUND3_CONFIG);
  const [loading, setLoading] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeTeamId, setActiveTeamId] = useState<string | null>(() => getStoredTeamId());
  const prevR2StatusRef = useRef<RoundTimer['status']>('idle');
  const prevMissionsDoneRef = useRef<number | null>(null);

  const eventConfig: EventConfig = useMemo(() => {
    const r2 = roundTimers.round2;
    const status: EventConfig['status'] =
      r2.status === 'running'
        ? 'running'
        : r2.status === 'paused'
          ? 'paused'
          : r2.status === 'ended' || globalEventState.round2Status === 'ended'
            ? 'ended'
            : globalEventState.round2Status === 'active'
              ? 'running'
              : 'waiting';
    return {
      status,
      startedAt: r2.startedAt ?? globalEventState.round2StartedAt,
      durationMs:
        r2.configuredDuration > 0
          ? r2.configuredDuration * 1000
          : globalEventState.round2DurationMs || HEIST_DURATION_MS,
      pausedRemainingMs:
        r2.status === 'paused'
          ? r2.remainingTime * 1000
          : globalEventState.round2PausedRemainingMs ?? null,
    };
  }, [roundTimers.round2, globalEventState]);

  // Unlock Web Audio context on first user gesture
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
    const fallbackTimer = window.setTimeout(() => {
      if (mounted) setLoading(false);
    }, 3500);

    const unsubAuth = subscribeAuthUser(async (user) => {
      if (!mounted) return;
      try {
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
      } catch {
        // Keep app interactive even if initial Supabase team lookup fails/times out
      } finally {
        if (mounted) {
          window.clearTimeout(fallbackTimer);
          setLoading(false);
        }
      }
    });
    return () => {
      mounted = false;
      window.clearTimeout(fallbackTimer);
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    const unsubGlobal = subscribeGlobalEventState((state) => {
      setGlobalEventState(state);
    });
    const unsubSettings = subscribeRoundSettings((settings) => {
      setRoundSettings(settings);
    });
    const unsubTimers = subscribeRoundTimers((timers) => {
      if (prevR2StatusRef.current === 'idle' && timers.round2.status === 'running') {
        soundEngine.playMissionStart();
      }
      prevR2StatusRef.current = timers.round2.status;
      setRoundTimers(timers);
    });
    const unsubCategories = subscribeRound1CategoryStatuses((statuses) => {
      setRound1CategoryStatus(statuses);
    });
    const unsubRound3 = subscribeRound3Config((cfg) => {
      setRound3Config(cfg);
    });
    return () => {
      unsubGlobal();
      unsubSettings();
      unsubTimers();
      unsubCategories();
      unsubRound3();
    };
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

  const joinTeam = async (name: string): Promise<TeamDocument> => {
    const joined = await joinHeistTeam(name);
    setActiveTeamId(joined.id);
    setTeam(joined);
    soundEngine.unlock();
    soundEngine.playMissionStart();
    return joined;
  };

  const selectQuizCategory = async (category: QuizCategory): Promise<TeamDocument> => {
    if (!team) {
      throw new Error('No active team session.');
    }
    const updated = await setTeamQuizCategory(team, category);
    setTeam(updated);
    soundEngine.playClick();
    return updated;
  };

  const saveMissionSuccess = async (
    missionId: MissionId,
    answer: unknown,
    score = 100,
    isCorrect = true
  ): Promise<TeamDocument> => {
    if (!team) {
      throw new Error('No active team session.');
    }
    const updated = await completeMissionService(team, missionId, answer, score, isCorrect);
    setTeam(updated);
    if (isCorrect) {
      soundEngine.playMissionComplete();
    } else {
      soundEngine.playError();
    }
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
        globalEventState,
        roundSettings,
        roundTimers,
        round1CategoryStatus,
        round3Config,
        loading,
        soundEnabled,
        toggleSound,
        joinTeam,
        selectQuizCategory,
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
