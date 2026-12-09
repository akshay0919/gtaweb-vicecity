import { isSupabaseConfigured, supabase } from './supabase';
import {
  HEIST_DURATION_MS,
  ROUND1_DEFAULT_DURATION_MS,
  type EventStatus,
  type GlobalEventState,
  type RoundControlStatus,
  type RoundSetting,
} from '../types/game';

interface EventStateRow {
  id: string;
  round1_status: RoundControlStatus;
  round1_started_at: number | null;
  round1_duration_ms: number;
  round2_status: RoundControlStatus;
  round2_started_at: number | null;
  round2_duration_ms: number;
  round2_paused_remaining_ms: number | null;
  updated_at: number;
}

interface RoundSettingRow {
  id: string;
  title: string;
  description: string;
  duration_minutes: number;
  total_questions: number;
  updated_at: number;
}

const ROUND1_QUESTION_TIMER_ID = 'round1_q_timer';
export const DEFAULT_ROUND1_QUESTION_SECONDS = 60;

const LOCAL_EVENT_STATE_KEY = 'gta_vice_global_event_state_v1';
const LOCAL_EVENT_STATE_UPDATED = 'gta-local-event-state-updated';
const LOCAL_ROUND_SETTINGS_KEY = 'gta_vice_round_settings_v1';
const LOCAL_ROUND_SETTINGS_UPDATED = 'gta-local-round-settings-updated';
const LOCAL_EVENT_KEY = 'gta_vice_event_config_v1';
const LOCAL_EVENT_UPDATED = 'gta-local-event-updated';

let eventSeq = 0;

export const DEFAULT_GLOBAL_EVENT_STATE: GlobalEventState = {
  id: 'global',
  round1Status: 'locked',
  round1StartedAt: null,
  round1DurationMs: ROUND1_DEFAULT_DURATION_MS,
  round2Status: 'locked',
  round2StartedAt: null,
  round2DurationMs: HEIST_DURATION_MS,
  round2PausedRemainingMs: null,
  updatedAt: Date.now(),
};

export const DEFAULT_ROUND_SETTINGS: Record<'round1' | 'round2', RoundSetting> = {
  round1: {
    id: 'round1',
    title: 'Round 1 – Quiz',
    description: '30 rapid-fire AI, coding, and tech MCQs with per-question timer & auto-save.',
    durationMinutes: 30,
    totalQuestions: 30,
    perQuestionSeconds: DEFAULT_ROUND1_QUESTION_SECONDS,
    updatedAt: Date.now(),
  },
  round2: {
    id: 'round2',
    title: 'Round 2 – Vice City Heist',
    description: '8 non-linear Leonida district missions before the clock runs out.',
    durationMinutes: 60,
    totalQuestions: 8,
    updatedAt: Date.now(),
  },
};

function mapEventStateRow(row: EventStateRow): GlobalEventState {
  return {
    id: row.id ?? 'global',
    round1Status: row.round1_status ?? 'locked',
    round1StartedAt: row.round1_started_at != null ? Number(row.round1_started_at) : null,
    round1DurationMs: Number(row.round1_duration_ms ?? ROUND1_DEFAULT_DURATION_MS),
    round2Status: row.round2_status ?? 'locked',
    round2StartedAt: row.round2_started_at != null ? Number(row.round2_started_at) : null,
    round2DurationMs: Number(row.round2_duration_ms ?? HEIST_DURATION_MS),
    round2PausedRemainingMs:
      row.round2_paused_remaining_ms != null ? Number(row.round2_paused_remaining_ms) : null,
    updatedAt: Number(row.updated_at ?? Date.now()),
  };
}

function mapRoundSettingRow(row: RoundSettingRow): RoundSetting {
  return {
    id: row.id as 'round1' | 'round2',
    title: row.title,
    description: row.description,
    durationMinutes: Number(row.duration_minutes),
    totalQuestions: Number(row.total_questions),
    perQuestionSeconds: row.id === 'round1' ? DEFAULT_ROUND1_QUESTION_SECONDS : undefined,
    updatedAt: Number(row.updated_at ?? Date.now()),
  };
}

function readLocalGlobalState(): GlobalEventState {
  try {
    const raw = localStorage.getItem(LOCAL_EVENT_STATE_KEY);
    return raw ? (JSON.parse(raw) as GlobalEventState) : DEFAULT_GLOBAL_EVENT_STATE;
  } catch {
    return DEFAULT_GLOBAL_EVENT_STATE;
  }
}

function writeLocalGlobalState(state: GlobalEventState): void {
  localStorage.setItem(LOCAL_EVENT_STATE_KEY, JSON.stringify(state));
  window.dispatchEvent(new Event(LOCAL_EVENT_STATE_UPDATED));
}

function readLocalRoundSettings(): Record<'round1' | 'round2', RoundSetting> {
  try {
    const raw = localStorage.getItem(LOCAL_ROUND_SETTINGS_KEY);
    return raw
      ? (JSON.parse(raw) as Record<'round1' | 'round2', RoundSetting>)
      : DEFAULT_ROUND_SETTINGS;
  } catch {
    return DEFAULT_ROUND_SETTINGS;
  }
}

function writeLocalRoundSettings(settings: Record<'round1' | 'round2', RoundSetting>): void {
  localStorage.setItem(LOCAL_ROUND_SETTINGS_KEY, JSON.stringify(settings));
  window.dispatchEvent(new Event(LOCAL_ROUND_SETTINGS_UPDATED));
}

function mapRound2ToLegacyStatus(status: RoundControlStatus): EventStatus {
  if (status === 'active') return 'running';
  if (status === 'ended') return 'ended';
  return 'waiting';
}

async function syncLegacyRound2Config(next: GlobalEventState): Promise<void> {
  const legacyStatus = mapRound2ToLegacyStatus(next.round2Status);
  if (isSupabaseConfigured && supabase) {
    await supabase.from('event_config').upsert({
      id: 'config',
      status: legacyStatus,
      started_at: next.round2StartedAt,
      duration_ms: next.round2DurationMs,
      paused_remaining_ms: next.round2PausedRemainingMs ?? null,
    });
  } else {
    localStorage.setItem(
      LOCAL_EVENT_KEY,
      JSON.stringify({
        status: legacyStatus,
        startedAt: next.round2StartedAt,
        durationMs: next.round2DurationMs,
        pausedRemainingMs: next.round2PausedRemainingMs ?? null,
      })
    );
    window.dispatchEvent(new Event(LOCAL_EVENT_UPDATED));
  }
}

export function subscribeGlobalEventState(
  callback: (state: GlobalEventState) => void
): () => void {
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    let active = true;
    const fetchState = async () => {
      const { data, error } = await client
        .from('event_state')
        .select('*')
        .eq('id', 'global')
        .maybeSingle<EventStateRow>();
      if (!active) return;
      if (error || !data) {
        callback(DEFAULT_GLOBAL_EVENT_STATE);
      } else {
        callback(mapEventStateRow(data));
      }
    };
    fetchState();

    const channel = client
      .channel(`global-event-state-${++eventSeq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'event_state', filter: 'id=eq.global' },
        () => {
          fetchState();
        }
      )
      .subscribe();

    const pollId = window.setInterval(fetchState, 4000);

    return () => {
      active = false;
      window.clearInterval(pollId);
      client.removeChannel(channel);
    };
  }

  const emit = () => callback(readLocalGlobalState());
  emit();
  window.addEventListener(LOCAL_EVENT_STATE_UPDATED, emit);
  window.addEventListener('storage', emit);
  return () => {
    window.removeEventListener(LOCAL_EVENT_STATE_UPDATED, emit);
    window.removeEventListener('storage', emit);
  };
}

export async function saveGlobalEventState(next: GlobalEventState): Promise<GlobalEventState> {
  const stamped: GlobalEventState = { ...next, updatedAt: Date.now() };
  if (isSupabaseConfigured && supabase) {
    const row: EventStateRow = {
      id: 'global',
      round1_status: stamped.round1Status,
      round1_started_at: stamped.round1StartedAt,
      round1_duration_ms: stamped.round1DurationMs,
      round2_status: stamped.round2Status,
      round2_started_at: stamped.round2StartedAt,
      round2_duration_ms: stamped.round2DurationMs,
      round2_paused_remaining_ms: stamped.round2PausedRemainingMs ?? null,
      updated_at: stamped.updatedAt,
    };
    const { error } = await supabase.from('event_state').upsert(row);
    if (error) throw new Error(error.message);
  } else {
    writeLocalGlobalState(stamped);
  }

  await syncLegacyRound2Config(stamped);
  return stamped;
}

export async function setRoundControlStatus(
  round: 'round1' | 'round2',
  status: RoundControlStatus,
  current: GlobalEventState,
  durationMinutesOverride?: number
): Promise<GlobalEventState> {
  const next: GlobalEventState = { ...current, updatedAt: Date.now() };

  if (round === 'round1') {
    const durationMs =
      durationMinutesOverride != null
        ? durationMinutesOverride * 60 * 1000
        : current.round1DurationMs;
    next.round1Status = status;
    next.round1DurationMs = durationMs;
    if (status === 'active') {
      next.round1StartedAt = Date.now();
    } else if (status === 'locked' || status === 'unlocked') {
      next.round1StartedAt = null;
    }
  } else {
    const durationMs =
      durationMinutesOverride != null
        ? durationMinutesOverride * 60 * 1000
        : current.round2DurationMs;
    next.round2Status = status;
    next.round2DurationMs = durationMs;
    next.round2PausedRemainingMs = null;
    if (status === 'active') {
      next.round2StartedAt = Date.now();
    } else if (status === 'locked' || status === 'unlocked') {
      next.round2StartedAt = null;
    }
  }

  return saveGlobalEventState(next);
}

export function subscribeRoundSettings(
  callback: (settings: Record<'round1' | 'round2', RoundSetting>) => void
): () => void {
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    let active = true;
    const fetchSettings = async () => {
      const { data, error } = await client.from('round_settings').select('*');
      if (!active) return;
      if (error || !data || data.length === 0) {
        callback(DEFAULT_ROUND_SETTINGS);
        return;
      }
      const mapped = {
        round1: { ...DEFAULT_ROUND_SETTINGS.round1 },
        round2: { ...DEFAULT_ROUND_SETTINGS.round2 },
      };
      let perQuestionSec = DEFAULT_ROUND1_QUESTION_SECONDS;
      (data as RoundSettingRow[]).forEach((row) => {
        if (row.id === ROUND1_QUESTION_TIMER_ID) {
          perQuestionSec = Math.max(5, Number(row.duration_minutes) || DEFAULT_ROUND1_QUESTION_SECONDS);
        } else if (row.id === 'round1' || row.id === 'round2') {
          mapped[row.id] = mapRoundSettingRow(row);
        }
      });
      mapped.round1 = { ...mapped.round1, perQuestionSeconds: perQuestionSec };
      callback(mapped);
    };
    fetchSettings();

    const channel = client
      .channel(`round-settings-${++eventSeq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'round_settings' },
        () => {
          fetchSettings();
        }
      )
      .subscribe();

    const pollId = window.setInterval(fetchSettings, 6000);

    return () => {
      active = false;
      window.clearInterval(pollId);
      client.removeChannel(channel);
    };
  }

  const emit = () => callback(readLocalRoundSettings());
  emit();
  window.addEventListener(LOCAL_ROUND_SETTINGS_UPDATED, emit);
  window.addEventListener('storage', emit);
  return () => {
    window.removeEventListener(LOCAL_ROUND_SETTINGS_UPDATED, emit);
    window.removeEventListener('storage', emit);
  };
}

export async function saveRoundSetting(
  setting: RoundSetting,
  currentState?: GlobalEventState
): Promise<RoundSetting> {
  const updated: RoundSetting = { ...setting, updatedAt: Date.now() };

  if (isSupabaseConfigured && supabase) {
    const row: RoundSettingRow = {
      id: updated.id,
      title: updated.title,
      description: updated.description,
      duration_minutes: updated.durationMinutes,
      total_questions: updated.totalQuestions,
      updated_at: updated.updatedAt,
    };
    const { error } = await supabase.from('round_settings').upsert(row);
    if (error) throw new Error(error.message);

    if (updated.id === 'round1') {
      const qSec = Math.max(
        5,
        Math.round(updated.perQuestionSeconds ?? DEFAULT_ROUND1_QUESTION_SECONDS)
      );
      const timerRow: RoundSettingRow = {
        id: ROUND1_QUESTION_TIMER_ID,
        title: 'Round 1 Per-Question Timer (sec)',
        description: 'Stores Round 1 per-question timer duration in seconds inside duration_minutes.',
        duration_minutes: qSec,
        total_questions: updated.totalQuestions,
        updated_at: updated.updatedAt,
      };
      const { error: qTimerErr } = await supabase.from('round_settings').upsert(timerRow);
      if (qTimerErr) throw new Error(qTimerErr.message);
      updated.perQuestionSeconds = qSec;
    }
  } else {
    const all = readLocalRoundSettings();
    all[updated.id] = updated;
    writeLocalRoundSettings(all);
  }

  // If round has not started yet, reflect updated duration onto event_state immediately
  if (currentState) {
    if (updated.id === 'round1' && currentState.round1Status !== 'active') {
      await saveGlobalEventState({
        ...currentState,
        round1DurationMs: updated.durationMinutes * 60 * 1000,
      });
    } else if (updated.id === 'round2' && currentState.round2Status !== 'active') {
      await saveGlobalEventState({
        ...currentState,
        round2DurationMs: updated.durationMinutes * 60 * 1000,
      });
    }
  }

  return updated;
}
