import { isSupabaseConfigured, supabase } from './supabase';
import {
  createEmptyMissions,
  HEIST_DURATION_MS,
  isMissionLocked,
  isMissionSingleAttempt,
  PROGRESS_PER_MISSION,
  TOTAL_MISSIONS,
  type EventConfig,
  type EventStatus,
  type MissionId,
  type QuizCategory,
  type TeamDocument,
} from '../types/game';

export interface AuthSessionUser {
  id: string;
  isAnonymous: boolean;
}

interface TeamRow {
  id: string;
  name: string;
  progress: number;
  missions_completed: number;
  submitted: boolean;
  created_at: number;
  submitted_at: number | null;
  manual_score: number;
  quiz_category?: QuizCategory | null;
  round3_qualified?: boolean;
  missions: TeamDocument['missions'];
}

interface EventConfigRow {
  id: string;
  status: EventStatus;
  started_at: number | null;
  duration_ms: number;
  paused_remaining_ms: number | null;
}

const LOCAL_TEAMS_KEY = 'gta_vice_teams_v1';
const LOCAL_ACTIVE_TEAM_KEY = 'gta_vice_active_team_v1';
const LOCAL_DRAFT_PREFIX = 'gta_vice_draft_';
const LOCAL_CLEARED_KEY = 'gta_vice_admin_cleared_v1';
const LOCAL_EVENT_KEY = 'gta_vice_event_config_v1';
const LOCAL_UPDATE_EVENT = 'gta-local-teams-updated';
const LOCAL_EVENT_UPDATED = 'gta-local-event-updated';

let realtimeSeq = 0;

const DEFAULT_EVENT_CONFIG: EventConfig = {
  status: 'waiting',
  startedAt: null,
  durationMs: HEIST_DURATION_MS,
  pausedRemainingMs: null,
};

function mapTeamRow(row: TeamRow): TeamDocument {
  return {
    id: row.id,
    name: row.name,
    progress: Number(row.progress ?? 0),
    missionsCompleted: Number(row.missions_completed ?? 0),
    submitted: Boolean(row.submitted),
    createdAt: Number(row.created_at),
    submittedAt: row.submitted_at != null ? Number(row.submitted_at) : null,
    manualScore: Number(row.manual_score ?? 0),
    quizCategory: row.quiz_category ?? null,
    round3Qualified: Boolean(row.round3_qualified ?? false),
    missions: row.missions ?? createEmptyMissions(),
  };
}

function mapEventRow(row: EventConfigRow): EventConfig {
  return {
    status: row.status ?? 'waiting',
    startedAt: row.started_at != null ? Number(row.started_at) : null,
    durationMs: Number(row.duration_ms ?? HEIST_DURATION_MS),
    pausedRemainingMs:
      row.paused_remaining_ms != null ? Number(row.paused_remaining_ms) : null,
  };
}

function readLocalTeams(): Record<string, TeamDocument> {
  try {
    const raw = localStorage.getItem(LOCAL_TEAMS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, TeamDocument>) : {};
  } catch {
    return {};
  }
}

function writeLocalTeams(teams: Record<string, TeamDocument>) {
  localStorage.setItem(LOCAL_TEAMS_KEY, JSON.stringify(teams));
  window.dispatchEvent(new Event(LOCAL_UPDATE_EVENT));
}

function computeStats(missions: TeamDocument['missions']) {
  const completedCount = Object.values(missions).filter((m) => m.completed).length;
  const clampedCount = Math.min(completedCount, TOTAL_MISSIONS);
  const progress = Math.round(clampedCount * PROGRESS_PER_MISSION * 10) / 10;
  return { missionsCompleted: clampedCount, progress };
}

export function subscribeAuthUser(
  callback: (user: AuthSessionUser | null) => void
): () => void {
  if (!isSupabaseConfigured || !supabase) {
    callback(null);
    return () => {};
  }

  supabase.auth.getSession().then(({ data }) => {
    const u = data.session?.user;
    callback(u ? { id: u.id, isAnonymous: Boolean(u.is_anonymous) } : null);
  });

  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    const u = session?.user;
    callback(u ? { id: u.id, isAnonymous: Boolean(u.is_anonymous) } : null);
  });

  return () => {
    data.subscription.unsubscribe();
  };
}

export async function joinHeistTeam(teamName: string): Promise<TeamDocument> {
  const cleanName = teamName.trim();
  if (!cleanName) {
    throw new Error('Please enter a valid Team Name.');
  }

  if (isSupabaseConfigured && supabase) {
    let uid: string | null = null;
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session?.user?.is_anonymous) {
      uid = sessionData.session.user.id;
    } else {
      const { data: authData, error: authErr } = await supabase.auth.signInAnonymously();
      if (authErr || !authData.user) {
        throw new Error(authErr?.message ?? 'Supabase Anonymous Sign-In failed.');
      }
      uid = authData.user.id;
    }

    const { data: existing, error: fetchErr } = await supabase
      .from('teams')
      .select('*')
      .eq('id', uid)
      .maybeSingle<TeamRow>();

    if (fetchErr) {
      throw new Error(fetchErr.message);
    }

    if (existing) {
      const { data: updated, error: updateErr } = await supabase
        .from('teams')
        .update({ name: cleanName })
        .eq('id', uid)
        .select()
        .single<TeamRow>();
      if (updateErr) throw new Error(updateErr.message);
      localStorage.setItem(LOCAL_ACTIVE_TEAM_KEY, uid);
      return mapTeamRow(updated);
    }

    if (!existing) {
      clearMissionDrafts();
    }

    const createdAt = Date.now();
    const emptyMissions = createEmptyMissions();
    const insertRow: TeamRow = {
      id: uid,
      name: cleanName,
      progress: 0,
      missions_completed: 0,
      submitted: false,
      created_at: createdAt,
      submitted_at: null,
      manual_score: 0,
      missions: emptyMissions,
    };

    const { error: insertErr } = await supabase.from('teams').insert(insertRow);
    if (insertErr) throw new Error(insertErr.message);

    localStorage.setItem(LOCAL_ACTIVE_TEAM_KEY, uid);
    return mapTeamRow(insertRow);
  }

  // Local fallback mode when Supabase env vars are not provided
  localStorage.removeItem(LOCAL_CLEARED_KEY);
  const existingId = localStorage.getItem(LOCAL_ACTIVE_TEAM_KEY);
  const teams = readLocalTeams();

  if (existingId && teams[existingId] && !teams[existingId].submitted) {
    teams[existingId] = { ...teams[existingId], name: cleanName };
    writeLocalTeams(teams);
    return teams[existingId];
  }

  clearMissionDrafts();
  const uid = `team_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const newTeam: TeamDocument = {
    id: uid,
    name: cleanName,
    progress: 0,
    missionsCompleted: 0,
    submitted: false,
    createdAt: Date.now(),
    submittedAt: null,
    manualScore: 0,
    quizCategory: null,
    round3Qualified: false,
    missions: createEmptyMissions(),
  };
  teams[uid] = newTeam;
  writeLocalTeams(teams);
  localStorage.setItem(LOCAL_ACTIVE_TEAM_KEY, uid);
  return newTeam;
}

export async function setTeamQuizCategory(
  team: TeamDocument,
  category: QuizCategory
): Promise<TeamDocument> {
  // Participants cannot switch categories after selecting/starting
  if (team.quizCategory) {
    return team;
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('teams')
      .update({ quiz_category: category })
      .eq('id', team.id)
      .select()
      .single<TeamRow>();
    if (error) throw new Error(error.message);
    return mapTeamRow(data);
  }

  const teams = readLocalTeams();
  const updated: TeamDocument = { ...team, quizCategory: category };
  teams[team.id] = updated;
  writeLocalTeams(teams);
  return updated;
}

export function getStoredTeamId(): string | null {
  return localStorage.getItem(LOCAL_ACTIVE_TEAM_KEY);
}

export async function loadTeamById(teamId: string): Promise<TeamDocument | null> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .eq('id', teamId)
      .maybeSingle<TeamRow>();
    if (error || !data) return null;
    return mapTeamRow(data);
  }
  const teams = readLocalTeams();
  return teams[teamId] ?? null;
}

export function subscribeTeam(
  teamId: string,
  callback: (team: TeamDocument | null) => void
): () => void {
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    let active = true;
    const fetchCurrent = async () => {
      if (document.hidden) return;
      const { data, error } = await client
        .from('teams')
        .select('*')
        .eq('id', teamId)
        .maybeSingle<TeamRow>();
      if (active && !error) {
        if (!data) {
          clearMissionDrafts();
        }
        callback(data ? mapTeamRow(data) : null);
      }
    };
    fetchCurrent();

    const channel = client
      .channel(`team-${teamId}-${++realtimeSeq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'teams', filter: `id=eq.${teamId}` },
        (payload) => {
          if (!active) return;
          if (payload.eventType === 'DELETE') {
            clearMissionDrafts();
            callback(null);
            return;
          }
          const row = payload.new as TeamRow | undefined;
          if (row && row.id) {
            callback(mapTeamRow(row));
          }
        }
      )
      .subscribe();

    const pollId = window.setInterval(fetchCurrent, 20000);

    return () => {
      active = false;
      window.clearInterval(pollId);
      client.removeChannel(channel);
    };
  }

  const emit = () => {
    const teams = readLocalTeams();
    callback(teams[teamId] ?? null);
  };
  emit();
  window.addEventListener(LOCAL_UPDATE_EVENT, emit);
  window.addEventListener('storage', emit);
  return () => {
    window.removeEventListener(LOCAL_UPDATE_EVENT, emit);
    window.removeEventListener('storage', emit);
  };
}

export async function completeMission(
  team: TeamDocument,
  missionId: MissionId,
  answer: unknown,
  score = 100,
  isCorrect = true
): Promise<TeamDocument> {
  const singleAttempt = isMissionSingleAttempt(missionId);
  if (singleAttempt && isMissionLocked(team.missions?.[missionId], missionId)) {
    throw new Error('Mission 2 is locked after one submission and cannot be resubmitted.');
  }

  let baseMissions = team.missions;
  if (isSupabaseConfigured && supabase) {
    const { data: latestRow } = await supabase
      .from('teams')
      .select('missions')
      .eq('id', team.id)
      .maybeSingle<{ missions: TeamDocument['missions'] }>();
    if (latestRow?.missions) {
      if (singleAttempt && isMissionLocked(latestRow.missions[missionId], missionId)) {
        throw new Error('Mission 2 is already locked in Supabase and cannot be resubmitted.');
      }
      baseMissions = latestRow.missions;
    }
  }

  const updatedMissions = {
    ...baseMissions,
    [missionId]: {
      completed: isCorrect,
      locked: singleAttempt,
      isCorrect,
      score: isCorrect ? score : 0,
      submittedAt: Date.now(),
      answer,
    },
  };
  const { missionsCompleted, progress } = computeStats(updatedMissions);
  const updatedTeam: TeamDocument = {
    ...team,
    missions: updatedMissions,
    missionsCompleted,
    progress,
  };

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('teams')
      .update({
        missions: updatedMissions,
        missions_completed: missionsCompleted,
        progress,
      })
      .eq('id', team.id);
    if (error) throw new Error(error.message);
    return updatedTeam;
  }

  const teams = readLocalTeams();
  teams[team.id] = updatedTeam;
  writeLocalTeams(teams);
  return updatedTeam;
}

export async function submitFinalHeist(team: TeamDocument): Promise<TeamDocument> {
  const { missionsCompleted, progress } = computeStats(team.missions);
  const submittedAt = Date.now();
  const updatedTeam: TeamDocument = {
    ...team,
    missionsCompleted,
    progress,
    submitted: true,
    submittedAt,
  };

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('teams')
      .update({
        missions_completed: missionsCompleted,
        progress,
        submitted: true,
        submitted_at: submittedAt,
      })
      .eq('id', team.id);
    if (error) throw new Error(error.message);
    return updatedTeam;
  }

  const teams = readLocalTeams();
  teams[team.id] = updatedTeam;
  writeLocalTeams(teams);
  return updatedTeam;
}

export async function leaveTeamSession(): Promise<void> {
  localStorage.removeItem(LOCAL_ACTIVE_TEAM_KEY);
  clearMissionDrafts();
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
  }
}

// Autosave mission draft locally so teams never lose typed work on accidental tab refresh
export function clearMissionDrafts(): void {
  try {
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith(LOCAL_DRAFT_PREFIX)) {
        localStorage.removeItem(k);
      }
    });
  } catch {
    // Ignore storage access errors
  }
}

export function saveMissionDraft(teamId: string, missionId: MissionId, draft: unknown): void {
  try {
    localStorage.setItem(`${LOCAL_DRAFT_PREFIX}${teamId}_${missionId}`, JSON.stringify(draft));
  } catch {
    // Ignore quota errors
  }
}

export function loadMissionDraft<T>(teamId: string, missionId: MissionId): T | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_DRAFT_PREFIX}${teamId}_${missionId}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

// Admin & Leaderboard operations
export function subscribeAllTeams(
  callback: (teams: TeamDocument[]) => void,
  options?: { realtime?: boolean }
): () => void {
  const enableRealtime = options?.realtime ?? true;
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    let active = true;
    let currentTeams: TeamDocument[] = [];
    let debounceTimer: number | null = null;

    const fetchAll = async () => {
      if (document.hidden && currentTeams.length > 0) return;
      const { data, error } = await client
        .from('teams')
        .select('*')
        .order('created_at', { ascending: false });
      if (active && !error) {
        currentTeams = ((data as TeamRow[] | null) ?? []).map(mapTeamRow);
        callback(currentTeams);
      }
    };
    fetchAll();

    const channel = enableRealtime
      ? client
          .channel(`teams-leaderboard-${++realtimeSeq}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'teams' },
            (payload) => {
              if (!active) return;
              if (payload.eventType === 'DELETE') {
                const oldId = (payload.old as { id?: string } | undefined)?.id;
                if (oldId) {
                  currentTeams = currentTeams.filter((t) => t.id !== oldId);
                  callback(currentTeams);
                } else if (debounceTimer === null) {
                  debounceTimer = window.setTimeout(() => {
                    debounceTimer = null;
                    fetchAll();
                  }, 1200);
                }
                return;
              }
              const row = payload.new as TeamRow | undefined;
              if (!row || !row.id) return;
              const mapped = mapTeamRow(row);
              const idx = currentTeams.findIndex((t) => t.id === mapped.id);
              if (idx >= 0) {
                const next = [...currentTeams];
                next[idx] = mapped;
                currentTeams = next;
              } else {
                currentTeams = [mapped, ...currentTeams];
              }
              callback(currentTeams);
            }
          )
          .subscribe()
      : null;

    const pollMs = enableRealtime ? 25000 : 15000 + Math.floor(Math.random() * 4000);
    const pollId = window.setInterval(fetchAll, pollMs);

    return () => {
      active = false;
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      window.clearInterval(pollId);
      if (channel) client.removeChannel(channel);
    };
  }

  const emit = () => {
    const teams = Object.values(readLocalTeams()).sort((a, b) => b.createdAt - a.createdAt);
    callback(teams);
  };
  emit();
  window.addEventListener(LOCAL_UPDATE_EVENT, emit);
  window.addEventListener('storage', emit);
  return () => {
    window.removeEventListener(LOCAL_UPDATE_EVENT, emit);
    window.removeEventListener('storage', emit);
  };
}

export async function updateTeamManualScore(teamId: string, manualScore: number): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('teams')
      .update({ manual_score: manualScore })
      .eq('id', teamId);
    if (error) throw new Error(error.message);
    return;
  }
  const teams = readLocalTeams();
  if (teams[teamId]) {
    teams[teamId] = { ...teams[teamId], manualScore };
    writeLocalTeams(teams);
  }
}

export async function loginAdminWithEmail(email: string, password: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase Auth is not configured. Use the Organizer Passcode instead.');
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}

export async function logoutAdmin(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
  }
}

export async function ensureAdminPasscodeSession(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { data } = await supabase.auth.getSession();
  if (data.session?.user?.is_anonymous) {
    await supabase.auth.signOut();
  }
}

// Global Event Start / Countdown Control
function readLocalEventConfig(): EventConfig {
  try {
    const raw = localStorage.getItem(LOCAL_EVENT_KEY);
    if (!raw) return DEFAULT_EVENT_CONFIG;
    const parsed = JSON.parse(raw) as EventConfig;
    if (parsed.status === 'waiting') {
      return { ...parsed, durationMs: HEIST_DURATION_MS };
    }
    return parsed;
  } catch {
    return DEFAULT_EVENT_CONFIG;
  }
}

function writeLocalEventConfig(config: EventConfig): void {
  localStorage.setItem(LOCAL_EVENT_KEY, JSON.stringify(config));
  window.dispatchEvent(new Event(LOCAL_EVENT_UPDATED));
}

export function subscribeEventConfig(callback: (config: EventConfig) => void): () => void {
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    let active = true;
    const fetchConfig = async () => {
      if (document.hidden) return;
      const { data, error } = await client
        .from('event_config')
        .select('*')
        .eq('id', 'config')
        .maybeSingle<EventConfigRow>();
      if (active && !error) {
        callback(data ? mapEventRow(data) : DEFAULT_EVENT_CONFIG);
      }
    };
    fetchConfig();

    const channel = client
      .channel(`event-config-sync-${++realtimeSeq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'event_config', filter: 'id=eq.config' },
        (payload) => {
          if (!active) return;
          const row = payload.new as EventConfigRow | undefined;
          if (row && row.id) {
            callback(mapEventRow(row));
          }
        }
      )
      .subscribe();

    const pollId = window.setInterval(fetchConfig, 20000);

    return () => {
      active = false;
      window.clearInterval(pollId);
      client.removeChannel(channel);
    };
  }

  const emit = () => callback(readLocalEventConfig());
  emit();
  window.addEventListener(LOCAL_EVENT_UPDATED, emit);
  window.addEventListener('storage', emit);
  return () => {
    window.removeEventListener(LOCAL_EVENT_UPDATED, emit);
    window.removeEventListener('storage', emit);
  };
}

async function upsertSupabaseEvent(next: EventConfig): Promise<void> {
  if (!supabase) return;
  const row: EventConfigRow = {
    id: 'config',
    status: next.status,
    started_at: next.startedAt,
    duration_ms: next.durationMs,
    paused_remaining_ms: next.pausedRemainingMs ?? null,
  };
  const { error } = await supabase.from('event_config').upsert(row);
  if (error) throw new Error(error.message);
}

export async function startHeistEvent(current?: EventConfig): Promise<EventConfig> {
  const isResuming = current?.status === 'paused' && current.pausedRemainingMs != null;
  const next: EventConfig = {
    status: 'running',
    startedAt: Date.now(),
    durationMs: isResuming ? (current.pausedRemainingMs as number) : HEIST_DURATION_MS,
    pausedRemainingMs: null,
  };
  if (isSupabaseConfigured && supabase) {
    await upsertSupabaseEvent(next);
    return next;
  }
  writeLocalEventConfig(next);
  return next;
}

export async function pauseHeistEvent(current: EventConfig): Promise<EventConfig> {
  const elapsed = current.startedAt ? Math.max(0, Date.now() - current.startedAt) : 0;
  const remaining = Math.max(0, current.durationMs - elapsed);
  const next: EventConfig = {
    status: 'paused',
    startedAt: current.startedAt,
    durationMs: remaining,
    pausedRemainingMs: remaining,
  };
  if (isSupabaseConfigured && supabase) {
    await upsertSupabaseEvent(next);
    return next;
  }
  writeLocalEventConfig(next);
  return next;
}

export async function endHeistEvent(current: EventConfig): Promise<EventConfig> {
  const next: EventConfig = {
    ...current,
    status: 'ended',
  };
  if (isSupabaseConfigured && supabase) {
    await upsertSupabaseEvent(next);
    return next;
  }
  writeLocalEventConfig(next);
  return next;
}

export async function resetHeistEvent(): Promise<EventConfig> {
  const next: EventConfig = { ...DEFAULT_EVENT_CONFIG };
  if (isSupabaseConfigured && supabase) {
    await upsertSupabaseEvent(next);
    return next;
  }
  writeLocalEventConfig(next);
  return next;
}

export async function deleteTeam(teamId: string): Promise<void> {
  if (localStorage.getItem(LOCAL_ACTIVE_TEAM_KEY) === teamId) {
    localStorage.removeItem(LOCAL_ACTIVE_TEAM_KEY);
    clearMissionDrafts();
  }
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('teams').delete().eq('id', teamId);
    if (error) throw new Error(error.message);
    return;
  }
  const teams = readLocalTeams();
  if (teams[teamId]) {
    delete teams[teamId];
    if (Object.keys(teams).length === 0) {
      localStorage.setItem(LOCAL_CLEARED_KEY, 'true');
    }
    writeLocalTeams(teams);
  }
}

export async function clearAllTeams(): Promise<void> {
  clearMissionDrafts();
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('teams')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) throw new Error(error.message);
    return;
  }
  localStorage.setItem(LOCAL_CLEARED_KEY, 'true');
  localStorage.removeItem(LOCAL_ACTIVE_TEAM_KEY);
  writeLocalTeams({});
}

export function seedDemoTeamsIfEmpty(): void {
  if (isSupabaseConfigured) return;
  if (localStorage.getItem(LOCAL_CLEARED_KEY) === 'true') return;
  const existing = readLocalTeams();
  if (Object.keys(existing).length > 0) return;

  const now = Date.now();
  const sample: Record<string, TeamDocument> = {
    demo_team_1: {
      id: 'demo_team_1',
      name: 'Neon Syndicate',
      progress: 75,
      missionsCompleted: 6,
      submitted: true,
      createdAt: now - 5400000,
      submittedAt: now - 900000,
      manualScore: 85,
      missions: {
        ...createEmptyMissions(),
        mission1: {
          completed: true,
          score: 100,
          submittedAt: now - 4900000,
          answer: {
            code: 'total = 0\nfor i in range(1, 6):\n    total = total + i\nprint(total)',
            output: '15',
          },
        },
        mission2: { completed: true, score: 100, submittedAt: now - 4400000, answer: { option: 'C', output: '14 5' } },
        mission3: { completed: true, score: 100, submittedAt: now - 3900000, answer: { blank1: 'n + 1', blank2: 'i % 2 == 0', blank3: 'total' } },
        mission4: {
          completed: true,
          score: 100,
          submittedAt: now - 3000000,
          answer: { challenge1: '48', challenge2: 'I', challenge3: '30', fragments: ['03 – 12', '15 – 21', '04'], finalWord: 'CLOUD' },
        },
        mission5: {
          completed: true,
          score: 100,
          submittedAt: now - 2100000,
          answer: { passcode: '4653' },
        },
        mission7: { completed: true, score: 100, submittedAt: now - 1400000, answer: { passcode: '5423', hintUsed: false } },
      },
    },
    demo_team_2: {
      id: 'demo_team_2',
      name: 'Cyber Panthers',
      progress: 50,
      missionsCompleted: 4,
      submitted: false,
      createdAt: now - 3200000,
      submittedAt: null,
      manualScore: 0,
      missions: {
        ...createEmptyMissions(),
        mission1: {
          completed: true,
          score: 100,
          submittedAt: now - 2800000,
          answer: {
            code: 'total = 0\nfor i in range(1, 6):\n    total = total + i\nprint(total)',
            output: '15',
          },
        },
        mission3: { completed: true, score: 100, submittedAt: now - 2200000, answer: { blank1: 'n + 1', blank2: 'i % 2 == 0', blank3: 'total' } },
        mission5: {
          completed: true,
          score: 100,
          submittedAt: now - 1700000,
          answer: { passcode: '4653' },
        },
        mission6: {
          completed: true,
          score: 100,
          submittedAt: now - 1100000,
          answer: {
            code: 'def speedRun(arr):\n    count = 0\n    maximum = 0\n    for i in arr:\n        if i == 1:\n            count += 1\n            maximum = max(maximum, count)\n        else:\n            count = 0\n    return maximum',
            testsPassed: '3/3 examples + 7/7 hidden',
            hintsUnlocked: [],
          },
        },
      },
    },
  };
  writeLocalTeams(sample);
}
