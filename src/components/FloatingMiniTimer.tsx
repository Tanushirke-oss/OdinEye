import {
  ChevronDown,
  ChevronUp,
  Clock,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  Target,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MiniSizeMode, TimerState } from '../types';
import { formatTime, TIMER_MODES } from '../utils/storage';

interface FloatingMiniTimerProps {
  timer: TimerState;
  elapsedPct: number;
  activeObjective: string;
  sizeMode: MiniSizeMode;
  onChangeSizeMode: (mode: MiniSizeMode) => void;
  onToggleRun: () => void;
  onReset: () => void;
  onPopOut: () => void;
}

const RING_CIRCUMFERENCE = 2 * Math.PI * 95; // ~596.9

export function FloatingMiniTimer({
  timer,
  elapsedPct,
  activeObjective,
  sizeMode,
  onChangeSizeMode,
  onToggleRun,
  onReset,
  onPopOut,
}: FloatingMiniTimerProps) {
  const [wallTime, setWallTime] = useState('--:--');

  useEffect(() => {
    const update = () => {
      try {
        setWallTime(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
      } catch {
        setWallTime('--:--');
      }
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  const formatted = formatTime(timer.remainingSeconds);
  const subText = `${TIMER_MODES[timer.mode].label} · ${timer.running ? 'Running' : 'Ready'}`;
  const ringOffset = RING_CIRCUMFERENCE * (1 - elapsedPct / 100);
  const handDeg = (elapsedPct / 100) * 360;

  const containerClass =
    sizeMode === 'maximized'
      ? 'fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-6 sm:right-6 z-50 sm:w-96 max-h-[85vh] overflow-y-auto rounded-lg chrono-stage-bg border-2 border-light-primary shadow-xl p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md'
      : sizeMode === 'minimized'
        ? 'fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-6 sm:right-6 z-50 sm:w-64 rounded-lg bg-light-surface-container-lowest border border-light-primary shadow-xl px-3 py-2 sm:p-gutter-sm flex flex-col gap-1 sm:gap-gutter-xs'
        : 'fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-6 sm:right-6 z-50 sm:w-80 rounded-lg bg-light-surface-container-lowest border border-light-primary shadow-xl px-3 py-2 sm:p-gutter-md flex flex-col gap-1.5 sm:gap-gutter-sm';

  return (
    <aside
      aria-label="Active Study Session Floating Mini Timer"
      className={containerClass}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-xs min-w-0">
          <span
            className={`inline-block w-2 h-2 rounded-full shrink-0 ${
              timer.running ? 'bg-light-tertiary' : 'bg-light-primary'
            }`}
            aria-hidden="true"
          />
          <span
            className={`font-label text-label-sm uppercase tracking-wider truncate ${
              timer.running ? 'text-light-tertiary' : 'text-light-primary'
            }`}
          >
            {timer.running ? 'Session Live' : 'Active Session'}
          </span>
        </div>

        <div className="flex items-center gap-gutter-xs shrink-0">
          <button
            type="button"
            onClick={onPopOut}
            aria-label="Pop out active session outside this site"
            title="Pop out timer (Picture-in-Picture)"
            className="inline-flex items-center justify-center w-7 h-7 rounded text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-on-surface transition-colors duration-state-change cursor-pointer"
          >
            <PictureInPicture2 className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() =>
              onChangeSizeMode(sizeMode === 'maximized' ? 'normal' : 'maximized')
            }
            aria-label={
              sizeMode === 'maximized'
                ? 'Restore active session clock size'
                : 'Maximize active session clock'
            }
            title={sizeMode === 'maximized' ? 'Restore size' : 'Maximize clock'}
            className="inline-flex items-center justify-center w-7 h-7 rounded text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-on-surface transition-colors duration-state-change cursor-pointer"
          >
            {sizeMode === 'maximized' ? (
              <Minimize2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              onChangeSizeMode(sizeMode === 'minimized' ? 'normal' : 'minimized')
            }
            aria-label={
              sizeMode === 'minimized'
                ? 'Expand active session clock'
                : 'Minimize active session clock'
            }
            title={sizeMode === 'minimized' ? 'Expand clock' : 'Minimize clock'}
            className="inline-flex items-center justify-center w-7 h-7 rounded text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-on-surface transition-colors duration-state-change cursor-pointer"
          >
            {sizeMode === 'minimized' ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Compact / Normal Clock Row */}
      {sizeMode !== 'maximized' && (
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col min-w-0">
            <span className="font-display text-headline-md text-light-on-surface tabular-nums leading-tight">
              {formatted}
            </span>
            <span className="font-body text-label-sm text-light-on-surface-variant truncate">
              {subText}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleRun}
            aria-label={
              timer.running
                ? 'Pause active study session'
                : 'Start active study session'
            }
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container hover:text-light-on-primary-container transition-colors duration-state-change cursor-pointer shrink-0"
          >
            {timer.running ? (
              <Pause className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
            )}
          </button>
        </div>
      )}

      {/* Maximized Circular Clock Object */}
      {sizeMode === 'maximized' && (
        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col items-center gap-gutter-md">
          <div className="relative w-56 h-56 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 220 220" className="w-full h-full" aria-hidden="true">
              <circle
                cx="110"
                cy="110"
                r="105"
                fill="#FAFAF2"
                stroke="#CAC7AE"
                strokeWidth="2"
              />
              <circle
                cx="110"
                cy="110"
                r="95"
                fill="#FFFFFF"
                stroke="#E3E3DB"
                strokeWidth="8"
              />
              <circle
                cx="110"
                cy="110"
                r="95"
                fill="none"
                stroke={timer.running ? '#A800AB' : '#626200'}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={ringOffset}
                transform="rotate(-90 110 110)"
              />
              <g stroke="#797862" strokeLinecap="round">
                {Array.from({ length: 12 }).map((_, idx) => (
                  <line
                    key={idx}
                    x1="110"
                    y1="22"
                    x2="110"
                    y2={idx % 3 === 0 ? '32' : '28'}
                    strokeWidth={idx % 3 === 0 ? '2.5' : '1.5'}
                    transform={`rotate(${idx * 30} 110 110)`}
                  />
                ))}
              </g>
              <g transform={`rotate(${handDeg.toFixed(1)} 110 110)`}>
                <polygon points="110,16 105,27 115,27" fill="#A800AB" />
              </g>
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center gap-gutter-xs px-7 text-center">
              <button
                type="button"
                role="switch"
                aria-checked={timer.running}
                aria-label="Toggle active session timer on or off"
                onClick={onToggleRun}
                className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-1 rounded-full border transition-colors duration-state-change cursor-pointer ${
                  timer.running
                    ? 'bg-light-tertiary-container text-light-on-tertiary-container border-light-tertiary'
                    : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-high'
                }`}
              >
                <span
                  className={`inline-block w-2 h-2 rounded-full ${
                    timer.running ? 'bg-light-tertiary' : 'bg-light-outline'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-label text-label-sm uppercase tracking-wider whitespace-nowrap">
                  {timer.running ? 'Timer On' : 'Timer Off'}
                </span>
              </button>

              <span className="font-display text-headline-lg text-light-on-surface tabular-nums leading-none">
                {formatted}
              </span>
              <span className="font-body text-label-sm text-light-on-surface-variant whitespace-nowrap">
                {subText}
              </span>
            </div>
          </div>

          <div className="w-full flex items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant">
            <div className="inline-flex items-center gap-gutter-xs text-light-on-surface-variant">
              <Clock className="w-4 h-4 text-light-secondary" aria-hidden="true" />
              <span className="font-display text-label-md text-light-on-surface tabular-nums">
                {wallTime}
              </span>
            </div>

            <div className="flex items-center gap-gutter-xs">
              <button
                type="button"
                onClick={onToggleRun}
                aria-label={
                  timer.running
                    ? 'Turn active session timer off'
                    : 'Turn active session timer on'
                }
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container hover:text-light-on-primary-container transition-colors duration-state-change cursor-pointer"
              >
                {timer.running ? (
                  <Pause className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onReset}
                aria-label="Reset active session timer"
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-high hover:text-light-on-surface transition-colors duration-state-change cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="font-label text-label-sm">Reset</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Progress & Active Objective Details */}
      {sizeMode !== 'minimized' && (
        <div className="flex flex-col gap-gutter-xs">
          <div className="w-full h-1.5 rounded-full bg-light-surface-container-highest overflow-hidden">
            <div
              className="h-full bg-light-primary transition-[width] duration-200 ease-out"
              style={{ width: `${elapsedPct}%` }}
            />
          </div>
          <div className="flex items-center gap-gutter-xs min-w-0">
            <Target className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
            <span className="font-body text-label-sm text-light-on-surface-variant truncate">
              {activeObjective}
            </span>
          </div>
        </div>
      )}
    </aside>
  );
}
