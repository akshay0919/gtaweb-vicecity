import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BrainCircuit,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Play,
  Settings,
  ShieldAlert,
  Square,
  Trophy,
  Unlock,
  X,
} from 'lucide-react';
import { ViceBackdrop } from '../components/ViceBackdrop';
import { AdminRound1Tab } from '../components/admin/AdminRound1Tab';
import { AdminRound2Tab } from '../components/admin/AdminRound2Tab';
import { AdminRound3Tab } from '../components/admin/AdminRound3Tab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';
import {
  ensureAdminPasscodeSession,
  loginAdminWithEmail,
  logoutAdmin,
  seedDemoTeamsIfEmpty,
  subscribeAllTeams,
  subscribeEventConfig,
} from '../services/teamService';
import {
  DEFAULT_GLOBAL_EVENT_STATE,
  DEFAULT_ROUND1_CATEGORY_STATUS,
  DEFAULT_ROUND_SETTINGS,
  setRoundControlStatus,
  subscribeGlobalEventState,
  subscribeRound1CategoryStatuses,
  subscribeRoundSettings,
} from '../services/eventService';
import {
  DEFAULT_ROUND_TIMERS,
  endRoundTimer,
  resetRoundTimer,
  startRoundTimer,
  subscribeRoundTimers,
} from '../services/timerService';
import {
  subscribeAllQuizAttempts,
  subscribeQuizQuestions,
} from '../services/quizService';
import {
  DEFAULT_ROUND3_CONFIG,
  subscribeRound3Assignments,
  subscribeRound3Config,
} from '../services/round3Service';
import { endHeistEvent, resetHeistEvent, startHeistEvent } from '../services/teamService';
import { isSupabaseConfigured } from '../services/supabase';
import {
  HEIST_DURATION_MS,
  type EventConfig,
  type GlobalEventState,
  type QuizAttempt,
  type QuizCategory,
  type QuizQuestion,
  type Round3Assignment,
  type Round3Config,
  type RoundControlStatus,
  type RoundSetting,
  type RoundTimer,
  type TeamDocument,
} from '../types/game';
import { soundEngine } from '../utils/sound';

const ADMIN_SESSION_KEY = 'gta_vice_admin_authed';

type AdminTab = 'dashboard' | 'round1' | 'round2' | 'round3' | 'settings';

export const AdminPage: React.FC = () => {
  const navigate = useNavigate();
  const [authed, setAuthed] = useState(() => sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true');
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [teams, setTeams] = useState<TeamDocument[]>([]);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [eventConfig, setEventConfig] = useState<EventConfig>({
    status: 'waiting',
    startedAt: null,
    durationMs: HEIST_DURATION_MS,
  });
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
  const [round3Assignments, setRound3Assignments] = useState<Round3Assignment[]>([]);
  const [globalBusy, setGlobalBusy] = useState(false);

  const expectedPasscode = (import.meta.env.VITE_ADMIN_PASSCODE as string | undefined) || 'VICE2026';

  useEffect(() => {
    if (!authed) return;
    let active = true;
    const unsubs: (() => void)[] = [];

    (async () => {
      await ensureAdminPasscodeSession();
      if (!active) return;
      seedDemoTeamsIfEmpty();
      unsubs.push(subscribeAllTeams(setTeams));
      unsubs.push(subscribeEventConfig(setEventConfig));
      unsubs.push(subscribeGlobalEventState(setGlobalEventState));
      unsubs.push(subscribeRoundSettings(setRoundSettings));
      unsubs.push(subscribeRoundTimers(setRoundTimers));
      unsubs.push(subscribeRound1CategoryStatuses(setRound1CategoryStatus));
      unsubs.push(subscribeQuizQuestions(setQuestions));
      unsubs.push(subscribeAllQuizAttempts(setAttempts));
      unsubs.push(subscribeRound3Config(setRound3Config));
      unsubs.push(subscribeRound3Assignments(setRound3Assignments));
    })();

    return () => {
      active = false;
      unsubs.forEach((u) => u());
    };
  }, [authed]);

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

  const handleRoundStateSwitch = async (
    round: 'round1' | 'round2',
    status: RoundControlStatus
  ) => {
    setGlobalBusy(true);
    setActionError(null);
    try {
      const currentTimer = roundTimers[round];
      const durationMin =
        round === 'round1'
          ? roundSettings.round1.durationMinutes
          : roundSettings.round2.durationMinutes;

      if (status === 'active') {
        const res = await startRoundTimer(round, currentTimer, globalEventState);
        setRoundTimers((prev) => ({ ...prev, [round]: res.timer }));
        setGlobalEventState(res.globalState);
        if (round === 'round2') {
          const nextCfg = await startHeistEvent({
            ...eventConfig,
            durationMs: res.timer.configuredDuration * 1000,
          });
          setEventConfig(nextCfg);
        }
      } else if (status === 'ended') {
        const res = await endRoundTimer(round, currentTimer, globalEventState);
        setRoundTimers((prev) => ({ ...prev, [round]: res.timer }));
        setGlobalEventState(res.globalState);
        if (round === 'round2') {
          const nextCfg = await endHeistEvent(eventConfig);
          setEventConfig(nextCfg);
        }
      } else {
        const next = await setRoundControlStatus(round, status, globalEventState, durationMin);
        setGlobalEventState(next);
        if (currentTimer.status !== 'idle') {
          const res = await resetRoundTimer(round, currentTimer, next);
          setRoundTimers((prev) => ({ ...prev, [round]: res.timer }));
          setGlobalEventState({ ...res.globalState, [`${round}Status`]: status });
        }
        if (round === 'round2') {
          const nextCfg = await resetHeistEvent();
          setEventConfig(nextCfg);
        }
      }
      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      setActionError(err instanceof Error ? err.message : 'Failed to update round state.');
    } finally {
      setGlobalBusy(false);
    }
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

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'round1', label: 'Round 1', icon: <BrainCircuit className="w-4 h-4" /> },
    { id: 'round2', label: 'Round 2', icon: <MapPin className="w-4 h-4" /> },
    { id: 'round3', label: 'Round 3', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const statusButtons: { status: RoundControlStatus; label: string; icon: React.ReactNode }[] = [
    { status: 'locked', label: 'Locked', icon: <Lock className="w-3.5 h-3.5" /> },
    { status: 'unlocked', label: 'Unlocked', icon: <Unlock className="w-3.5 h-3.5" /> },
    { status: 'active', label: 'Active', icon: <Play className="w-3.5 h-3.5" /> },
    { status: 'ended', label: 'Ended', icon: <Square className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden pb-12">
      <ViceBackdrop variant="admin" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {/* Top Bar with Navigation Tabs */}
        <header className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#ff2a85] to-[#00f5d4] flex items-center justify-center text-black">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                Grand Tech Ai • Two-Round Command
              </span>
              <h1 className="font-display text-3xl sm:text-4xl tracking-wider text-white leading-none">
                Vice City Admin HQ
              </h1>
            </div>
          </div>

          {/* 4 Navigation Tabs */}
          <nav className="flex flex-wrap items-center gap-1.5 bg-black/45 p-1.5 rounded-2xl border border-white/10">
            {navItems.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveTab(tab.id);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#ff2a85] to-[#ff7b00] text-white shadow-[0_0_18px_rgba(255,42,133,0.45)]'
                      : 'text-white/70 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm text-white cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-sm text-rose-200 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Global Error Banner */}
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

        {/* TAB 1: DASHBOARD (Global Event Management + Summary) */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Global Overview Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="glass-panel rounded-2xl p-4">
                <div className="text-xs uppercase text-white/55">Total Registered Teams</div>
                <div className="font-display text-4xl text-white mt-1">{teams.length}</div>
              </div>
              <div className="glass-panel rounded-2xl p-4">
                <div className="text-xs uppercase text-white/55">Round 1 Completed</div>
                <div className="font-display text-4xl text-[#00f5d4] mt-1">
                  {attempts.filter((a) => a.completed).length}
                </div>
              </div>
              <div className="glass-panel rounded-2xl p-4">
                <div className="text-xs uppercase text-white/55">Round 2 Submitted</div>
                <div className="font-display text-4xl text-[#ff2a85] mt-1">
                  {teams.filter((t) => t.submitted).length}
                </div>
              </div>
              <div className="glass-panel rounded-2xl p-4">
                <div className="text-xs uppercase text-white/55">Round 1 Questions</div>
                <div className="font-display text-4xl text-[#ffd166] mt-1">{questions.length}</div>
              </div>
            </div>

            {/* Independent Round 1 & Round 2 Event Management Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Round 1 Event Control */}
              <section className="glass-panel-pink rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#00f5d4]/20 border border-[#00f5d4]/45 flex items-center justify-center text-[#00f5d4]">
                      <BrainCircuit className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                        Event Control • Round 1
                      </span>
                      <h2 className="font-display text-3xl text-white leading-none">
                        {roundSettings.round1.title}
                      </h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('round1')}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                  >
                    Open Round 1 →
                  </button>
                </div>

                <p className="text-xs text-white/75">
                  Independently control participant access and live status for Round 1 without
                  redeploying.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {statusButtons.map((btn) => {
                    const selected = globalEventState.round1Status === btn.status;
                    return (
                      <button
                        key={`r1-${btn.status}`}
                        type="button"
                        disabled={globalBusy}
                        onClick={() => handleRoundStateSwitch('round1', btn.status)}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-bold uppercase flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          selected
                            ? 'bg-[#00f5d4] text-[#050914] border-white shadow-[0_0_20px_rgba(0,245,212,0.5)]'
                            : 'bg-black/45 border-white/15 text-white/75 hover:bg-white/10'
                        }`}
                      >
                        {btn.icon}
                        <span>{btn.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Round 2 Event Control */}
              <section className="glass-panel-pink rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#ff2a85]/20 border border-[#ff2a85]/45 flex items-center justify-center text-[#ff2a85]">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] font-mono-tech uppercase tracking-widest text-[#ff2a85]">
                        Event Control • Round 2
                      </span>
                      <h2 className="font-display text-3xl text-white leading-none">
                        {roundSettings.round2.title}
                      </h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('round2')}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                  >
                    Open Round 2 →
                  </button>
                </div>

                <p className="text-xs text-white/75">
                  Independently control participant access and live status for Round 2 Vice City
                  Heist.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {statusButtons.map((btn) => {
                    const selected = globalEventState.round2Status === btn.status;
                    return (
                      <button
                        key={`r2-${btn.status}`}
                        type="button"
                        disabled={globalBusy}
                        onClick={() => handleRoundStateSwitch('round2', btn.status)}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-bold uppercase flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          selected
                            ? 'bg-gradient-to-r from-[#ff2a85] to-[#ff7b00] text-white border-white shadow-[0_0_20px_rgba(255,42,133,0.55)]'
                            : 'bg-black/45 border-white/15 text-white/75 hover:bg-white/10'
                        }`}
                      >
                        {btn.icon}
                        <span>{btn.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: ROUND 1 DASHBOARD */}
        {activeTab === 'round1' && (
          <AdminRound1Tab
            teams={teams}
            questions={questions}
            attempts={attempts}
            globalEventState={globalEventState}
            round1Setting={roundSettings.round1}
            round1Timer={roundTimers.round1}
            round1CategoryStatus={round1CategoryStatus}
            onCategoryStatusChange={setRound1CategoryStatus}
            onStateChange={setGlobalEventState}
            onTimerChange={(next) => setRoundTimers((prev) => ({ ...prev, round1: next }))}
            onError={setActionError}
          />
        )}

        {/* TAB 3: ROUND 2 DASHBOARD */}
        {activeTab === 'round2' && (
          <AdminRound2Tab
            teams={teams}
            setTeams={setTeams}
            eventConfig={eventConfig}
            setEventConfig={setEventConfig}
            globalEventState={globalEventState}
            setGlobalEventState={setGlobalEventState}
            round2Setting={roundSettings.round2}
            round2Timer={roundTimers.round2}
            setRound2Timer={(next) => setRoundTimers((prev) => ({ ...prev, round2: next }))}
            onError={setActionError}
          />
        )}

        {/* TAB 4: ROUND 3 CHALLENGE DRAW */}
        {activeTab === 'round3' && (
          <AdminRound3Tab
            teams={teams}
            setTeams={setTeams}
            round3Config={round3Config}
            setRound3Config={setRound3Config}
            assignments={round3Assignments}
            onError={setActionError}
          />
        )}

        {/* TAB 5: SETTINGS */}
        {activeTab === 'settings' && (
          <AdminSettingsTab
            roundSettings={roundSettings}
            globalEventState={globalEventState}
            roundTimers={roundTimers}
            eventConfig={eventConfig}
            onSettingsUpdated={setRoundSettings}
            onTimersUpdated={setRoundTimers}
            onGlobalStateUpdated={setGlobalEventState}
            onEventConfigUpdated={setEventConfig}
            onError={setActionError}
          />
        )}
      </div>
    </div>
  );
};
