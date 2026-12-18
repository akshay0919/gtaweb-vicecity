import { isSupabaseConfigured, supabase } from './supabase';
import { ROUND3_CARD_COUNT } from '../data/round3Problems';
import type { Round3Assignment, Round3Config, Round3Status, TeamDocument } from '../types/game';

interface RoundSettingRow {
  id: string;
  title: string;
  description: string;
  duration_minutes: number;
  total_questions: number;
  updated_at: number;
}

interface Round3AssignmentRow {
  id: string;
  team_id: string;
  team_name: string;
  selected_card_number: number;
  assigned_problem_number: number;
  assigned_problem_id?: string | null;
  created_at: number;
}

const ROUND3_CONFIG_ID = 'round3_config';
const LOCAL_R3_CONFIG_KEY = 'gta_vice_round3_config_v1';
const LOCAL_R3_CONFIG_EVENT = 'gta-local-round3-config-updated';
const LOCAL_R3_ASSIGNMENTS_KEY = 'gta_vice_round3_assignments_v1';
const LOCAL_R3_ASSIGNMENTS_EVENT = 'gta-local-round3-assignments-updated';
const LOCAL_TEAMS_KEY = 'gta_vice_teams_v1';
const LOCAL_TEAMS_EVENT = 'gta-local-teams-updated';

let r3Seq = 0;

export function formatProblemId(problemNumber: number): string {
  return `PS-${String(problemNumber).padStart(2, '0')}`;
}

export const DEFAULT_ROUND3_CONFIG: Round3Config = {
  status: 'unlocked',
  cardCount: ROUND3_CARD_COUNT,
  shuffleSeed: 202601,
  startedAt: null,
  updatedAt: Date.now(),
};

function mapConfigRow(row: RoundSettingRow): Round3Config {
  const s = row.description as Round3Status;
  const status: Round3Status =
    s === 'locked' || s === 'unlocked' || s === 'active' ? s : 'unlocked';
  return {
    status,
    cardCount: ROUND3_CARD_COUNT,
    shuffleSeed: Number(row.duration_minutes) || 202601,
    startedAt: null,
    updatedAt: Number(row.updated_at ?? Date.now()),
  };
}

function mapAssignmentRow(row: Round3AssignmentRow): Round3Assignment {
  const problemNumber = Number(row.assigned_problem_number);
  return {
    id: row.id,
    teamId: row.team_id,
    teamName: row.team_name,
    selectedCardNumber: Number(row.selected_card_number),
    assignedProblemNumber: problemNumber,
    assignedProblemId: row.assigned_problem_id || formatProblemId(problemNumber),
    createdAt: Number(row.created_at ?? Date.now()),
  };
}

/**
 * Direct ordered mapping: Card #1 -> Problem #1 (PS-01) through Card #15 -> Problem #15 (PS-15).
 */
export function getProblemNumberForCard(
  cardNumber: number,
  _cardCount = ROUND3_CARD_COUNT,
  _shuffleSeed?: number
): number {
  return Math.max(1, Math.min(ROUND3_CARD_COUNT, Math.floor(cardNumber)));
}

function readLocalConfig(): Round3Config {
  try {
    const raw = localStorage.getItem(LOCAL_R3_CONFIG_KEY);
    return raw
      ? { ...DEFAULT_ROUND3_CONFIG, ...(JSON.parse(raw) as Round3Config), cardCount: ROUND3_CARD_COUNT }
      : DEFAULT_ROUND3_CONFIG;
  } catch {
    return DEFAULT_ROUND3_CONFIG;
  }
}

function writeLocalConfig(cfg: Round3Config): void {
  localStorage.setItem(LOCAL_R3_CONFIG_KEY, JSON.stringify(cfg));
  window.dispatchEvent(new Event(LOCAL_R3_CONFIG_EVENT));
}

function readLocalAssignments(): Round3Assignment[] {
  try {
    const raw = localStorage.getItem(LOCAL_R3_ASSIGNMENTS_KEY);
    if (!raw) return [];
    return (JSON.parse(raw) as Round3Assignment[]).map((a) => ({
      ...a,
      assignedProblemId: a.assignedProblemId || formatProblemId(a.assignedProblemNumber),
    }));
  } catch {
    return [];
  }
}

function writeLocalAssignments(list: Round3Assignment[]): void {
  localStorage.setItem(LOCAL_R3_ASSIGNMENTS_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(LOCAL_R3_ASSIGNMENTS_EVENT));
}

export function subscribeRound3Config(callback: (cfg: Round3Config) => void): () => void {
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    let active = true;
    const fetchCfg = async () => {
      if (document.hidden) return;
      const { data, error } = await client
        .from('round_settings')
        .select('*')
        .eq('id', ROUND3_CONFIG_ID)
        .maybeSingle<RoundSettingRow>();
      if (!active || error) return;
      if (!data) {
        callback(DEFAULT_ROUND3_CONFIG);
      } else {
        callback(mapConfigRow(data));
      }
    };
    fetchCfg();

    const channel = client
      .channel(`round3-config-${++r3Seq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'round_settings', filter: `id=eq.${ROUND3_CONFIG_ID}` },
        (payload) => {
          if (!active) return;
          const row = payload.new as RoundSettingRow | undefined;
          if (row && row.id) {
            callback(mapConfigRow(row));
          }
        }
      )
      .subscribe();

    const pollId = window.setInterval(fetchCfg, 20000);

    return () => {
      active = false;
      window.clearInterval(pollId);
      client.removeChannel(channel);
    };
  }

  const emit = () => callback(readLocalConfig());
  emit();
  window.addEventListener(LOCAL_R3_CONFIG_EVENT, emit);
  window.addEventListener('storage', emit);
  return () => {
    window.removeEventListener(LOCAL_R3_CONFIG_EVENT, emit);
    window.removeEventListener('storage', emit);
  };
}

export async function saveRound3Config(next: Round3Config): Promise<Round3Config> {
  const stamped: Round3Config = {
    ...next,
    cardCount: ROUND3_CARD_COUNT,
    startedAt: null,
    updatedAt: Date.now(),
  };

  if (isSupabaseConfigured && supabase) {
    const row: RoundSettingRow = {
      id: ROUND3_CONFIG_ID,
      title: 'Round 3 – Final Challenge',
      description: stamped.status,
      duration_minutes: stamped.shuffleSeed,
      total_questions: ROUND3_CARD_COUNT,
      updated_at: stamped.updatedAt,
    };
    const { error } = await supabase.from('round_settings').upsert(row);
    if (error) throw new Error(error.message);
    return stamped;
  }

  writeLocalConfig(stamped);
  return stamped;
}

export async function setRound3Status(
  status: Round3Status,
  current: Round3Config,
  hasExistingAssignments = false
): Promise<Round3Config> {
  const nextSeed =
    status !== 'locked' && !hasExistingAssignments
      ? Math.floor(100000 + Math.random() * 900000)
      : current.shuffleSeed;
  return saveRound3Config({
    ...current,
    status,
    shuffleSeed: nextSeed,
    startedAt: null,
  });
}

export async function fetchRound3Assignments(): Promise<Round3Assignment[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('round3_assignments')
      .select('*')
      .order('selected_card_number', { ascending: true });
    if (error) return [];
    return ((data as Round3AssignmentRow[] | null) ?? []).map(mapAssignmentRow);
  }
  return [...readLocalAssignments()].sort(
    (a, b) => a.selectedCardNumber - b.selectedCardNumber
  );
}

export function subscribeRound3Assignments(
  callback: (assignments: Round3Assignment[]) => void
): () => void {
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    let active = true;
    let currentAssignments: Round3Assignment[] = [];
    let debounceTimer: number | null = null;

    const fetchAll = async () => {
      if (document.hidden) return;
      const list = await fetchRound3Assignments();
      if (active) {
        currentAssignments = list;
        callback(currentAssignments);
      }
    };
    fetchAll();

    const channel = client
      .channel(`round3-assignments-${++r3Seq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'round3_assignments' },
        (payload) => {
          if (!active) return;
          if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id?: string } | undefined)?.id;
            if (oldId) {
              currentAssignments = currentAssignments.filter((a) => a.id !== oldId);
              callback(currentAssignments);
            } else if (debounceTimer === null) {
              debounceTimer = window.setTimeout(() => {
                debounceTimer = null;
                fetchAll();
              }, 1200);
            }
            return;
          }
          const row = payload.new as Round3AssignmentRow | undefined;
          if (!row || !row.id) return;
          const mapped = mapAssignmentRow(row);
          const idx = currentAssignments.findIndex((a) => a.id === mapped.id);
          if (idx >= 0) {
            const next = [...currentAssignments];
            next[idx] = mapped;
            currentAssignments = next;
          } else {
            currentAssignments = [...currentAssignments, mapped].sort(
              (a, b) => a.selectedCardNumber - b.selectedCardNumber
            );
          }
          callback(currentAssignments);
        }
      )
      .subscribe();

    const pollId = window.setInterval(fetchAll, 15000);

    return () => {
      active = false;
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      window.clearInterval(pollId);
      client.removeChannel(channel);
    };
  }

  const emit = () => callback(readLocalAssignments());
  emit();
  window.addEventListener(LOCAL_R3_ASSIGNMENTS_EVENT, emit);
  window.addEventListener('storage', emit);
  return () => {
    window.removeEventListener(LOCAL_R3_ASSIGNMENTS_EVENT, emit);
    window.removeEventListener('storage', emit);
  };
}

export async function claimRound3Card(
  team: TeamDocument,
  cardNumber: number,
  config: Round3Config
): Promise<Round3Assignment> {
  if (!team.round3Qualified) {
    throw new Error('You have not qualified for Round 3.');
  }
  if (config.status === 'locked') {
    throw new Error('Round 3 is currently locked by the organizer.');
  }

  const assignedProblemNumber = getProblemNumberForCard(
    cardNumber,
    config.cardCount,
    config.shuffleSeed
  );
  const assignedProblemId = formatProblemId(assignedProblemNumber);
  const createdAt = Date.now();

  if (isSupabaseConfigured && supabase) {
    const { data: ownExisting } = await supabase
      .from('round3_assignments')
      .select('*')
      .eq('team_id', team.id)
      .maybeSingle<Round3AssignmentRow>();
    if (ownExisting) {
      return mapAssignmentRow(ownExisting);
    }

    let insertRes = await supabase
      .from('round3_assignments')
      .insert({
        team_id: team.id,
        team_name: team.name,
        selected_card_number: cardNumber,
        assigned_problem_number: assignedProblemNumber,
        assigned_problem_id: assignedProblemId,
        created_at: createdAt,
      })
      .select()
      .single<Round3AssignmentRow>();

    // Backward-compatible retry if assigned_problem_id column wasn't added yet
    if (insertRes.error && insertRes.error.message.includes('assigned_problem_id')) {
      insertRes = await supabase
        .from('round3_assignments')
        .insert({
          team_id: team.id,
          team_name: team.name,
          selected_card_number: cardNumber,
          assigned_problem_number: assignedProblemNumber,
          created_at: createdAt,
        })
        .select()
        .single<Round3AssignmentRow>();
    }

    if (insertRes.error) {
      const { data: retryOwn } = await supabase
        .from('round3_assignments')
        .select('*')
        .eq('team_id', team.id)
        .maybeSingle<Round3AssignmentRow>();
      if (retryOwn) return mapAssignmentRow(retryOwn);

      if (insertRes.error.code === '23505') {
        throw new Error(
          `Card #${String(cardNumber).padStart(2, '0')} was already chosen. Please choose another card.`
        );
      }
      throw new Error(insertRes.error.message);
    }

    return mapAssignmentRow(insertRes.data);
  }

  const list = readLocalAssignments();
  const own = list.find((a) => a.teamId === team.id);
  if (own) return own;

  const taken = list.find(
    (a) =>
      a.selectedCardNumber === cardNumber || a.assignedProblemNumber === assignedProblemNumber
  );
  if (taken) {
    throw new Error(
      `Card #${String(cardNumber).padStart(2, '0')} was already chosen. Please choose another card.`
    );
  }

  const created: Round3Assignment = {
    id: `r3_${team.id}`,
    teamId: team.id,
    teamName: team.name,
    selectedCardNumber: cardNumber,
    assignedProblemNumber,
    assignedProblemId,
    createdAt,
  };
  writeLocalAssignments([...list, created]);
  return created;
}

export async function setTeamRound3Qualified(teamId: string, qualified: boolean): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('teams')
      .update({ round3_qualified: qualified })
      .eq('id', teamId);
    if (error) throw new Error(error.message);
    return;
  }

  try {
    const raw = localStorage.getItem(LOCAL_TEAMS_KEY);
    if (!raw) return;
    const teams = JSON.parse(raw) as Record<string, TeamDocument>;
    if (teams[teamId]) {
      teams[teamId] = { ...teams[teamId], round3Qualified: qualified };
      localStorage.setItem(LOCAL_TEAMS_KEY, JSON.stringify(teams));
      window.dispatchEvent(new Event(LOCAL_TEAMS_EVENT));
    }
  } catch {
    // ignore
  }
}

export async function deleteRound3Assignment(assignmentId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('round3_assignments').delete().eq('id', assignmentId);
    if (error) throw new Error(error.message);
    return;
  }
  const next = readLocalAssignments().filter((a) => a.id !== assignmentId);
  writeLocalAssignments(next);
}

export async function clearAllRound3Assignments(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('round3_assignments')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) throw new Error(error.message);
    return;
  }
  writeLocalAssignments([]);
}
