import { useCallback, useEffect, useRef, useState } from 'react';
import type { TimerMode, TimerState } from '../types';
import { audioEngine } from '../utils/audioEngine';
import {
  formatTime,
  getInitialTimerState,
  saveState,
  STORAGE_KEYS,
  TIMER_MODES,
} from '../utils/storage';

interface UseTimerOptions {
  onComplete: (mode: TimerMode, minutes: number) => void;
}

export function useTimer({ onComplete }: UseTimerOptions) {
  const [timer, setTimer] = useState<TimerState>(() => getInitialTimerState());
  const timerRef = useRef<TimerState>(timer);
  const workerRef = useRef<Worker | null>(null);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    timerRef.current = timer;
    saveState(STORAGE_KEYS.timer, timer);

    if (timer.running) {
      document.title = `${formatTime(timer.remainingSeconds)} · OdinEye`;
    } else {
      document.title = 'OdinEye — Study Timer & Daily Word Puzzle';
    }
  }, [timer]);

  const handleTick = useCallback(() => {
    const current = timerRef.current;
    if (!current.running || !current.endTime) return;
    const nextRemaining = Math.max(0, Math.ceil((current.endTime - Date.now()) / 1000));
    if (nextRemaining === current.remainingSeconds) return;

    if (nextRemaining === 0) {
      const completedMode = current.mode;
      const completedMinutes = Math.max(1, Math.round(current.totalSeconds / 60));
      const updated: TimerState = {
        ...current,
        remainingSeconds: 0,
        running: false,
        endTime: null,
      };
      timerRef.current = updated;
      setTimer(updated);
      workerRef.current?.postMessage('stop');
      audioEngine.playCompletionChime();
      onCompleteRef.current(completedMode, completedMinutes);

      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification('OdinEye', {
            body: `${TIMER_MODES[completedMode].label} complete.`,
          });
        } catch {
          // Ignore notification errors in sandboxed frames
        }
      }
    } else {
      const updated: TimerState = {
        ...current,
        remainingSeconds: nextRemaining,
      };
      timerRef.current = updated;
      setTimer(updated);
    }
  }, []);

  useEffect(() => {
    try {
      const workerCode = [
        'var iv = null;',
        'self.onmessage = function(e) {',
        '  if (e.data === "start") {',
        '    if (iv) clearInterval(iv);',
        '    iv = setInterval(function() { self.postMessage("tick"); }, 250);',
        '  } else if (e.data === "stop") {',
        '    if (iv) { clearInterval(iv); iv = null; }',
        '  }',
        '};',
      ].join('\n');
      const blob = new Blob([workerCode], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);
      worker.onmessage = () => handleTick();
      worker.onerror = () => {
        workerRef.current = null;
      };
      workerRef.current = worker;

      if (timerRef.current.running) {
        worker.postMessage('start');
      }

      return () => {
        worker.terminate();
        URL.revokeObjectURL(url);
        workerRef.current = null;
      };
    } catch {
      workerRef.current = null;
      return undefined;
    }
  }, [handleTick]);

  // Main-thread heartbeat fallback for sandboxed iframes
  useEffect(() => {
    const id = window.setInterval(() => {
      if (timerRef.current.running) handleTick();
    }, 250);
    return () => window.clearInterval(id);
  }, [handleTick]);

  useEffect(() => {
    const onVisibility = () => {
      if (!document.hidden && timerRef.current.running) handleTick();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [handleTick]);

  const start = useCallback(() => {
    setTimer((prev) => {
      const nextRemaining = prev.remainingSeconds <= 0 ? prev.totalSeconds : prev.remainingSeconds;
      const updated: TimerState = {
        ...prev,
        remainingSeconds: nextRemaining,
        running: true,
        endTime: Date.now() + nextRemaining * 1000,
      };
      timerRef.current = updated;
      return updated;
    });
    workerRef.current?.postMessage('start');

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      try {
        Promise.resolve(Notification.requestPermission()).catch(() => {});
      } catch {
        // Ignore permission errors in restricted contexts
      }
    }
  }, []);

  const pause = useCallback(() => {
    workerRef.current?.postMessage('stop');
    setTimer((prev) => {
      const updated: TimerState = {
        ...prev,
        running: false,
        endTime: null,
      };
      timerRef.current = updated;
      return updated;
    });
  }, []);

  const toggle = useCallback(() => {
    if (timerRef.current.running) pause();
    else start();
  }, [pause, start]);

  const reset = useCallback(() => {
    workerRef.current?.postMessage('stop');
    setTimer((prev) => {
      const updated: TimerState = {
        ...prev,
        running: false,
        endTime: null,
        remainingSeconds: prev.totalSeconds,
      };
      timerRef.current = updated;
      return updated;
    });
  }, []);

  const setDurationMinutes = useCallback((minutes: number) => {
    const clamped = Math.max(5, Math.min(180, Math.round(minutes)));
    workerRef.current?.postMessage('stop');
    setTimer((prev) => {
      const updated: TimerState = {
        ...prev,
        totalSeconds: clamped * 60,
        remainingSeconds: clamped * 60,
        running: false,
        endTime: null,
      };
      timerRef.current = updated;
      return updated;
    });
  }, []);

  const setMode = useCallback((mode: TimerMode) => {
    const mins = TIMER_MODES[mode].minutes;
    workerRef.current?.postMessage('stop');
    const updated: TimerState = {
      mode,
      totalSeconds: mins * 60,
      remainingSeconds: mins * 60,
      running: false,
      endTime: null,
    };
    timerRef.current = updated;
    setTimer(updated);
  }, []);

  const adjustMinutes = useCallback(
    (delta: number) => {
      const currentMins = Math.round(timerRef.current.totalSeconds / 60);
      setDurationMinutes(currentMins + delta);
    },
    [setDurationMinutes]
  );

  const elapsedPct =
    timer.totalSeconds > 0
      ? Math.min(
          100,
          Math.max(0, ((timer.totalSeconds - timer.remainingSeconds) / timer.totalSeconds) * 100)
        )
      : 0;

  return {
    timer,
    elapsedPct,
    start,
    pause,
    toggle,
    reset,
    setMode,
    setDurationMinutes,
    adjustMinutes,
  };
}
