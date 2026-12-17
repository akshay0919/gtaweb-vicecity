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
  locked?: boolean;
  isCorrect?: boolean;
  score: number;
  submittedAt: number | null;
  answer: unknown;
}

export function isMissionSingleAttempt(missionId: MissionId): boolean {
  return missionId === 'mission2';
}

export function isMissionLocked(
  entry?: MissionProgressEntry | null,
  missionId?: MissionId
): boolean {
  if (missionId && !isMissionSingleAttempt(missionId)) {
    return false;
  }
  return Boolean(entry && (entry.locked || entry.completed || entry.submittedAt !== null));
}

export function isMissionWrongLocked(
  entry?: MissionProgressEntry | null,
  missionId?: MissionId
): boolean {
  return Boolean(isMissionLocked(entry, missionId) && !entry?.completed);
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
  quizCategory?: QuizCategory | null;
  round3Qualified?: boolean;
  missions: MissionsMap;
}

export interface BuildingMeta {
  id: MissionId | 'vault';
  number?: number;
  buildingName: string;
  missionTitle: string;
  category: string;
  difficulty: 'Easy' | 'Easy+' | 'Easy–Medium' | 'Medium' | 'Medium+' | 'Creative' | 'Final';
  suggestedTime?: string;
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
export const ROUND1_DEFAULT_DURATION_MS = 30 * 60 * 1000; // 30 minutes
export const TOTAL_MISSIONS = 8;
export const PROGRESS_PER_MISSION = 100 / TOTAL_MISSIONS; // 12.5%

export type EventStatus = 'waiting' | 'running' | 'paused' | 'ended';

export interface EventConfig {
  status: EventStatus;
  startedAt: number | null;
  durationMs: number;
  pausedRemainingMs?: number | null;
}

// Two-Round Event Management Types
export type RoundControlStatus = 'locked' | 'unlocked' | 'active' | 'ended';

export interface GlobalEventState {
  id: string;
  round1Status: RoundControlStatus;
  round1StartedAt: number | null;
  round1DurationMs: number;
  round2Status: RoundControlStatus;
  round2StartedAt: number | null;
  round2DurationMs: number;
  round2PausedRemainingMs?: number | null;
  updatedAt: number;
}

export interface RoundSetting {
  id: 'round1' | 'round2';
  title: string;
  description: string;
  durationMinutes: number;
  totalQuestions: number;
  perQuestionSeconds?: number;
  updatedAt: number;
}

export type RoundTimerStatus = 'idle' | 'running' | 'paused' | 'ended';

export interface RoundTimer {
  roundName: 'round1' | 'round2';
  configuredDuration: number; // seconds
  remainingTime: number; // seconds
  startedAt: number | null; // epoch ms
  pausedAt: number | null; // epoch ms
  endedAt: number | null; // epoch ms
  status: RoundTimerStatus;
  updatedAt: number;
}

// Round 3 Challenge Assignment Types
export type Round3Status = 'locked' | 'unlocked' | 'active';

export interface Round3Config {
  status: Round3Status;
  cardCount: number;
  shuffleSeed: number;
  startedAt: number | null;
  updatedAt: number;
}

export interface Round3Assignment {
  id: string;
  teamId: string;
  teamName: string;
  selectedCardNumber: number;
  assignedProblemNumber: number;
  assignedProblemId: string;
  createdAt: number;
}
export type QuizCategory = 'first_year' | 'second_year';
export type QuizOptionKey = 'A' | 'B' | 'C' | 'D';

export interface QuizQuestionResultEntry {
  questionId: string;
  selectedOption: QuizOptionKey | null;
  status: 'correct' | 'wrong' | 'not_answered';
  points: number;
}

export type QuizSnapshotValue = QuizOptionKey | 'NOT_ANSWERED' | QuizQuestionResultEntry;

export interface QuizQuestion {
  id: string;
  category: QuizCategory;
  orderIndex: number;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: QuizOptionKey;
  points: number;
  createdAt: number;
}

export interface QuizAttempt {
  id: string;
  teamId: string;
  teamName: string;
  category: QuizCategory;
  score: number;
  manualAdjustment: number;
  totalQuestions: number;
  startedAt: number;
  submittedAt: number | null;
  timeTakenSec: number;
  completed: boolean;
  answersSnapshot: Record<string, QuizSnapshotValue>;
}

export interface QuizAnswerRecord {
  id: string;
  attemptId: string;
  teamId: string;
  questionId: string;
  category: QuizCategory;
  selectedOption: QuizOptionKey;
  isCorrect: boolean;
  updatedAt: number;
}

export function createEmptyMissions(): MissionsMap {
  return {
    mission1: { completed: false, locked: false, isCorrect: false, score: 0, submittedAt: null, answer: null },
    mission2: { completed: false, locked: false, isCorrect: false, score: 0, submittedAt: null, answer: null },
    mission3: { completed: false, locked: false, isCorrect: false, score: 0, submittedAt: null, answer: null },
    mission4: { completed: false, locked: false, isCorrect: false, score: 0, submittedAt: null, answer: null },
    mission5: { completed: false, locked: false, isCorrect: false, score: 0, submittedAt: null, answer: null },
    mission6: { completed: false, locked: false, isCorrect: false, score: 0, submittedAt: null, answer: null },
    mission7: { completed: false, locked: false, isCorrect: false, score: 0, submittedAt: null, answer: null },
    mission8: { completed: false, locked: false, isCorrect: false, score: 0, submittedAt: null, answer: null },
  };
}
