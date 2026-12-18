import { isSupabaseConfigured, supabase } from './supabase';
import type { GlobalEventState, RoundTimer, RoundTimerStatus } from '../types/game';
import { saveGlobalEventState } from './eventService';

interface RoundTimerRow {
  round_name: 'round1' | 'round2';
  configured_duration: number;
  remaining_time: number;
  started_at: number | null;
  paused_at: number | null;
  ended_at: number | null;
  status: RoundTimerStatus;
  updated_at: number;
}

export const DEFAULT_ROUND_TIMERS: Record<'round1' | 'round2', RoundTimer> = {
  round1: {
    roundName: 'round1',
    configuredDuration: 1800,
    remainingTime: 1800,
    startedAt: null,
    pausedAt: null,
    endedAt: null,
    status: 'idle',
    updatedAt: Date.now(),
  },
  round2: {
    roundName: 'round2',
    configuredDuration: 3600,
    remainingTime: 3600,
    startedAt: null,
    pausedAt: null,
    endedAt: null,
    status: 'idle',
    updatedAt: Date.now(),
  },
};

// In-memory store only used when Supabase is not configured (zero localStorage for event timers)
let memoryTimers: Record<'round1' | 'round2', RoundTimer> = {
  round1: { ...DEFAULT_ROUND_TIMERS.round1 },
  round2: { ...DEFAULT_ROUND_TIMERS.round2 },
};
const MEMORY_TIMER_EVENT = 'gta-memory-round-timers-updated';
let timerSeq = 0;

function mapTimerRow(row: RoundTimerRow): RoundTimer {
  return {
    roundName: row.round_name,
    configuredDuration: Number(row.configured_duration ?? 1800),
    remainingTime: Number(row.remaining_time ?? 1800),
    startedAt: row.started_at != null ? Number(row.started_at) : null,
    pausedAt: row.paused_at != null ? Number(row.paused_at) : null,
    endedAt: row.ended_at != null ? Number(row.ended_at) : null,
    status: row.status ?? 'idle',
    updatedAt: Number(row.updated_at ?? Date.now()),
  };
}

export function computeLiveRemainingMs(timer: RoundTimer, nowMs = Date.now()): number {
  if (timer.status === 'idle') {
    return Math.max(0, timer.configuredDuration * 1000);
  }
  if (timer.status === 'paused') {
    return Math.max(0, timer.remainingTime * 1000);
  }
  if (timer.status === 'ended') {
    return 0;
  }
  const elapsed = timer.startedAt ? Math.max(0, nowMs - timer.startedAt) : 0;
  return Math.max(0, timer.remainingTime * 1000 - elapsed);
}

export function subscribeRoundTimers(
  callback: (timers: Record<'round1' | 'round2', RoundTimer>) => void
): () => void {
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    let active = true;

    let currentTimers: Record<'round1' | 'round2', RoundTimer> = {
      round1: { ...DEFAULT_ROUND_TIMERS.round1 },
      round2: { ...DEFAULT_ROUND_TIMERS.round2 },
    };

    const fetchTimers = async () => {
      if (document.hidden) return;
      const { data, error } = await client.from('round_timers').select('*');
      if (!active || error) return;
      if (!data || data.length === 0) {
        callback({ ...DEFAULT_ROUND_TIMERS });
        return;
      }
      const next: Record<'round1' | 'round2', RoundTimer> = {
        round1: { ...DEFAULT_ROUND_TIMERS.round1 },
        round2: { ...DEFAULT_ROUND_TIMERS.round2 },
      };
      (data as RoundTimerRow[]).forEach((row) => {
        if (row.round_name === 'round1' || row.round_name === 'round2') {
          next[row.round_name] = mapTimerRow(row);
        }
      });
      currentTimers = next;
      callback(currentTimers);
    };

    fetchTimers();

    const channel = client
      .channel(`round-timers-${++timerSeq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'round_timers' },
        (payload) => {
          if (!active) return;
          const row = payload.new as RoundTimerRow | undefined;
          if (row && (row.round_name === 'round1' || row.round_name === 'round2')) {
            currentTimers = {
              ...currentTimers,
              [row.round_name]: mapTimerRow(row),
            };
            callback(currentTimers);
          }
        }
      )
      .subscribe();

    const pollId = window.setInterval(fetchTimers, 15000);

    return () => {
      active = false;
      window.clearInterval(pollId);
      client.removeChannel(channel);
    };
  }

  const emit = () => callback({ ...memoryTimers });
  emit();
  window.addEventListener(MEMORY_TIMER_EVENT, emit);
  return () => {
    window.removeEventListener(MEMORY_TIMER_EVENT, emit);
  };
}

async function upsertRoundTimer(timer: RoundTimer): Promise<RoundTimer> {
  const stamped: RoundTimer = { ...timer, updatedAt: Date.now() };
  if (isSupabaseConfigured && supabase) {
    const row: RoundTimerRow = {
      round_name: stamped.roundName,
      configured_duration: stamped.configuredDuration,
      remaining_time: stamped.remainingTime,
      started_at: stamped.startedAt,
      paused_at: stamped.pausedAt,
      ended_at: stamped.endedAt,
      status: stamped.status,
      updated_at: stamped.updatedAt,
    };
    const { error } = await supabase.from('round_timers').upsert(row);
    if (error) throw new Error(error.message);
    return stamped;
  }

  memoryTimers = { ...memoryTimers, [stamped.roundName]: stamped };
  window.dispatchEvent(new Event(MEMORY_TIMER_EVENT));
  return stamped;
}

export async function setRoundTimerDuration(
  roundName: 'round1' | 'round2',
  durationMinutes: number,
  currentTimer: RoundTimer,
  globalState?: GlobalEventState
): Promise<RoundTimer> {
  const seconds = Math.max(60, Math.round(durationMinutes * 60));
  const isIdle = currentTimer.status === 'idle';
  const next: RoundTimer = {
    ...currentTimer,
    configuredDuration: seconds,
    remainingTime: isIdle ? seconds : currentTimer.remainingTime,
  };
  const saved = await upsertRoundTimer(next);

  // Sync duration_minutes into round_settings and event_state in Supabase
  if (isSupabaseConfigured && supabase) {
    await supabase
      .from('round_settings')
      .update({ duration_minutes: Math.round(durationMinutes), updated_at: Date.now() })
      .eq('id', roundName);
  }
  if (globalState && isIdle) {
    await saveGlobalEventState(
      roundName === 'round1'
        ? { ...globalState, round1DurationMs: seconds * 1000 }
        : { ...globalState, round2DurationMs: seconds * 1000 }
    );
  }

  return saved;
}

export async function startRoundTimer(
  roundName: 'round1' | 'round2',
  currentTimer: RoundTimer,
  globalState: GlobalEventState
): Promise<{ timer: RoundTimer; globalState: GlobalEventState }> {
  const now = Date.now();
  const nextTimer = await upsertRoundTimer({
    ...currentTimer,
    remainingTime: currentTimer.configuredDuration,
    startedAt: now,
    pausedAt: null,
    endedAt: null,
    status: 'running',
  });

  const nextGlobal = await saveGlobalEventState(
    roundName === 'round1'
      ? {
          ...globalState,
          round1Status: 'active',
          round1StartedAt: now,
          round1DurationMs: currentTimer.configuredDuration * 1000,
        }
      : {
          ...globalState,
          round2Status: 'active',
          round2StartedAt: now,
          round2DurationMs: currentTimer.configuredDuration * 1000,
          round2PausedRemainingMs: null,
        }
  );

  return { timer: nextTimer, globalState: nextGlobal };
}

export async function pauseRoundTimer(
  roundName: 'round1' | 'round2',
  currentTimer: RoundTimer,
  globalState: GlobalEventState
): Promise<{ timer: RoundTimer; globalState: GlobalEventState }> {
  const now = Date.now();
  const remainingSec = Math.max(0, Math.ceil(computeLiveRemainingMs(currentTimer, now) / 1000));
  const nextTimer = await upsertRoundTimer({
    ...currentTimer,
    remainingTime: remainingSec,
    pausedAt: now,
    status: 'paused',
  });

  let nextGlobal = globalState;
  if (roundName === 'round2') {
    nextGlobal = await saveGlobalEventState({
      ...globalState,
      round2PausedRemainingMs: remainingSec * 1000,
    });
    if (isSupabaseConfigured && supabase) {
      await supabase.from('event_config').upsert({
        id: 'config',
        status: 'paused',
        started_at: currentTimer.startedAt,
        duration_ms: remainingSec * 1000,
        paused_remaining_ms: remainingSec * 1000,
      });
    }
  }

  return { timer: nextTimer, globalState: nextGlobal };
}

export async function resumeRoundTimer(
  roundName: 'round1' | 'round2',
  currentTimer: RoundTimer,
  globalState: GlobalEventState
): Promise<{ timer: RoundTimer; globalState: GlobalEventState }> {
  const now = Date.now();
  const nextTimer = await upsertRoundTimer({
    ...currentTimer,
    startedAt: now,
    pausedAt: null,
    status: 'running',
  });

  const nextGlobal = await saveGlobalEventState(
    roundName === 'round1'
      ? {
          ...globalState,
          round1Status: 'active',
          round1StartedAt: now,
          round1DurationMs: currentTimer.remainingTime * 1000,
        }
      : {
          ...globalState,
          round2Status: 'active',
          round2StartedAt: now,
          round2DurationMs: currentTimer.remainingTime * 1000,
          round2PausedRemainingMs: null,
        }
  );

  return { timer: nextTimer, globalState: nextGlobal };
}

export async function endRoundTimer(
  roundName: 'round1' | 'round2',
  currentTimer: RoundTimer,
  globalState: GlobalEventState
): Promise<{ timer: RoundTimer; globalState: GlobalEventState }> {
  const now = Date.now();
  const nextTimer = await upsertRoundTimer({
    ...currentTimer,
    remainingTime: 0,
    endedAt: now,
    status: 'ended',
  });

  const nextGlobal = await saveGlobalEventState(
    roundName === 'round1'
      ? { ...globalState, round1Status: 'ended' }
      : { ...globalState, round2Status: 'ended', round2PausedRemainingMs: null }
  );

  return { timer: nextTimer, globalState: nextGlobal };
}

export async function resetRoundTimer(
  roundName: 'round1' | 'round2',
  currentTimer: RoundTimer,
  globalState: GlobalEventState
): Promise<{ timer: RoundTimer; globalState: GlobalEventState }> {
  const nextTimer = await upsertRoundTimer({
    ...currentTimer,
    remainingTime: currentTimer.configuredDuration,
    startedAt: null,
    pausedAt: null,
    endedAt: null,
    status: 'idle',
  });

  const nextGlobal = await saveGlobalEventState(
    roundName === 'round1'
      ? {
          ...globalState,
          round1Status: globalState.round1Status === 'locked' ? 'locked' : 'unlocked',
          round1StartedAt: null,
          round1DurationMs: currentTimer.configuredDuration * 1000,
        }
      : {
          ...globalState,
          round2Status: globalState.round2Status === 'locked' ? 'locked' : 'unlocked',
          round2StartedAt: null,
          round2DurationMs: currentTimer.configuredDuration * 1000,
          round2PausedRemainingMs: null,
        }
  );

  return { timer: nextTimer, globalState: nextGlobal };
}
