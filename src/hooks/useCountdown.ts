import { useEffect, useState } from 'react';
import { HEIST_DURATION_MS } from '../types/game';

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
    isUrgent: !isStandby && remainingMs > 0 && remainingMs <= 10 * 60 * 1000,
    isStandby,
  };
}
