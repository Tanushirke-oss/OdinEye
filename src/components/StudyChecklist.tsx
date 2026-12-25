import { ChevronRight, Crosshair, Plus, Puzzle, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import type { StudyTask, TaskCategory, TaskHistoryEntry } from '../types';

interface StudyChecklistProps {
  tasks: StudyTask[];
  todayCompletedEntries: TaskHistoryEntry[];
  onToggleTask: (id: string) => void;
  onFocusTask: (id: string) => void;
  onRemoveTask: (id: string) => void;
  onAddTask: (text: string, category: TaskCategory) => void;
  onClearDone: () => void;
  puzzleSolvedCount: number;
  puzzleTotalWords: number;
  puzzleUnlocksAvailable: number;
  onOpenPuzzle: () => void;
  embedded?: boolean;
}

export function StudyChecklist({
  tasks,
  todayCompletedEntries,
  onToggleTask,
  onFocusTask,
  onRemoveTask,
  onAddTask,
  onClearDone,
  puzzleSolvedCount,
  puzzleTotalWords,
  puzzleUnlocksAvailable,
  onOpenPuzzle,
  embedded = false,
}: StudyChecklistProps) {
  const [input, setInput] = useState('');
  const [category, setCategory] = useState<TaskCategory>('professional');

  const doneTasks = tasks.filter((t) => t.done);
  const proDone = todayCompletedEntries.filter((t) => t.category !== 'personal').length;
  const perDone = todayCompletedEntries.filter((t) => t.category === 'personal').length;
  const ratioMet = proDone >= 3 && perDone >= 2;
  const todayPoints = proDone * 15 + perDone * 10 + (ratioMet ? 25 : 0);

  const proPct = Math.min(100, Math.round((proDone / 3) * 100));
  const perPct = Math.min(100, Math.round((perDone / 2) * 100));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    onAddTask(trimmed, category);
    setInput('');
  };

  return (
    <section
      aria-label="Study Checklist"
      className={
        embedded
          ? 'flex flex-col gap-gutter-md'
          : 'lg:col-span-5 rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md'
      }
    >
      <header className="flex items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <div className="flex items-center gap-gutter-sm flex-wrap">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Today&apos;s Pages
            </h2>
            <span className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container font-display text-label-sm tabular-nums whitespace-nowrap">
              +{todayPoints} pts
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            {doneTasks.length} of {tasks.length} objectives complete
          </p>
        </div>

        <button
          type="button"
          onClick={onClearDone}
          disabled={doneTasks.length === 0}
          className="px-gutter-md py-gutter-xs rounded bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-high hover:text-light-on-surface disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change cursor-pointer shrink-0 whitespace-nowrap"
        >
          <span className="font-label text-label-md">Clear Done</span>
        </button>
      </header>

      {/* Daily 3:5 Professional / 2:5 Personal Ratio & Rewards */}
      <div className="rounded bg-light-surface-container border border-light-outline-variant p-gutter-sm flex flex-col gap-gutter-xs">
        <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
          <span className="font-label text-label-sm text-light-primary tabular-nums whitespace-nowrap">
            Pro 3:5 · {proDone}/3
          </span>
          <span className="font-label text-label-sm text-light-tertiary tabular-nums whitespace-nowrap">
            Personal 2:5 · {perDone}/2
          </span>
          <span
            className={`font-label text-label-sm tabular-nums whitespace-nowrap ${
              ratioMet ? 'text-light-tertiary font-bold' : 'text-light-on-surface-variant'
            }`}
          >
            {ratioMet ? '3:5 + 2:5 Bonus +25 pts!' : 'Bonus: +25 pts'}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1 h-2" aria-hidden="true">
          <div className="col-span-3 rounded-sm bg-light-surface-container-highest overflow-hidden">
            <div
              className="h-full bg-light-primary transition-[width] duration-150"
              style={{ width: `${proPct}%` }}
            />
          </div>
          <div className="col-span-2 rounded-sm bg-light-surface-container-highest overflow-hidden">
            <div
              className="h-full bg-light-tertiary transition-[width] duration-150"
              style={{ width: `${perPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Daily Word Puzzle Teaser Strip */}
      <button
        type="button"
        onClick={onOpenPuzzle}
        className={`w-full rounded border px-gutter-sm py-2 flex items-center justify-between gap-2 text-left transition-colors duration-state-change cursor-pointer ${
          puzzleUnlocksAvailable > 0
            ? 'bg-light-tertiary-container border-light-tertiary text-light-on-tertiary-container hover:opacity-90'
            : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-high'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Puzzle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="font-label text-label-sm truncate">
            Word Puzzle · {puzzleSolvedCount} / {puzzleTotalWords} solved
            {puzzleUnlocksAvailable > 0
              ? ` · ${puzzleUnlocksAvailable} unlocked!`
              : ''}
          </span>
        </div>
        <span className="inline-flex items-center gap-0.5 font-label text-label-sm shrink-0">
          {puzzleUnlocksAvailable > 0 ? 'Solve' : 'Open'}
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      </button>

      {/* Add Objective Input + Category Selector */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-xs">
        <div className="flex items-center gap-gutter-sm">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Add a study objective..."
            aria-label="Add a study objective"
            className="flex-1 min-w-0 rounded bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container hover:text-light-on-primary-container transition-colors duration-state-change cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="font-label text-label-lg">Add</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Task category">
          <button
            type="button"
            aria-pressed={category === 'professional'}
            onClick={() => setCategory('professional')}
            className={`px-gutter-sm py-1 rounded border font-label text-label-sm whitespace-nowrap transition-colors duration-state-change cursor-pointer ${
              category === 'professional'
                ? 'bg-light-secondary-container text-light-on-secondary-container border-light-primary'
                : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-high'
            }`}
          >
            Professional (+15 pts)
          </button>
          <button
            type="button"
            aria-pressed={category === 'personal'}
            onClick={() => setCategory('personal')}
            className={`px-gutter-sm py-1 rounded border font-label text-label-sm whitespace-nowrap transition-colors duration-state-change cursor-pointer ${
              category === 'personal'
                ? 'bg-light-tertiary-container text-light-on-tertiary-container border-light-tertiary'
                : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-high'
            }`}
          >
            Personal (+10 pts)
          </button>
        </div>
      </form>

      {/* Checklist Items */}
      {tasks.length === 0 ? (
        <div className="rounded border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg text-center">
          <p className="font-body text-body-md text-light-on-surface-variant">
            Your reading list is clear. Add an objective above to begin tracking your 3:5 / 2:5 ratio.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-gutter-xs">
          {tasks.map((task) => {
            const isPersonal = task.category === 'personal';
            return (
              <li
                key={task.id}
                className={`flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container border transition-colors duration-state-change ${
                  task.active ? 'border-light-primary' : 'border-light-outline-variant'
                }`}
              >
                <label className="inline-flex items-center gap-gutter-sm flex-1 cursor-pointer min-w-0">
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() => onToggleTask(task.id)}
                    className="h-4.5 w-4.5 rounded-sm border-light-outline bg-light-surface-container-lowest accent-light-primary cursor-pointer shrink-0"
                  />
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span
                      className={`font-body text-body-md break-words ${
                        task.done
                          ? 'text-light-on-surface-variant line-through'
                          : 'text-light-on-surface'
                      }`}
                    >
                      {task.text}
                    </span>
                    <div className="flex items-center gap-gutter-xs">
                      <span
                        className={`font-label text-label-sm px-1.5 py-0.5 rounded whitespace-nowrap ${
                          isPersonal
                            ? 'bg-light-tertiary-container text-light-on-tertiary-container'
                            : 'bg-light-secondary-container text-light-on-secondary-container'
                        }`}
                      >
                        {isPersonal ? 'Personal' : 'Pro'}
                      </span>
                      <span className="font-display text-label-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                        +{isPersonal ? '10' : '15'} pts
                      </span>
                    </div>
                  </div>
                </label>

                <div className="flex items-center gap-gutter-xs shrink-0">
                  <button
                    type="button"
                    onClick={() => onFocusTask(task.id)}
                    aria-label={`Focus on ${task.text}`}
                    title="Set as active objective"
                    className={`inline-flex items-center justify-center w-8 h-8 rounded transition-colors duration-state-change cursor-pointer ${
                      task.active
                        ? 'text-light-on-secondary-container bg-light-secondary-container'
                        : 'text-light-on-surface-variant hover:bg-light-surface-container-high'
                    }`}
                  >
                    <Crosshair className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveTask(task.id)}
                    aria-label={`Remove ${task.text}`}
                    title="Remove objective"
                    className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-on-surface transition-colors duration-state-change cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
