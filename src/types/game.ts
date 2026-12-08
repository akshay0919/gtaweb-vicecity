export type MissionId =
  | 'mission1'
  | 'mission2'
  | 'mission3'
  | 'mission4'
  | 'mission5'
  | 'mission6'
  | 'mission7'
  | 'mission8';

export interface MissionProgressEntry {
  completed: boolean;
  score: number;
  submittedAt: number | null;
  answer: unknown;
}

export type MissionsMap = Record<MissionId, MissionProgressEntry>;

export interface TeamDocument {
  id: string;
  name: string;
  progress: number; // 0 to 100
  missionsCompleted: number; // 0 to 8
  submitted: boolean;
  createdAt: number;
  submittedAt: number | null;
  manualScore: number;
  missions: MissionsMap;
}

export interface BuildingMeta {
  id: MissionId | 'vault';
  number?: number;
  buildingName: string;
  missionTitle: string;
  category: string;
  difficulty: 'Easy' | 'Medium' | 'Creative' | 'Final';
  accentColor: 'pink' | 'cyan' | 'sunset' | 'purple' | 'gold';
  shortTag: string;
  description: string;
  instructions: string;
  mapPosition: {
    x: number; // percentage 0..100
    y: number; // percentage 0..100
  };
  district: string;
}

export const HEIST_DURATION_MS = 60 * 60 * 1000; // 60 minutes
export const TOTAL_MISSIONS = 8;
export const PROGRESS_PER_MISSION = 100 / TOTAL_MISSIONS; // 12.5%

export type EventStatus = 'waiting' | 'running' | 'paused' | 'ended';

export interface EventConfig {
  status: EventStatus;
  startedAt: number | null;
  durationMs: number;
  pausedRemainingMs?: number | null;
}

export function createEmptyMissions(): MissionsMap {
  return {
    mission1: { completed: false, score: 0, submittedAt: null, answer: null },
    mission2: { completed: false, score: 0, submittedAt: null, answer: null },
    mission3: { completed: false, score: 0, submittedAt: null, answer: null },
    mission4: { completed: false, score: 0, submittedAt: null, answer: null },
    mission5: { completed: false, score: 0, submittedAt: null, answer: null },
    mission6: { completed: false, score: 0, submittedAt: null, answer: null },
    mission7: { completed: false, score: 0, submittedAt: null, answer: null },
    mission8: { completed: false, score: 0, submittedAt: null, answer: null },
  };
}
