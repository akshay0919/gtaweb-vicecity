import React, { useMemo, useState } from 'react';
import {
  Clock,
  Download,
  Eye,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Save,
  Search,
  Square,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { ADMIN_MISSION_KEYS, verifyTeamMissionAgainstKey } from '../../data/round2AnswerKey';
import { BUILDINGS } from '../../data/missions';
import { useServerRoundCountdown } from '../../hooks/useCountdown';
import {
  clearAllTeams,
  deleteTeam,
  endHeistEvent,
  pauseHeistEvent,
  resetHeistEvent,
  startHeistEvent,
  updateTeamManualScore,
} from '../../services/teamService';
import { setRoundControlStatus } from '../../services/eventService';
import {
  endRoundTimer,
  pauseRoundTimer,
  resetRoundTimer,
  resumeRoundTimer,
  startRoundTimer,
} from '../../services/timerService';
import {
  isMissionWrongLocked,
  TOTAL_MISSIONS,
  type EventConfig,
  type GlobalEventState,
  type MissionId,
  type RoundSetting,
  type RoundTimer,
  type TeamDocument,
} from '../../types/game';
import { soundEngine } from '../../utils/sound';

interface AdminRound2TabProps {
  teams: TeamDocument[];
  setTeams: React.Dispatch<React.SetStateAction<TeamDocument[]>>;
  eventConfig: EventConfig;
  setEventConfig: React.Dispatch<React.SetStateAction<EventConfig>>;
  globalEventState: GlobalEventState;
  setGlobalEventState: React.Dispatch<React.SetStateAction<GlobalEventState>>;
  round2Setting: RoundSetting;
  round2Timer: RoundTimer;
  setRound2Timer: (next: RoundTimer) => void;
  onError: (msg: string) => void;
}

function formatAnswerPreview(answer: unknown): string {
  if (answer === null || answer === undefined) return '—';
  if (typeof answer === 'string') return answer;
  try {
    return JSON.stringify(answer, null, 2);
  } catch {
    return String(answer);
  }
}

export const AdminRound2Tab: React.FC<AdminRound2TabProps> = ({
  teams,
  setTeams,
  eventConfig,
  setEventConfig,
  globalEventState,
  setGlobalEventState,
  round2Setting,
  round2Timer,
  setRound2Timer,
  onError,
}) => {
  const [search, setSearch] = useState('');
  const [inspectedTeam, setInspectedTeam] = useState<TeamDocument | null>(null);
  const [manualInput, setManualInput] = useState('0');
  const [savingScore, setSavingScore] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [eventBusy, setEventBusy] = useState(false);

  const eventClock = useServerRoundCountdown(round2Timer);

  const rankedTeams = useMemo(() => {
    const filtered = teams.filter((t) =>
      (t.name ?? '').toLowerCase().includes(search.trim().toLowerCase())
    );
    return [...filtered].sort((a, b) => {
      const totalA = a.progress + (a.manualScore || 0);
      const totalB = b.progress + (b.manualScore || 0);
      if (totalB !== totalA) return totalB - totalA;
      if (b.missionsCompleted !== a.missionsCompleted) {
        return b.missionsCompleted - a.missionsCompleted;
      }
      const timeA = a.submittedAt ?? Number.MAX_SAFE_INTEGER;
      const timeB = b.submittedAt ?? Number.MAX_SAFE_INTEGER;
      return timeA - timeB;
    });
  }, [teams, search]);

  const r2Status = globalEventState.round2Status;

  const handleRound2LockToggle = async () => {
    setEventBusy(true);
    try {
      const target = r2Status === 'locked' ? 'unlocked' : 'locked';
      const nextGlobal = await setRoundControlStatus(
        'round2',
        target,
        globalEventState,
        round2Setting.durationMinutes
      );
      setGlobalEventState(nextGlobal);
      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      onError(err instanceof Error ? err.message : 'Failed to toggle Round 2 lock.');
    } finally {
      setEventBusy(false);
    }
  };

  const handleSaveManualScore = async () => {
    if (!inspectedTeam) return;
    const numeric = Math.max(0, Math.min(100, Number(manualInput) || 0));
    setSavingScore(true);
    try {
      await updateTeamManualScore(inspectedTeam.id, numeric);
      setTeams((prev) =>
        prev.map((t) => (t.id === inspectedTeam.id ? { ...t, manualScore: numeric } : t))
      );
      setInspectedTeam((prev) => (prev ? { ...prev, manualScore: numeric } : null));
      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      onError(err instanceof Error ? err.message : 'Failed to save manual score.');
    } finally {
      setSavingScore(false);
    }
  };

  const handleExportCsv = () => {
    soundEngine.playClick();
    const headers = [
      'Rank',
      'Team Name',
      'Vault Progress (%)',
      'Missions Completed',
      'Manual Score',
      'Total Combined Score',
      'Submitted',
      'Submission Time',
      'M1 Glitch in the System',
      'M2 The Insider',
      'M3 Missing Blueprint',
      'M4 Decode the Evidence',
      'M5 Crack the Vault',
      'M6 Speed Run',
      'M7 The Hidden Evidence',
      'M8 The Final Protocol',
    ];
    const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = rankedTeams.map((t, idx) => {
      const total = t.progress + (t.manualScore || 0);
      const m = t.missions ?? {};
      return [
        idx + 1,
        t.name,
        t.progress,
        `${t.missionsCompleted}/${TOTAL_MISSIONS}`,
        t.manualScore || 0,
        total,
        t.submitted ? 'Yes' : 'No',
        t.submittedAt ? new Date(t.submittedAt).toISOString() : 'In Progress',
        formatAnswerPreview(m.mission1?.answer),
        formatAnswerPreview(m.mission2?.answer),
        formatAnswerPreview(m.mission3?.answer),
        formatAnswerPreview(m.mission4?.answer),
        formatAnswerPreview(m.mission5?.answer),
        formatAnswerPreview(m.mission6?.answer),
        formatAnswerPreview(m.mission7?.answer),
        formatAnswerPreview(m.mission8?.answer),
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csv = [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grand-tech-ai-round2-standings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Round 2 Event Control */}
      <section className="glass-panel-pink rounded-2xl p-4 sm:p-5 border border-[#ff2a85]/45 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-black/50 border border-white/15">
            <Clock className="w-5 h-5 text-[#00f5d4]" />
            <div>
              <div className="text-[10px] font-mono-tech uppercase tracking-widest text-white/55">
                Round 2 Clock
              </div>
              <div className="font-mono-tech text-2xl font-bold text-white leading-none">
                {eventClock.isEnded || eventClock.isExpired ? '00:00' : eventClock.formatted}
              </div>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono-tech font-bold uppercase border ${
                  r2Status === 'locked'
                    ? 'bg-white/10 text-white/70 border-white/25'
                    : round2Timer.status === 'running'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                      : round2Timer.status === 'paused'
                        ? 'bg-[#00f5d4]/20 text-[#00f5d4] border-[#00f5d4]/50'
                        : round2Timer.status === 'ended' || eventClock.isExpired
                          ? 'bg-rose-500/20 text-rose-300 border-rose-400/50'
                          : 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                }`}
              >
                {r2Status === 'locked'
                  ? 'ROUND 2 LOCKED'
                  : round2Timer.status === 'running'
                    ? 'LIVE • MISSIONS UNLOCKED'
                    : round2Timer.status === 'paused'
                      ? 'PAUSED • TIMER FROZEN'
                      : round2Timer.status === 'ended' || eventClock.isExpired
                        ? 'ENDED'
                        : 'UNLOCKED • STANDBY'}
              </span>
            </div>
            <p className="text-xs text-white/75 mt-1">
              {r2Status === 'locked'
                ? 'Locked for participants. Unlock or Start Round 2 to grant access.'
                : round2Timer.status === 'running'
                  ? 'Participants can access all 8 missions and their synchronized timer is running.'
                  : round2Timer.status === 'paused'
                    ? 'Event timer is frozen and missions are paused.'
                    : round2Timer.status === 'ended' || eventClock.isExpired
                      ? 'Round 2 has ended. Mission interactions and submissions are locked.'
                      : `Unlocked in lobby (${Math.max(1, Math.round(round2Timer.configuredDuration / 60))} min timer). Click Start Round 2 to begin.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={eventBusy}
            onClick={handleRound2LockToggle}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
          >
            {r2Status === 'locked' ? (
              <>
                <Unlock className="w-3.5 h-3.5 text-[#00f5d4]" />
                <span>Unlock Round 2</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5 text-amber-300" />
                <span>Lock Round 2</span>
              </>
            )}
          </button>

          {round2Timer.status !== 'running' && (
            <button
              type="button"
              disabled={eventBusy}
              onClick={async () => {
                setEventBusy(true);
                try {
                  const res =
                    round2Timer.status === 'paused'
                      ? await resumeRoundTimer('round2', round2Timer, globalEventState)
                      : await startRoundTimer('round2', round2Timer, globalEventState);
                  setRound2Timer(res.timer);
                  setGlobalEventState(res.globalState);
                  const next = await startHeistEvent({
                    ...eventConfig,
                    durationMs: res.timer.configuredDuration * 1000,
                  });
                  setEventConfig(next);
                  soundEngine.playMissionComplete();
                } catch (err) {
                  soundEngine.playError();
                  onError(err instanceof Error ? err.message : 'Failed to start Round 2.');
                } finally {
                  setEventBusy(false);
                }
              }}
              className="vice-btn-primary px-5 py-2 rounded-xl font-display text-xl tracking-wider text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>
                {round2Timer.status === 'paused'
                  ? 'Resume Round 2'
                  : round2Timer.status === 'ended'
                    ? 'Restart Round 2'
                    : 'Start Round 2'}
              </span>
            </button>
          )}

          {round2Timer.status === 'running' && (
            <button
              type="button"
              disabled={eventBusy}
              onClick={async () => {
                setEventBusy(true);
                try {
                  const res = await pauseRoundTimer('round2', round2Timer, globalEventState);
                  setRound2Timer(res.timer);
                  setGlobalEventState(res.globalState);
                  const next = await pauseHeistEvent(eventConfig);
                  setEventConfig(next);
                  soundEngine.playClick();
                } catch (err) {
                  soundEngine.playError();
                  onError(err instanceof Error ? err.message : 'Failed to pause Round 2.');
                } finally {
                  setEventBusy(false);
                }
              }}
              className="vice-btn-cyan px-4 py-2 rounded-xl font-display text-lg tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Pause className="w-4 h-4 fill-current" />
              <span>Pause Time</span>
            </button>
          )}

          {(round2Timer.status === 'running' || round2Timer.status === 'paused') && (
            <button
              type="button"
              disabled={eventBusy}
              onClick={async () => {
                setEventBusy(true);
                try {
                  const res = await endRoundTimer('round2', round2Timer, globalEventState);
                  setRound2Timer(res.timer);
                  setGlobalEventState(res.globalState);
                  const next = await endHeistEvent(eventConfig);
                  setEventConfig(next);
                  soundEngine.playClick();
                } catch (err) {
                  soundEngine.playError();
                  onError(err instanceof Error ? err.message : 'Failed to end Round 2.');
                } finally {
                  setEventBusy(false);
                }
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 font-display text-lg tracking-wider text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Square className="w-4 h-4 fill-white" />
              <span>End Round 2</span>
            </button>
          )}

          {round2Timer.status !== 'idle' && (
            <button
              type="button"
              disabled={eventBusy}
              onClick={async () => {
                setEventBusy(true);
                try {
                  const res = await resetRoundTimer('round2', round2Timer, globalEventState);
                  setRound2Timer(res.timer);
                  setGlobalEventState(res.globalState);
                  const next = await resetHeistEvent();
                  setEventConfig(next);
                  soundEngine.playClick();
                } catch (err) {
                  soundEngine.playError();
                  onError(err instanceof Error ? err.message : 'Failed to reset Round 2.');
                } finally {
                  setEventBusy(false);
                }
              }}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Standby</span>
            </button>
          )}
        </div>
      </section>

      {/* Stats + Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs uppercase text-white/55">Registered Crews</div>
          <div className="font-display text-4xl text-white mt-1">{teams.length}</div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs uppercase text-white/55">Submitted Heists</div>
          <div className="font-display text-4xl text-[#00f5d4] mt-1">
            {teams.filter((t) => t.submitted).length}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs uppercase text-white/55">Avg Progress</div>
          <div className="font-display text-4xl text-[#ff2a85] mt-1">
            {teams.length
              ? Math.round(teams.reduce((s, t) => s + t.progress, 0) / teams.length)
              : 0}
            %
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 flex flex-col justify-center gap-2">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-white/40 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search crew name..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/50 border border-white/15 text-sm text-white focus:outline-none focus:border-[#00f5d4]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex-1 vice-btn-cyan py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              disabled={teams.length === 0}
              onClick={() => {
                soundEngine.playClick();
                setConfirmClearOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-xs text-amber-200 flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Round 2 Leaderboard Table */}
      <div className="glass-panel rounded-3xl overflow-hidden border border-white/15">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-black/50 border-b border-white/10 text-[11px] font-mono-tech uppercase tracking-wider text-white/60">
                <th className="py-3.5 px-4">Rank</th>
                <th className="py-3.5 px-4">Team Name</th>
                <th className="py-3.5 px-4">Vault Progress</th>
                <th className="py-3.5 px-4">Missions</th>
                <th className="py-3.5 px-4">Manual Score</th>
                <th className="py-3.5 px-4">Total Score</th>
                <th className="py-3.5 px-4">Submission Time</th>
                <th className="py-3.5 px-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-sm">
              {rankedTeams.map((team, idx) => {
                const totalScore = team.progress + (team.manualScore || 0);
                return (
                  <tr key={team.id} className="hover:bg-white/5 transition">
                    <td className="py-3.5 px-4 font-mono-tech font-bold text-[#ffd166]">
                      #{idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-white">{team.name}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-2 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#ff2a85] to-[#00f5d4]"
                            style={{ width: `${team.progress}%` }}
                          />
                        </div>
                        <span className="font-mono-tech text-xs text-[#00f5d4]">
                          {team.progress}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-tech">
                      {team.missionsCompleted} / {TOTAL_MISSIONS}
                    </td>
                    <td className="py-3.5 px-4 font-mono-tech text-[#ff7b00]">
                      {team.manualScore || 0}
                    </td>
                    <td className="py-3.5 px-4 font-mono-tech font-bold text-white">
                      {totalScore}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono-tech">
                      {team.submitted ? (
                        <span className="px-2 py-1 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                          {team.submittedAt
                            ? new Date(team.submittedAt).toLocaleTimeString()
                            : 'Submitted'}
                        </span>
                      ) : (
                        <span className="px-2 py-1 rounded-md bg-amber-500/15 text-amber-300 border border-amber-400/30">
                          Active Heist
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setInspectedTeam(team);
                            setManualInput(String(team.manualScore ?? 0));
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff2a85]/20 hover:bg-[#ff2a85]/35 border border-[#ff2a85]/45 text-xs text-white cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Answers & Score</span>
                        </button>
                        <button
                          type="button"
                          title={`Delete ${team.name}`}
                          onClick={async () => {
                            try {
                              await deleteTeam(team.id);
                              setTeams((prev) => prev.filter((t) => t.id !== team.id));
                              if (inspectedTeam?.id === team.id) setInspectedTeam(null);
                              soundEngine.playClick();
                            } catch (err) {
                              soundEngine.playError();
                              onError(err instanceof Error ? err.message : 'Failed to delete crew.');
                            }
                          }}
                          className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/35 text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rankedTeams.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-white/50">
                    No crews found yet. Teams appear live as crews join.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Team Answer Inspector & Manual Scoring Modal */}
      {inspectedTeam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto glass-panel-pink rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <span className="text-xs font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                  Round 2 Submission Inspector
                </span>
                <h2 className="font-display text-4xl text-white tracking-wider">
                  {inspectedTeam.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectedTeam(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-black/50 border border-[#ffd166]/40 p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl text-[#ffd166]">
                  Manual Judge Evaluation (Evaluator Verification)
                </h3>
                <p className="text-xs text-white/65">
                  Optional manual judge adjustment (0–100) for evaluator review or tie resolution.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  className="w-24 px-3 py-2 rounded-xl bg-black/70 border border-white/25 font-mono-tech text-white text-center"
                />
                <button
                  type="button"
                  onClick={handleSaveManualScore}
                  disabled={savingScore}
                  className="vice-btn-cyan px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingScore ? 'Saving...' : 'Save Score'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BUILDINGS.filter((b) => b.id !== 'vault').map((b) => {
                const mId = b.id as MissionId;
                const entry = inspectedTeam.missions?.[mId];
                const wrongLocked = isMissionWrongLocked(entry, mId);
                const keyStatus = verifyTeamMissionAgainstKey(mId, entry?.answer);
                return (
                  <div
                    key={b.id}
                    className={`rounded-2xl p-4 border space-y-2 ${
                      entry?.completed
                        ? 'bg-black/45 border-emerald-400/35'
                        : wrongLocked
                          ? 'bg-rose-950/20 border-rose-400/40'
                          : 'bg-black/25 border-white/10 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xl text-white tracking-wider">
                        M{b.number}: {b.missionTitle}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-[10px] font-mono-tech px-2 py-0.5 rounded-full border ${
                            keyStatus === 'VERIFIED'
                              ? 'bg-[#00f5d4]/15 border-[#00f5d4]/45 text-[#00f5d4]'
                              : keyStatus === 'MISMATCH'
                                ? 'bg-rose-500/15 border-rose-400/45 text-rose-300'
                                : 'bg-white/5 border-white/10 text-white/45'
                          }`}
                        >
                          {keyStatus}
                        </span>
                        <span
                          className={`text-[10px] font-mono-tech px-2 py-0.5 rounded-full ${
                            entry?.completed
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : wrongLocked
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-white/10 text-white/50'
                          }`}
                        >
                          {entry?.completed
                            ? 'CORRECT (+12.5%)'
                            : wrongLocked
                              ? 'WRONG • LOCKED (0%)'
                              : 'PENDING'}
                        </span>
                      </div>
                    </div>
                    <div className="text-[11px] font-mono-tech text-[#ffd166]/85">
                      Answer Key: {ADMIN_MISSION_KEYS[mId]}
                    </div>
                    <pre className="p-3 rounded-xl bg-[#060210] border border-white/10 text-xs font-mono-tech text-white/80 whitespace-pre-wrap break-words max-h-48 overflow-y-auto">
                      {formatAnswerPreview(entry?.answer)}
                    </pre>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Clear All History Modal */}
      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md glass-panel-pink rounded-3xl p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center text-rose-300">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-mono-tech uppercase tracking-widest text-rose-300">
                  Irreversible Action
                </p>
                <h2 className="font-display text-3xl text-white tracking-wider leading-none">
                  Clear All Team History?
                </h2>
              </div>
            </div>

            <p className="text-sm text-white/75 leading-relaxed">
              This will permanently delete all <strong>{teams.length}</strong> registered crew
              records across both rounds. Export CSV first if you want a backup.
            </p>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                disabled={clearingHistory}
                onClick={() => setConfirmClearOpen(false)}
                className="flex-1 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearingHistory}
                onClick={async () => {
                  setClearingHistory(true);
                  try {
                    await clearAllTeams();
                    setTeams([]);
                    setInspectedTeam(null);
                    setConfirmClearOpen(false);
                    soundEngine.playClick();
                  } catch (err) {
                    soundEngine.playError();
                    onError(err instanceof Error ? err.message : 'Failed to clear team history.');
                    setConfirmClearOpen(false);
                  } finally {
                    setClearingHistory(false);
                  }
                }}
                className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-sm font-bold text-white shadow-[0_0_20px_rgba(244,63,94,0.45)] cursor-pointer disabled:opacity-60"
              >
                {clearingHistory ? 'Clearing...' : 'Delete All History'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
