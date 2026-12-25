import { Minus, Pause, Play, Plus, RotateCcw, Target } from 'lucide-react';
import type { TimerMode, TimerState } from '../types';
import { DURATION_PRESETS, formatTime, TIMER_MODES } from '../utils/storage';

interface TimerStageProps {
  timer: TimerState;
  elapsedPct: number;
  activeObjective: string;
  todayFocusBlocks: number;
  dailyBlockGoal?: number;
  onSelectMode: (mode: TimerMode) => void;
  onSelectPreset: (minutes: number) => void;
  onAdjustMinutes: (delta: number) => void;
  onToggleRun: () => void;
  onReset: () => void;
}

const MODE_KEYS: TimerMode[] = ['focus', 'short', 'long'];

export function TimerStage({
  timer,
  elapsedPct,
  activeObjective,
  todayFocusBlocks,
  dailyBlockGoal = 5,
  onSelectMode,
  onSelectPreset,
  onAdjustMinutes,
  onToggleRun,
  onReset,
}: TimerStageProps) {
  const formatted = formatTime(timer.remainingSeconds);
  const [minsPart, secsPart] = formatted.split(':');
  const currentTotalMins = Math.round(timer.totalSeconds / 60);
  const activeSegments = Math.round((elapsedPct / 100) * 12);
  const isResumable = !timer.running && timer.remainingSeconds < timer.totalSeconds && timer.remainingSeconds > 0;
  const primaryLabel = timer.running ? 'Pause Timer' : isResumable ? 'Resume Focus' : 'Start Focus';
  const statusLabel = `${TIMER_MODES[timer.mode].shortLabel} · ${timer.running ? 'ACTIVE' : 'READY'}`;

  const getSegmentClass = (idx: number) => {
    if (idx >= activeSegments) {
      return 'bg-light-surface-container-lowest border-light-outline-variant';
    }
    if (idx < 4) return 'bg-light-primary-container border-light-primary';
    if (idx < 8) return 'bg-light-secondary-container border-light-secondary';
    return 'bg-light-tertiary-container border-light-tertiary';
  };

  const getMomentumBlockClass = (idx: number) => {
    if (idx >= todayFocusBlocks) return 'bg-light-surface-container-highest border border-transparent';
    if (idx % 3 === 0) return 'bg-light-primary-container border border-light-primary';
    if (idx % 3 === 1) return 'bg-light-secondary-container border border-light-secondary';
    return 'bg-light-tertiary-container border border-light-tertiary';
  };

  return (
    <section
      aria-label="Study Timer"
      className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
    >
      {/* Session Mode & Duration Presets */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Session mode">
          {MODE_KEYS.map((mode) => {
            const active = timer.mode === mode;
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectMode(mode)}
                className={`inline-flex items-center px-gutter-md py-gutter-xs rounded border font-label text-label-md whitespace-nowrap shrink-0 transition-colors duration-state-change cursor-pointer ${
                  active
                    ? 'bg-light-secondary-container text-light-on-secondary-container border-light-primary'
                    : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-high'
                }`}
              >
                {TIMER_MODES[mode].label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-gutter-xs" role="group" aria-label="Duration presets">
          {DURATION_PRESETS.map((mins) => {
            const active = currentTotalMins === mins;
            return (
              <button
                key={mins}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectPreset(mins)}
                className={`px-gutter-sm py-gutter-xs rounded border font-display text-label-sm tabular-nums whitespace-nowrap shrink-0 transition-colors duration-state-change cursor-pointer ${
                  active
                    ? 'bg-light-secondary-container text-light-on-secondary-container border-light-primary'
                    : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-high'
                }`}
              >
                {mins}m
              </button>
            );
          })}
        </div>
      </div>

      {/* Split Horizontal Chronometer Stage (7/5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        {/* Left 7 Cols: Triadic Split-Deck Chronometer Instrument */}
        <div className="lg:col-span-7 chrono-stage-bg rounded-lg border border-light-outline-variant overflow-hidden flex flex-col justify-between">
          <div className="grid grid-cols-3 h-1.5 w-full" aria-hidden="true">
            <div className="triadic-bar-1" />
            <div className="triadic-bar-2" />
            <div className="triadic-bar-3" />
          </div>

          <div className="p-gutter-lg flex flex-col justify-between gap-gutter-lg flex-1">
            {/* Instrument Top Meta Row */}
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-primary tracking-wider uppercase whitespace-nowrap">
                {statusLabel}
              </span>
              <span className="font-display text-label-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                {Math.round(elapsedPct)}% elapsed
              </span>
            </div>

            {/* Split-Block Digital Chronometer + Steppers */}
            <div className="flex items-center justify-center gap-2 sm:gap-gutter-md md:gap-gutter-lg">
              <button
                type="button"
                onClick={() => onAdjustMinutes(-5)}
                aria-label="Subtract 5 minutes"
                className="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-secondary-container hover:text-light-on-secondary-container hover:border-light-secondary transition-colors duration-state-change cursor-pointer shrink-0"
              >
                <Minus className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
              </button>

              <div className="flex items-center gap-1.5 sm:gap-gutter-md" aria-live="polite">
                <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2.5 sm:px-gutter-lg sm:py-gutter-md flex flex-col items-center gap-0.5 sm:gap-gutter-xs min-w-[4.75rem] sm:min-w-28 md:min-w-32">
                  <span className="font-display text-4xl sm:text-5xl md:text-display-lg text-light-on-surface tabular-nums select-none leading-none">
                    {minsPart}
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                    Min
                  </span>
                </div>

                <span
                  className="font-display text-3xl sm:text-5xl md:text-display-lg text-light-primary select-none leading-none"
                  aria-hidden="true"
                >
                  :
                </span>

                <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2.5 sm:px-gutter-lg sm:py-gutter-md flex flex-col items-center gap-0.5 sm:gap-gutter-xs min-w-[4.75rem] sm:min-w-28 md:min-w-32">
                  <span className="font-display text-4xl sm:text-5xl md:text-display-lg text-light-on-surface tabular-nums select-none leading-none">
                    {secsPart}
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                    Sec
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onAdjustMinutes(5)}
                aria-label="Add 5 minutes"
                className="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-secondary-container hover:text-light-on-secondary-container hover:border-light-secondary transition-colors duration-state-change cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
              </button>
            </div>

            {/* 12-Segment Precision Chronometer Ruler */}
            <div className="flex flex-col gap-gutter-xs">
              <div className="grid grid-cols-12 gap-gutter-xs" aria-hidden="true">
                {Array.from({ length: 12 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-2 rounded-sm border transition-colors duration-state-change ${getSegmentClass(idx)}`}
                  />
                ))}
              </div>
              <span className="sr-only">{formatted}</span>
            </div>

            {/* Chronometer Direct Controls */}
            <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={onToggleRun}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container hover:text-light-on-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change cursor-pointer whitespace-nowrap"
              >
                {timer.running ? (
                  <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span className="font-label text-label-lg">{primaryLabel}</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-lg">Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Session Momentum & Objective Spotlight */}
        <div className="lg:col-span-5 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                Active Objective
              </span>
              <div className="flex items-start gap-gutter-sm p-gutter-md rounded bg-light-surface-container border border-light-outline-variant">
                <Target className="w-4 h-4 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
                <span className="font-title text-title-md text-light-on-surface leading-snug">
                  {activeObjective}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-light-on-surface">
                  Daily Block Momentum
                </span>
                <span className="font-display text-label-sm text-light-primary tabular-nums whitespace-nowrap">
                  Today: {Math.min(todayFocusBlocks, dailyBlockGoal)} / {dailyBlockGoal} blocks
                </span>
              </div>
              <div
                className="grid grid-cols-5 gap-gutter-xs"
                aria-label={`${todayFocusBlocks} of ${dailyBlockGoal} daily blocks completed`}
              >
                {Array.from({ length: dailyBlockGoal }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-2.5 rounded-sm transition-colors duration-state-change ${getMomentumBlockClass(idx)}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
            <div className="w-full h-1.5 rounded-full bg-light-surface-container-highest overflow-hidden">
              <div
                className="h-full bg-light-primary transition-[width] duration-200 ease-out"
                style={{ width: `${elapsedPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={onToggleRun}
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container hover:text-light-on-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change cursor-pointer whitespace-nowrap"
                >
                  {timer.running ? (
                    <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="font-label text-label-lg">{primaryLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change cursor-pointer whitespace-nowrap"
                >
                  <span className="font-label text-label-lg">Reset Timer</span>
                </button>
              </div>

              <span className="font-display text-label-sm text-light-on-surface-variant tabular-nums hidden sm:inline whitespace-nowrap">
                Space · M
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
