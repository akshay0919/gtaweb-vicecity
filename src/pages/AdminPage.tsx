import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Download,
  Eye,
  KeyRound,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  Square,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { ViceBackdrop } from '../components/ViceBackdrop';
import {
  clearAllTeams,
  deleteTeam,
  endHeistEvent,
  ensureAdminPasscodeSession,
  loginAdminWithEmail,
  logoutAdmin,
  pauseHeistEvent,
  resetHeistEvent,
  seedDemoTeamsIfEmpty,
  startHeistEvent,
  subscribeAllTeams,
  subscribeEventConfig,
  updateTeamManualScore,
} from '../services/teamService';
import { useCountdown } from '../hooks/useCountdown';
import { isSupabaseConfigured } from '../services/supabase';
import { BUILDINGS } from '../data/missions';
import {
  HEIST_DURATION_MS,
  TOTAL_MISSIONS,
  type EventConfig,
  type MissionId,
  type TeamDocument,
} from '../types/game';
import { soundEngine } from '../utils/sound';

const ADMIN_SESSION_KEY = 'gta_vice_admin_authed';

function formatAnswerPreview(answer: unknown): string {
  if (answer === null || answer === undefined) return '—';
  if (typeof answer === 'string') return answer;
  try {
    return JSON.stringify(answer, null, 2);
  } catch {
    return String(answer);
  }
}

export const AdminPage: React.FC = () => {
  const navigate = useNavigate();
  const [authed, setAuthed] = useState(() => sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [teams, setTeams] = useState<TeamDocument[]>([]);
  const [search, setSearch] = useState('');
  const [inspectedTeam, setInspectedTeam] = useState<TeamDocument | null>(null);
  const [manualInput, setManualInput] = useState<string>('0');
  const [savingScore, setSavingScore] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [eventConfig, setEventConfig] = useState<EventConfig>({
    status: 'waiting',
    startedAt: null,
    durationMs: HEIST_DURATION_MS,
  });
  const [eventBusy, setEventBusy] = useState(false);

  const eventClock = useCountdown(
    eventConfig.startedAt,
    eventConfig.status !== 'running',
    eventConfig.durationMs,
    eventConfig.status === 'paused' ? eventConfig.pausedRemainingMs : null
  );

  const expectedPasscode = (import.meta.env.VITE_ADMIN_PASSCODE as string | undefined) || 'VICE2026';

  useEffect(() => {
    if (!authed) return;
    let active = true;
    let unsubTeams: (() => void) | undefined;
    let unsubEvent: (() => void) | undefined;

    (async () => {
      await ensureAdminPasscodeSession();
      if (!active) return;
      seedDemoTeamsIfEmpty();
      unsubTeams = subscribeAllTeams((list) => {
        setTeams(list);
        setInspectedTeam((prev) => (prev ? list.find((t) => t.id === prev.id) ?? prev : null));
      });
      unsubEvent = subscribeEventConfig((cfg) => {
        setEventConfig(cfg);
      });
    })();

    return () => {
      active = false;
      unsubTeams?.();
      unsubEvent?.();
    };
  }, [authed]);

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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (isSupabaseConfigured && email.trim() && password) {
      try {
        await loginAdminWithEmail(email.trim(), password);
        sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
        setAuthed(true);
        soundEngine.playMissionComplete();
        return;
      } catch (err) {
        soundEngine.playError();
        setAuthError(err instanceof Error ? err.message : 'Supabase Admin login failed.');
        return;
      }
    }

    if (passcode.trim() === expectedPasscode) {
      await logoutAdmin();
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
      setAuthed(true);
      soundEngine.playMissionComplete();
      return;
    }

    soundEngine.playError();
    setAuthError(
      isSupabaseConfigured
        ? 'Enter valid Supabase Admin email/password or Organizer Passcode.'
        : 'Invalid Organizer Passcode.'
    );
  };

  const handleLogout = async () => {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setAuthed(false);
    await logoutAdmin();
  };

  const openInspector = (team: TeamDocument) => {
    soundEngine.playClick();
    setInspectedTeam(team);
    setManualInput(String(team.manualScore ?? 0));
  };

  const handleSaveManualScore = async () => {
    if (!inspectedTeam) return;
    const numeric = Math.max(0, Math.min(100, Number(manualInput) || 0));
    setSavingScore(true);
    setActionError(null);
    try {
      await updateTeamManualScore(inspectedTeam.id, numeric);
      setTeams((prev) =>
        prev.map((t) => (t.id === inspectedTeam.id ? { ...t, manualScore: numeric } : t))
      );
      setInspectedTeam((prev) => (prev ? { ...prev, manualScore: numeric } : null));
      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      setActionError(err instanceof Error ? err.message : 'Failed to save manual score.');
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
      'AI Studio Prompt (M5)',
      'Observation Answer (M3)',
      'Coding Answer (M4)',
    ];

    const escapeCsv = (val: unknown) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };

    const rows = rankedTeams.map((t, idx) => {
      const promptAns =
        (t.missions?.mission5?.answer as { prompt?: string } | null)?.prompt ?? '';
      const obsAns = formatAnswerPreview(t.missions?.mission3?.answer);
      const codeAns = formatAnswerPreview(t.missions?.mission4?.answer);
      const total = t.progress + (t.manualScore || 0);
      return [
        idx + 1,
        t.name,
        t.progress,
        `${t.missionsCompleted}/${TOTAL_MISSIONS}`,
        t.manualScore || 0,
        total,
        t.submitted ? 'Yes' : 'No',
        t.submittedAt ? new Date(t.submittedAt).toISOString() : 'In Progress',
        promptAns,
        obsAns,
        codeAns,
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csv = [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grand-tech-ai-standings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!authed) {
    return (
      <div className="relative min-h-screen w-full flex items-center justify-center px-4 py-12 overflow-hidden">
        <ViceBackdrop variant="admin" />

        <div className="relative z-10 w-full max-w-md">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mb-5 inline-flex items-center gap-2 text-sm text-white/70 hover:text-[#00f5d4] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>

          <div className="glass-panel-pink rounded-3xl p-7 sm:p-9">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#00f5d4] to-[#9d4edd] flex items-center justify-center text-black">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[11px] font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                  Event Command Center
                </p>
                <h1 className="font-display text-3xl tracking-wider text-white leading-none">
                  Admin HQ Login
                </h1>
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              {isSupabaseConfigured && (
                <>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-white/70 mb-1.5">
                      Supabase Admin Email (optional if using Passcode)
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@college.edu"
                      className="w-full px-4 py-2.5 rounded-xl bg-black/50 border border-white/20 text-white focus:outline-none focus:border-[#00f5d4]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-white/70 mb-1.5">
                      Password
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-4 py-2.5 rounded-xl bg-black/50 border border-white/20 text-white focus:outline-none focus:border-[#00f5d4]"
                    />
                  </div>
                  <div className="text-center text-xs text-white/40 uppercase tracking-widest">
                    — OR Organizer Passcode —
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs uppercase tracking-wider text-white/70 mb-1.5">
                  Organizer Passcode
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-white/40 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter organizer passcode"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-black/50 border border-white/20 text-white font-mono-tech focus:outline-none focus:border-[#ff2a85]"
                  />
                </div>
              </div>

              {authError && (
                <div className="px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-300 text-xs">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                className="w-full vice-btn-cyan py-3.5 rounded-xl font-display text-2xl tracking-wider cursor-pointer"
              >
                ACCESS ADMIN DASHBOARD
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden pb-12">
      <ViceBackdrop variant="admin" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {/* Top Bar */}
        <header className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#ff2a85] to-[#00f5d4] flex items-center justify-center text-black">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                Grand Tech Ai • Live Standings
              </span>
              <h1 className="font-display text-3xl sm:text-4xl tracking-wider text-white leading-none">
                Vice City Admin Panel
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="vice-btn-cyan px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              disabled={teams.length === 0}
              onClick={() => {
                soundEngine.playClick();
                setConfirmClearOpen(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-sm text-amber-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear History</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm text-white cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-sm text-rose-200 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Action Error Banner */}
        {actionError && (
          <div className="px-4 py-3 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-sm flex items-center justify-between gap-3">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="p-1 rounded-lg hover:bg-white/10 text-rose-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Event Start & Countdown Command Control */}
        <section className="glass-panel-pink rounded-2xl p-4 sm:p-5 border border-[#ff2a85]/45 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-black/50 border border-white/15">
              <Clock className="w-5 h-5 text-[#00f5d4]" />
              <div>
                <div className="text-[10px] font-mono-tech uppercase tracking-widest text-white/55">
                  Event Clock
                </div>
                <div className="font-mono-tech text-2xl font-bold text-white leading-none">
                  {eventClock.isExpired ? '00:00' : eventClock.formatted}
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono-tech font-bold uppercase border ${
                    eventConfig.status === 'running'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                      : eventConfig.status === 'paused'
                        ? 'bg-[#00f5d4]/20 text-[#00f5d4] border-[#00f5d4]/50'
                        : eventConfig.status === 'ended'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-400/50'
                          : 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                  }`}
                >
                  {eventConfig.status === 'running'
                    ? 'LIVE • MISSIONS UNLOCKED'
                    : eventConfig.status === 'paused'
                      ? 'PAUSED • TIMER FROZEN'
                      : eventConfig.status === 'ended'
                        ? 'ENDED'
                        : 'STANDBY • MISSIONS LOCKED'}
                </span>
              </div>
              <p className="text-xs text-white/75 mt-1">
                {eventConfig.status === 'running'
                  ? 'Participants can access all 8 missions and their 60-minute countdown is running.'
                  : eventConfig.status === 'paused'
                    ? 'Event timer is frozen and missions are temporarily paused. Click Resume when ready.'
                    : eventConfig.status === 'ended'
                      ? 'Heist clock stopped. Teams can still submit their completed progress.'
                      : 'Waiting for you to start. Participants see Standby until you click Start Heist.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {eventConfig.status !== 'running' && (
              <button
                type="button"
                disabled={eventBusy}
                onClick={async () => {
                  setEventBusy(true);
                  setActionError(null);
                  try {
                    const next = await startHeistEvent(eventConfig);
                    setEventConfig(next);
                    soundEngine.playMissionComplete();
                  } catch (err) {
                    soundEngine.playError();
                    setActionError(err instanceof Error ? err.message : 'Failed to start heist.');
                  } finally {
                    setEventBusy(false);
                  }
                }}
                className="vice-btn-primary px-6 py-2.5 rounded-xl font-display text-2xl tracking-wider text-white flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>
                  {eventConfig.status === 'paused'
                    ? 'RESUME HEIST'
                    : eventConfig.status === 'ended'
                      ? 'RESTART HEIST'
                      : 'START HEIST'}
                </span>
              </button>
            )}

            {eventConfig.status === 'running' && (
              <button
                type="button"
                disabled={eventBusy}
                onClick={async () => {
                  setEventBusy(true);
                  setActionError(null);
                  try {
                    const next = await pauseHeistEvent(eventConfig);
                    setEventConfig(next);
                    soundEngine.playClick();
                  } catch (err) {
                    soundEngine.playError();
                    setActionError(err instanceof Error ? err.message : 'Failed to pause heist.');
                  } finally {
                    setEventBusy(false);
                  }
                }}
                className="vice-btn-cyan px-5 py-2.5 rounded-xl font-display text-xl tracking-wider flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Pause className="w-4 h-4 fill-current" />
                <span>PAUSE TIME</span>
              </button>
            )}

            {(eventConfig.status === 'running' || eventConfig.status === 'paused') && (
              <button
                type="button"
                disabled={eventBusy}
                onClick={async () => {
                  setEventBusy(true);
                  setActionError(null);
                  try {
                    const next = await endHeistEvent(eventConfig);
                    setEventConfig(next);
                    soundEngine.playClick();
                  } catch (err) {
                    soundEngine.playError();
                    setActionError(err instanceof Error ? err.message : 'Failed to end heist.');
                  } finally {
                    setEventBusy(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 font-display text-xl tracking-wider text-white flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Square className="w-4 h-4 fill-white" />
                <span>END HEIST</span>
              </button>
            )}

            {eventConfig.status !== 'waiting' && (
              <button
                type="button"
                disabled={eventBusy}
                onClick={async () => {
                  setEventBusy(true);
                  setActionError(null);
                  try {
                    const next = await resetHeistEvent();
                    setEventConfig(next);
                    soundEngine.playClick();
                  } catch (err) {
                    soundEngine.playError();
                    setActionError(err instanceof Error ? err.message : 'Failed to reset heist.');
                  } finally {
                    setEventBusy(false);
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Standby</span>
              </button>
            )}
          </div>
        </section>

        {/* Stats + Search */}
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
          <div className="glass-panel rounded-2xl p-4 flex items-center">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-white/40 absolute left-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search crew name..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/50 border border-white/15 text-sm text-white focus:outline-none focus:border-[#00f5d4]"
              />
            </div>
          </div>
        </div>

        {/* Live Leaderboard Table */}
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
                            onClick={() => openInspector(team)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff2a85]/20 hover:bg-[#ff2a85]/35 border border-[#ff2a85]/45 text-xs text-white cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Answers & Score</span>
                          </button>
                          <button
                            type="button"
                            title={`Delete ${team.name}`}
                            onClick={async () => {
                              setActionError(null);
                              try {
                                await deleteTeam(team.id);
                                setTeams((prev) => prev.filter((t) => t.id !== team.id));
                                if (inspectedTeam?.id === team.id) setInspectedTeam(null);
                                soundEngine.playClick();
                              } catch (err) {
                                soundEngine.playError();
                                setActionError(
                                  err instanceof Error ? err.message : 'Failed to delete crew.'
                                );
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
                      No teams found yet. Teams appear live as crews join the heist.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Team Answer Inspector & Manual Scoring Modal */}
      {inspectedTeam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto glass-panel-pink rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <span className="text-xs font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                  Crew Submission Inspector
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

            {/* Manual Judge Score Control */}
            <div className="rounded-2xl bg-black/50 border border-[#ffd166]/40 p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl text-[#ffd166]">
                  Manual Judge Evaluation (AI Prompt / Code Review)
                </h3>
                <p className="text-xs text-white/65">
                  Award 0–100 manual points based on Mission 5 Prompt quality & coding clarity.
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

            {/* All 8 Mission Answers */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BUILDINGS.filter((b) => b.id !== 'vault').map((b) => {
                const entry = inspectedTeam.missions?.[b.id as MissionId];
                return (
                  <div
                    key={b.id}
                    className={`rounded-2xl p-4 border ${
                      entry?.completed
                        ? 'bg-black/45 border-emerald-400/35'
                        : 'bg-black/25 border-white/10 opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-display text-xl text-white tracking-wider">
                        M{b.number}: {b.buildingName} ({b.category})
                      </span>
                      <span
                        className={`text-[10px] font-mono-tech px-2 py-0.5 rounded-full ${
                          entry?.completed
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-white/10 text-white/50'
                        }`}
                      >
                        {entry?.completed ? 'DONE' : 'PENDING'}
                      </span>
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
              records, progress, and submitted mission answers. Export CSV first if you want a
              backup.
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
                  setActionError(null);
                  try {
                    await clearAllTeams();
                    setTeams([]);
                    setInspectedTeam(null);
                    setConfirmClearOpen(false);
                    soundEngine.playClick();
                  } catch (err) {
                    soundEngine.playError();
                    setActionError(
                      err instanceof Error ? err.message : 'Failed to clear team history.'
                    );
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
