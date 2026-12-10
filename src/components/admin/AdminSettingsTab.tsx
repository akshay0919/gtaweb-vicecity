import React, { useEffect, useState } from 'react';
import { Clock, Pause, Play, RotateCcw, Save, Sliders, Square } from 'lucide-react';
import { useServerRoundCountdown } from '../../hooks/useCountdown';
import { saveRoundSetting } from '../../services/eventService';
import {
  endHeistEvent,
  pauseHeistEvent,
  resetHeistEvent,
  startHeistEvent,
} from '../../services/teamService';
import {
  endRoundTimer,
  pauseRoundTimer,
  resetRoundTimer,
  resumeRoundTimer,
  setRoundTimerDuration,
  startRoundTimer,
} from '../../services/timerService';
import type { EventConfig, GlobalEventState, RoundSetting, RoundTimer } from '../../types/game';
import { soundEngine } from '../../utils/sound';

interface AdminSettingsTabProps {
  roundSettings: Record<'round1' | 'round2', RoundSetting>;
  globalEventState: GlobalEventState;
  roundTimers: Record<'round1' | 'round2', RoundTimer>;
  eventConfig: EventConfig;
  onSettingsUpdated: (next: Record<'round1' | 'round2', RoundSetting>) => void;
  onTimersUpdated: (next: Record<'round1' | 'round2', RoundTimer>) => void;
  onGlobalStateUpdated: (next: GlobalEventState) => void;
  onEventConfigUpdated: (next: EventConfig) => void;
  onError: (msg: string) => void;
}

const PRESET_MINUTES = [15, 30, 45, 60];
const PER_QUESTION_PRESETS = [30, 45, 60, 90, 120];

export const AdminSettingsTab: React.FC<AdminSettingsTabProps> = ({
  roundSettings,
  globalEventState,
  roundTimers,
  eventConfig,
  onSettingsUpdated,
  onTimersUpdated,
  onGlobalStateUpdated,
  onEventConfigUpdated,
  onError,
}) => {
  const [r1, setR1] = useState<RoundSetting>(roundSettings.round1);
  const [r2, setR2] = useState<RoundSetting>(roundSettings.round2);
  const [r1SecInput, setR1SecInput] = useState<string>(
    String(roundSettings.round1.perQuestionSeconds ?? 60)
  );
  const [r1Dirty, setR1Dirty] = useState(false);
  const [r2Dirty, setR2Dirty] = useState(false);
  const [saving, setSaving] = useState<'round1' | 'round2' | null>(null);
  const [timerBusy, setTimerBusy] = useState<'round1' | 'round2' | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const r1Clock = useServerRoundCountdown(roundTimers.round1);
  const r2Clock = useServerRoundCountdown(roundTimers.round2);

  // Sync incoming Supabase updates ONLY when local form is not currently being edited
  useEffect(() => {
    if (!r1Dirty) {
      setR1(roundSettings.round1);
      setR1SecInput(String(roundSettings.round1.perQuestionSeconds ?? 60));
    }
  }, [roundSettings.round1, r1Dirty]);

  useEffect(() => {
    if (!r2Dirty) {
      setR2(roundSettings.round2);
    }
  }, [roundSettings.round2, r2Dirty]);

  const handleSave = async (target: RoundSetting) => {
    setSaving(target.id);
    setSavedMsg(null);
    try {
      const normalizedTarget: RoundSetting =
        target.id === 'round1'
          ? {
              ...target,
              perQuestionSeconds: Math.max(
                5,
                Math.min(600, Math.round(Number(r1SecInput) || target.perQuestionSeconds || 60))
              ),
            }
          : target;

      const saved = await saveRoundSetting(normalizedTarget, globalEventState);
      if (target.id === 'round1') {
        setR1(saved);
        setR1SecInput(String(saved.perQuestionSeconds ?? 60));
        setR1Dirty(false);
      } else {
        const updatedTimer = await setRoundTimerDuration(
          'round2',
          target.durationMinutes,
          roundTimers.round2,
          globalEventState
        );
        onTimersUpdated({ ...roundTimers, round2: updatedTimer });
        setR2(saved);
        setR2Dirty(false);
      }

      onSettingsUpdated({ ...roundSettings, [saved.id]: saved });
      setSavedMsg(
        saved.id === 'round1'
          ? `${saved.title} saved! Per-question timer set to ${saved.perQuestionSeconds ?? 60}s per question.`
          : `${saved.title} timer (${target.durationMinutes} min) & settings saved!`
      );
      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      onError(err instanceof Error ? err.message : 'Failed to save round settings.');
    } finally {
      setSaving(null);
    }
  };

  const handlePresetPerQuestion = async (secs: number) => {
    const nextR1: RoundSetting = { ...r1, perQuestionSeconds: secs };
    setR1(nextR1);
    setR1SecInput(String(secs));
    setR1Dirty(false);
    setSaving('round1');
    setSavedMsg(null);
    try {
      const saved = await saveRoundSetting(nextR1, globalEventState);
      onSettingsUpdated({ ...roundSettings, round1: saved });
      setSavedMsg(`Round 1 per-question timer updated to ${secs}s immediately!`);
      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      onError(err instanceof Error ? err.message : 'Failed to save per-question timer.');
    } finally {
      setSaving(null);
    }
  };

  const handleTimerAction = async (
    roundName: 'round1' | 'round2',
    action: 'start' | 'pause' | 'resume' | 'end' | 'reset'
  ) => {
    setTimerBusy(roundName);
    setSavedMsg(null);
    try {
      const currentTimer = roundTimers[roundName];
      let res: { timer: RoundTimer; globalState: GlobalEventState };

      if (action === 'start') {
        res = await startRoundTimer(roundName, currentTimer, globalEventState);
      } else if (action === 'pause') {
        res = await pauseRoundTimer(roundName, currentTimer, globalEventState);
      } else if (action === 'resume') {
        res = await resumeRoundTimer(roundName, currentTimer, globalEventState);
      } else if (action === 'end') {
        res = await endRoundTimer(roundName, currentTimer, globalEventState);
      } else {
        res = await resetRoundTimer(roundName, currentTimer, globalEventState);
      }

      onTimersUpdated({ ...roundTimers, [roundName]: res.timer });
      onGlobalStateUpdated(res.globalState);

      if (roundName === 'round2') {
        if (action === 'start' || action === 'resume') {
          const nextCfg = await startHeistEvent({
            ...eventConfig,
            durationMs: res.timer.configuredDuration * 1000,
          });
          onEventConfigUpdated(nextCfg);
        } else if (action === 'pause') {
          const nextCfg = await pauseHeistEvent(eventConfig);
          onEventConfigUpdated(nextCfg);
        } else if (action === 'end') {
          const nextCfg = await endHeistEvent(eventConfig);
          onEventConfigUpdated(nextCfg);
        } else {
          const nextCfg = await resetHeistEvent();
          onEventConfigUpdated(nextCfg);
        }
      }

      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      onError(err instanceof Error ? err.message : `Failed to ${action} ${roundName} timer.`);
    } finally {
      setTimerBusy(null);
    }
  };

  const renderTimerControls = (
    roundName: 'round1' | 'round2',
    setting: RoundSetting,
    setSetting: React.Dispatch<React.SetStateAction<RoundSetting>>,
    timer: RoundTimer,
    clock: ReturnType<typeof useServerRoundCountdown>,
    accentCyan: boolean
  ) => {
    const busy = timerBusy === roundName;
    const isRunning = timer.status === 'running';
    const isPaused = timer.status === 'paused';
    const isIdle = timer.status === 'idle';

    return (
      <div className="space-y-4">
        {/* Preset Buttons + Custom Input (Round 2 Overall Heist Timer only) */}
        {roundName === 'round2' && (
          <div>
            <label className="block text-xs uppercase text-white/65 mb-2">
              Timer Duration Presets & Custom (Minutes)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {PRESET_MINUTES.map((mins) => {
                const selected = setting.durationMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setR2Dirty(true);
                      setSetting({ ...setting, durationMinutes: mins });
                    }}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-mono-tech font-bold transition cursor-pointer ${
                      selected
                        ? 'bg-gradient-to-r from-[#ff2a85] to-[#ff7b00] text-white border-white shadow-[0_0_16px_rgba(255,42,133,0.45)]'
                        : 'bg-black/45 border-white/15 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    {mins}m
                  </button>
                );
              })}
              <div className="flex items-center gap-1.5 ml-auto">
                <span className="text-[11px] font-mono-tech text-white/55">Custom:</span>
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={setting.durationMinutes}
                  onChange={(e) => {
                    setR2Dirty(true);
                    setSetting({
                      ...setting,
                      durationMinutes: Math.max(1, Number(e.target.value) || 15),
                    });
                  }}
                  className="w-20 px-3 py-2 rounded-xl bg-black/55 border border-white/20 text-white font-mono-tech text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {/* Live Synchronized Round Control Box */}
        <div className="rounded-2xl bg-black/50 border border-white/15 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Clock className={`w-5 h-5 ${accentCyan ? 'text-[#00f5d4]' : 'text-[#ff2a85]'}`} />
              <div>
                <div className="text-[10px] font-mono-tech uppercase tracking-widest text-white/55">
                  {roundName === 'round1'
                    ? `Weground Mode • ${setting.perQuestionSeconds ?? 60}s per Question`
                    : `Live Server Countdown (${Math.max(1, Math.round(timer.configuredDuration / 60))}m saved)`}
                </div>
                <div className="font-mono-tech text-2xl font-bold text-white leading-none">
                  {roundName === 'round1'
                    ? timer.status.toUpperCase()
                    : clock.isEnded || clock.isExpired
                      ? '00:00'
                      : clock.formatted}
                </div>
              </div>
            </div>

            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono-tech font-bold uppercase border ${
                isRunning
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                  : isPaused
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                    : timer.status === 'ended'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-400/50'
                      : 'bg-white/10 text-white/70 border-white/20'
              }`}
            >
              {timer.status.toUpperCase()}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isRunning && !isPaused && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTimerAction(roundName, 'start')}
                className="vice-btn-primary px-4 py-2 rounded-xl font-display text-lg tracking-wider text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>{timer.status === 'ended' ? 'Restart Round' : 'Start Round'}</span>
              </button>
            )}

            {isRunning && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTimerAction(roundName, 'pause')}
                className="vice-btn-cyan px-4 py-2 rounded-xl font-display text-lg tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>Pause Round</span>
              </button>
            )}

            {isPaused && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTimerAction(roundName, 'resume')}
                className="vice-btn-cyan px-4 py-2 rounded-xl font-display text-lg tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Resume Round</span>
              </button>
            )}

            {(isRunning || isPaused) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTimerAction(roundName, 'end')}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 font-display text-lg tracking-wider text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Square className="w-3.5 h-3.5 fill-white" />
                <span>End Round</span>
              </button>
            )}

            {!isIdle && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTimerAction(roundName, 'reset')}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Timer</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {savedMsg && (
        <div className="px-4 py-3 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-sm">
          {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Round 1 Settings + Timer Card */}
        <div className="glass-panel-pink rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-3 border-b border-white/10 pb-3">
            <Sliders className="w-5 h-5 text-[#00f5d4]" />
            <h2 className="font-display text-3xl text-white tracking-wider">
              Round 1 Timer & Settings (Quiz)
            </h2>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs uppercase text-white/65 mb-1">Display Title</label>
              <input
                type="text"
                value={r1.title}
                onChange={(e) => {
                  setR1Dirty(true);
                  setR1({ ...r1, title: e.target.value });
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/55 border border-white/20 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase text-white/65 mb-1">Description</label>
              <textarea
                rows={2}
                value={r1.description}
                onChange={(e) => {
                  setR1Dirty(true);
                  setR1({ ...r1, description: e.target.value });
                }}
                className="w-full px-3.5 py-2 rounded-xl bg-black/55 border border-white/20 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase text-white/65 mb-1">Question Limit</label>
              <input
                type="number"
                min={1}
                max={100}
                value={r1.totalQuestions}
                onChange={(e) => {
                  setR1Dirty(true);
                  setR1({ ...r1, totalQuestions: Math.max(1, Number(e.target.value) || 30) });
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/55 border border-white/20 text-white font-mono-tech"
              />
            </div>

            {/* Per-Question Countdown Timer (Weground Mode) */}
            <div className="rounded-2xl bg-black/45 border border-[#00f5d4]/30 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs uppercase tracking-wider text-[#00f5d4] font-bold">
                  Per Question Timer (Seconds)
                </label>
                <span className="text-[11px] font-mono-tech text-white/65">
                  Active: {roundSettings.round1.perQuestionSeconds ?? 60}s / question
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {PER_QUESTION_PRESETS.map((secs) => {
                  const selected = Number(r1SecInput) === secs;
                  return (
                    <button
                      key={secs}
                      type="button"
                      disabled={saving === 'round1'}
                      onClick={() => handlePresetPerQuestion(secs)}
                      className={`px-3.5 py-2 rounded-xl border text-xs font-mono-tech font-bold transition cursor-pointer ${
                        selected
                          ? 'bg-[#00f5d4] text-[#050914] border-white shadow-[0_0_16px_rgba(0,245,212,0.45)]'
                          : 'bg-black/55 border-white/15 text-white/80 hover:bg-white/10'
                      }`}
                    >
                      {secs}s
                    </button>
                  );
                })}
                <div className="flex items-center gap-1.5 ml-auto">
                  <span className="text-[11px] font-mono-tech text-white/55">Custom:</span>
                  <input
                    type="number"
                    min={5}
                    max={600}
                    value={r1SecInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setR1Dirty(true);
                      setR1SecInput(raw);
                      const parsed = Number(raw);
                      if (raw !== '' && !Number.isNaN(parsed) && parsed >= 5) {
                        setR1({ ...r1, perQuestionSeconds: Math.min(600, Math.round(parsed)) });
                      }
                    }}
                    className="w-20 px-3 py-2 rounded-xl bg-black/65 border border-white/25 text-white font-mono-tech text-sm"
                  />
                  <span className="text-xs font-mono-tech text-white/60">sec</span>
                </div>
              </div>
              <p className="text-[11px] text-white/60">
                Click a preset (saves immediately) or type a custom value and click Save below.
              </p>
            </div>

            {renderTimerControls('round1', r1, setR1, roundTimers.round1, r1Clock, true)}
          </div>

          <button
            type="button"
            disabled={saving === 'round1'}
            onClick={() => handleSave(r1)}
            className="vice-btn-cyan px-6 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving === 'round1' ? 'Saving...' : 'Save Round 1 Timer Configuration'}</span>
          </button>
        </div>

        {/* Round 2 Settings + Timer Card */}
        <div className="glass-panel-pink rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-3 border-b border-white/10 pb-3">
            <Sliders className="w-5 h-5 text-[#ff2a85]" />
            <h2 className="font-display text-3xl text-white tracking-wider">
              Round 2 Timer & Settings (Heist)
            </h2>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs uppercase text-white/65 mb-1">Display Title</label>
              <input
                type="text"
                value={r2.title}
                onChange={(e) => {
                  setR2Dirty(true);
                  setR2({ ...r2, title: e.target.value });
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/55 border border-white/20 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase text-white/65 mb-1">Description</label>
              <textarea
                rows={2}
                value={r2.description}
                onChange={(e) => {
                  setR2Dirty(true);
                  setR2({ ...r2, description: e.target.value });
                }}
                className="w-full px-3.5 py-2 rounded-xl bg-black/55 border border-white/20 text-white text-sm"
              />
            </div>

            {renderTimerControls('round2', r2, setR2, roundTimers.round2, r2Clock, false)}
          </div>

          <button
            type="button"
            disabled={saving === 'round2'}
            onClick={() => handleSave(r2)}
            className="vice-btn-primary px-6 py-2.5 rounded-xl text-sm font-bold text-white flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving === 'round2' ? 'Saving...' : 'Save Round 2 Timer Configuration'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
