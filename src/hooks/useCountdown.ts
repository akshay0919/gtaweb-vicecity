import { useEffect, useState } from 'react';
import { HEIST_DURATION_MS, type RoundTimer } from '../types/game';
import { computeLiveRemainingMs } from '../services/timerService';

export interface CountdownState {
  remainingMs: number;
  minutes: number;
  seconds: number;
  formatted: string;
  isExpired: boolean;
  isUrgent: boolean;
  isStandby: boolean;
}

export function useCountdown(
  startTimeMs: number | null | undefined,
  stopped = false,
  durationMs = HEIST_DURATION_MS,
  pausedRemainingMs?: number | null
): CountdownState {
  const [now, setNow] = useState(() => Date.now());
  const isStandby = !startTimeMs && pausedRemainingMs == null;

  useEffect(() => {
    if (stopped || isStandby) return;
    setNow(Date.now());
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [stopped, isStandby]);

  const remainingMs =
    pausedRemainingMs != null
      ? Math.max(0, pausedRemainingMs)
      : isStandby
        ? durationMs
        : Math.max(0, durationMs - Math.max(0, now - (startTimeMs as number)));

  const totalSeconds = Math.floor(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return {
    remainingMs,
    minutes,
    seconds,
    formatted,
    isExpired: !isStandby && remainingMs <= 0,
    isUrgent: !isStandby && remainingMs > 0 && remainingMs <= 5 * 60 * 1000,
    isStandby,
  };
}

export interface ServerCountdownState extends CountdownState {
  isPaused: boolean;
  isEnded: boolean;
}

export function useServerRoundCountdown(timer: RoundTimer): ServerCountdownState {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (timer.status !== 'running') return;
    setNow(Date.now());
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [timer.status, timer.startedAt, timer.remainingTime]);

  const remainingMs = computeLiveRemainingMs(timer, now);
  const totalSeconds = Math.floor(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const isStandby = timer.status === 'idle';
  const isPaused = timer.status === 'paused';
  const isEnded = timer.status === 'ended' || (timer.status === 'running' && remainingMs <= 0);

  return {
    remainingMs,
    minutes,
    seconds,
    formatted,
    isExpired: isEnded,
    isUrgent: timer.status === 'running' && remainingMs > 0 && remainingMs <= 5 * 60 * 1000,
    isStandby,
    isPaused,
    isEnded,
  };
}
