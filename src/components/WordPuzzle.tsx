import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Delete,
  Lightbulb,
  Lock,
  Plus,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ActiveView, DailyPuzzleState, PlacedWord } from '../types';
import { formatPuzzleCountdown, getPuzzleRemainingMs } from '../utils/wordPuzzle';

interface WordPuzzleProps {
  puzzle: DailyPuzzleState;
  todayTotalTasks: number;
  completedTodayCount: number;
  remainingUniqueWords: number;
  onSolveWord: (word: string) => void;
  onRevealHint: (cellKey: string) => void;
  onNavigate: (view: ActiveView) => void;
}

interface GridCell {
  row: number;
  col: number;
  letter: string;
  wordRefs: PlacedWord[];
}

const SOLVED_BG_CLASSES = [
  'bg-light-primary text-light-on-primary border-light-primary',
  'bg-light-secondary text-light-on-secondary border-light-secondary',
  'bg-light-tertiary text-light-on-tertiary border-light-tertiary',
] as const;

const SOLVED_HIGHLIGHT_CLASSES = [
  'ring-2 ring-light-primary ring-offset-1 ring-offset-light-surface-container-low',
  'ring-2 ring-light-secondary ring-offset-1 ring-offset-light-surface-container-low',
  'ring-2 ring-light-tertiary ring-offset-1 ring-offset-light-surface-container-low',
] as const;

const WHEEL_SIZE = 248;
const WHEEL_CENTER = WHEEL_SIZE / 2;

export function WordPuzzle({
  puzzle,
  todayTotalTasks,
  completedTodayCount,
  remainingUniqueWords,
  onSolveWord,
  onRevealHint,
  onNavigate,
}: WordPuzzleProps) {
  const [wheelLetters, setWheelLetters] = useState<string[]>(puzzle.baseLetters);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const [selectedClueWord, setSelectedClueWord] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'warn' | 'info';
    text: string;
  } | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    getPuzzleRemainingMs(puzzle)
  );

  useEffect(() => {
    setRemainingMs(getPuzzleRemainingMs(puzzle));
    const id = window.setInterval(() => {
      setRemainingMs(getPuzzleRemainingMs(puzzle));
    }, 30000);
    return () => window.clearInterval(id);
  }, [puzzle]);

  const wheelRef = useRef<HTMLDivElement | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const didDragRef = useRef(false);
  const suppressTapRef = useRef(false);
  const dragIndicesRef = useRef<number[]>([]);

  // Sync wheel letters when the daily puzzle pack changes
  useEffect(() => {
    setWheelLetters(puzzle.baseLetters);
    setSelectedIndices([]);
    dragIndicesRef.current = [];
    setSelectedClueWord(null);
  }, [puzzle.dateKey, puzzle.packId, puzzle.baseLetters]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const flashFeedback = useCallback((tone: 'success' | 'warn' | 'info', text: string) => {
    setFeedback({ tone, text });
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setFeedback(null), 2600);
  }, []);

  const solvedSet = useMemo(
    () => new Set(puzzle.solvedWords.map((w) => w.toUpperCase())),
    [puzzle.solvedWords]
  );

  const revealedSet = useMemo(
    () => new Set(puzzle.revealedCells),
    [puzzle.revealedCells]
  );

  const totalWords = puzzle.words.length;
  const solvedCount = puzzle.solvedWords.length;
  const unlocksAvailable = Math.max(0, completedTodayCount - solvedCount);
  const hintsAvailable = Math.max(0, completedTodayCount - puzzle.hintsUsed);
  const allSolved = totalWords > 0 && solvedCount >= totalWords;

  // Build cell map for the crossword grid
  const { cellMap, clueHighlightCells } = useMemo(() => {
    const map = new Map<string, GridCell>();
    const highlight = new Set<string>();

    for (const pw of puzzle.words) {
      for (let i = 0; i < pw.word.length; i++) {
        const r = pw.direction === 'across' ? pw.row : pw.row + i;
        const c = pw.direction === 'across' ? pw.col + i : pw.col;
        const k = `${r},${c}`;
        const existing = map.get(k);
        if (existing) {
          existing.wordRefs.push(pw);
        } else {
          map.set(k, { row: r, col: c, letter: pw.word[i], wordRefs: [pw] });
        }
        if (selectedClueWord === pw.word) {
          highlight.add(k);
        }
      }
    }
    return { cellMap: map, clueHighlightCells: highlight };
  }, [puzzle.words, selectedClueWord]);

  // Compute node positions on the circular wheel
  const wheelRadius = wheelLetters.length >= 8 ? 84 : wheelLetters.length >= 6 ? 80 : 76;
  const nodeSize = wheelLetters.length >= 8 ? 44 : 50;

  const letterPositions = useMemo(() => {
    const n = wheelLetters.length;
    return wheelLetters.map((letter, idx) => {
      const angle = (idx / Math.max(1, n)) * Math.PI * 2 - Math.PI / 2;
      return {
        idx,
        letter,
        x: WHEEL_CENTER + Math.cos(angle) * wheelRadius,
        y: WHEEL_CENTER + Math.sin(angle) * wheelRadius,
      };
    });
  }, [wheelLetters, wheelRadius]);

  const currentWord = useMemo(
    () => selectedIndices.map((i) => wheelLetters[i] ?? '').join(''),
    [selectedIndices, wheelLetters]
  );

  // Evaluate submitted word against today's puzzle
  const submitWord = useCallback(
    (candidate: string) => {
      const clean = candidate.toUpperCase().trim();
      if (!clean) return;

      if (clean.length < 3) {
        flashFeedback('warn', 'Connect at least 3 letters.');
        return;
      }

      const target = puzzle.words.find((w) => w.word === clean);
      if (!target) {
        flashFeedback('warn', `"${clean}" is not in today's grid.`);
        return;
      }

      if (solvedSet.has(clean)) {
        flashFeedback('info', `"${clean}" is already solved.`);
        return;
      }

      if (unlocksAvailable <= 0) {
        flashFeedback('warn', 'Complete another task in Reading Room to unlock this solve.');
        return;
      }

      onSolveWord(clean);
      setSelectedClueWord(null);
      flashFeedback('success', `Solved "${clean}"!`);
    },
    [puzzle.words, solvedSet, unlocksAvailable, onSolveWord, flashFeedback]
  );

  const handleShuffle = useCallback(() => {
    setWheelLetters((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
    setSelectedIndices([]);
    dragIndicesRef.current = [];
  }, []);

  const handleHint = useCallback(() => {
    if (allSolved) {
      flashFeedback('info', 'All words are already solved today.');
      return;
    }
    if (hintsAvailable <= 0) {
      flashFeedback('warn', 'Complete a task to earn a free letter hint.');
      return;
    }

    const candidates: string[] = [];
    for (const pw of puzzle.words) {
      if (solvedSet.has(pw.word)) continue;
      for (let i = 0; i < pw.word.length; i++) {
        const r = pw.direction === 'across' ? pw.row : pw.row + i;
        const c = pw.direction === 'across' ? pw.col + i : pw.col;
        const key = `${r},${c}`;
        if (!revealedSet.has(key)) {
          candidates.push(key);
        }
      }
    }

    if (candidates.length === 0) {
      flashFeedback('info', 'Every remaining letter is already revealed!');
      return;
    }

    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    onRevealHint(pick);
    flashFeedback('success', 'Revealed a letter in the grid.');
  }, [allSolved, hintsAvailable, puzzle.words, solvedSet, revealedSet, onRevealHint, flashFeedback]);

  // Helper to hit-test a pointer position against the letter nodes
  const getLocalWheelPoint = (clientX: number, clientY: number) => {
    const rect = wheelRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const scaleX = WHEEL_SIZE / rect.width;
    const scaleY = WHEEL_SIZE / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const findHitNodeIndex = (pt: { x: number; y: number }): number | null => {
    const hitRadius = nodeSize * 0.56;
    for (const pos of letterPositions) {
      const dx = pt.x - pos.x;
      const dy = pt.y - pos.y;
      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        return pos.idx;
      }
    }
    return null;
  };

  const handleWheelPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const pt = getLocalWheelPoint(e.clientX, e.clientY);
    if (!pt) return;
    const hit = findHitNodeIndex(pt);
    if (hit === null) return;

    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture failure in synthetic events
    }

    didDragRef.current = false;
    suppressTapRef.current = false;
    setIsDragging(true);
    setPointerPos(pt);

    setSelectedIndices((prev) => {
      // If user is starting a fresh gesture or dragging from a new letter, track drag list
      const next = prev.includes(hit) ? prev : [...prev, hit];
      dragIndicesRef.current = [hit];
      return next;
    });
  };

  const handleWheelPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const pt = getLocalWheelPoint(e.clientX, e.clientY);
    if (!pt) return;
    setPointerPos(pt);

    const hit = findHitNodeIndex(pt);
    if (hit === null) return;

    const current = dragIndicesRef.current;
    if (!didDragRef.current && current.length === 1 && current[0] !== hit) {
      didDragRef.current = true;
      const started = [current[0], hit];
      dragIndicesRef.current = started;
      setSelectedIndices(started);
      return;
    }

    if (didDragRef.current) {
      if (current.length >= 2 && current[current.length - 2] === hit) {
        // Backtracking smoothly removes the last letter
        const next = current.slice(0, -1);
        dragIndicesRef.current = next;
        setSelectedIndices(next);
        return;
      }
      if (!current.includes(hit)) {
        const next = [...current, hit];
        dragIndicesRef.current = next;
        setSelectedIndices(next);
      }
    }
  };

  const handleWheelPointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    setPointerPos(null);

    if (didDragRef.current && dragIndicesRef.current.length >= 2) {
      suppressTapRef.current = true;
      const built = dragIndicesRef.current.map((i) => wheelLetters[i] ?? '').join('');
      submitWord(built);
      setSelectedIndices([]);
    }
    dragIndicesRef.current = [];
    didDragRef.current = false;
  };

  const handleTapLetter = (idx: number) => {
    if (suppressTapRef.current) {
      suppressTapRef.current = false;
      return;
    }
    setSelectedIndices((prev) => {
      if (prev.includes(idx)) {
        return prev.filter((item) => item !== idx);
      }
      return [...prev, idx];
    });
  };

  // Dynamic responsive tile size calculation using clamp-like tailwind classes
  const cols = Math.max(1, puzzle.gridWidth);
  const cellSizeClass =
    cols >= 10
      ? 'w-7 h-7 sm:w-9 sm:h-9 text-xs sm:text-sm'
      : cols >= 8
        ? 'w-8 h-8 sm:w-10 sm:h-10 text-sm sm:text-base'
        : 'w-9 h-9 sm:w-11 sm:h-11 text-base sm:text-lg';

  const wordListOrdered = useMemo(() => {
    return [...puzzle.words].sort((a, b) => {
      if (a.direction !== b.direction) return a.direction === 'across' ? -1 : 1;
      return a.word.length - b.word.length;
    });
  }, [puzzle.words]);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header Intro Row */}
      <div className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <button
            type="button"
            onClick={() => onNavigate('timer')}
            className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface-variant hover:text-light-primary transition-colors w-fit cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Reading Room</span>
          </button>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-lg text-light-on-surface">
              Daily Word Puzzle
            </h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-display text-label-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
              Vanishes in {formatPuzzleCountdown(remainingMs)}
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-xl">
            One unique word per task (including incomplete tasks carried over). Complete a task in Today&apos;s Pages to unlock a word solve — puzzles reset every 24 hours.
          </p>
        </div>

        {/* Status Summary Counters */}
        <div className="flex flex-wrap items-center gap-gutter-xs">
          <div className="inline-flex flex-col px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Today&apos;s Tasks
            </span>
            <span className="font-display text-title-md text-light-on-surface tabular-nums">
              {todayTotalTasks}
            </span>
          </div>

          <div className="inline-flex flex-col px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Solved
            </span>
            <span className="font-display text-title-md text-light-primary tabular-nums">
              {solvedCount} / {totalWords}
            </span>
          </div>

          <div
            className={`inline-flex flex-col px-gutter-md py-gutter-xs rounded border ${
              unlocksAvailable > 0
                ? 'bg-light-tertiary-container border-light-tertiary text-light-on-tertiary-container'
                : 'bg-light-surface-container border-light-outline-variant text-light-on-surface-variant'
            }`}
          >
            <span className="font-label text-label-sm">Solves Unlocked</span>
            <span className="font-display text-title-md tabular-nums">
              {unlocksAvailable}
            </span>
          </div>
        </div>
      </div>

      {/* Main Puzzle Stage */}
      <section
        aria-label="Daily crossword puzzle stage"
        className="rounded-lg bg-light-surface-container-low border border-light-outline-variant overflow-hidden"
      >
        {/* Triadic Signature Ribbon */}
        <div className="grid grid-cols-3 h-1.5 w-full" aria-hidden="true">
          <div className="triadic-bar-1" />
          <div className="triadic-bar-2" />
          <div className="triadic-bar-3" />
        </div>

        {totalWords === 0 ? (
          <div className="p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-md">
            <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center">
              <Plus className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1 max-w-md">
              <h3 className="font-headline text-headline-md text-light-on-surface">
                Add tasks to generate today&apos;s puzzle
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Your crossword automatically builds one unique word for each objective in Today&apos;s Pages.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timer')}
              className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container hover:text-light-on-primary-container transition-colors cursor-pointer"
            >
              <span className="font-label text-label-lg">Open Today&apos;s Pages</span>
            </button>
          </div>
        ) : (
          <div className="chrono-stage-bg p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
            {/* Unlock Status Banner */}
            {allSolved ? (
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-secondary-container text-light-on-secondary-container border border-light-secondary">
                <div className="flex items-center gap-gutter-xs min-w-0">
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md">
                    Daily puzzle complete — come back tomorrow for fresh words or add another task to expand today&apos;s grid.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('timer')}
                  className="px-gutter-sm py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-high cursor-pointer whitespace-nowrap"
                >
                  Add Task
                </button>
              </div>
            ) : unlocksAvailable === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant">
                <div className="flex items-center gap-gutter-xs text-light-on-surface-variant min-w-0">
                  <Lock className="w-4 h-4 shrink-0 text-light-primary" aria-hidden="true" />
                  <span className="font-body text-body-md">
                    Complete a task in Today&apos;s Pages to unlock your next word solve.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('timer')}
                  className="px-gutter-sm py-1 rounded bg-light-primary text-light-on-primary hover:opacity-90 font-label text-label-sm cursor-pointer whitespace-nowrap"
                >
                  Go to Tasks
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-tertiary-container text-light-on-tertiary-container border border-light-tertiary">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md">
                  {unlocksAvailable} word {unlocksAvailable === 1 ? 'solve' : 'solves'} unlocked — connect letters below to reveal the next tile row!
                </span>
              </div>
            )}

            {/* Split Grid (Crossword left/top, Wheel right/bottom) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
              {/* Crossword Grid Card */}
              <div className="lg:col-span-7 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-3 sm:p-gutter-lg flex flex-col items-center justify-center min-h-[240px] sm:min-h-[300px] overflow-x-auto">
                <div
                  role="grid"
                  aria-label="Crossword letter grid"
                  className="grid gap-1 sm:gap-1.5 mx-auto"
                  style={{
                    gridTemplateColumns: `repeat(${puzzle.gridWidth}, minmax(0, auto))`,
                  }}
                >
                  {Array.from({ length: puzzle.gridHeight }).flatMap((_, r) =>
                    Array.from({ length: puzzle.gridWidth }).map((__, c) => {
                      const k = `${r},${c}`;
                      const cell = cellMap.get(k);
                      if (!cell) {
                        return (
                          <div
                            key={k}
                            aria-hidden="true"
                            className={`${cellSizeClass} pointer-events-none`}
                          />
                        );
                      }

                      const solvedRef = cell.wordRefs.find((pw) => solvedSet.has(pw.word));
                      const isSolved = Boolean(solvedRef);
                      const isRevealed = revealedSet.has(k);
                      const isHighlighted = clueHighlightCells.has(k);
                      const colorIdx = solvedRef ? solvedRef.colorIndex % 3 : 0;

                      let tileClasses =
                        'bg-light-surface-container border border-light-outline text-light-on-surface';
                      if (isSolved) {
                        tileClasses = `${SOLVED_BG_CLASSES[colorIdx]} border font-bold shadow-xs`;
                      } else if (isRevealed) {
                        tileClasses =
                          'bg-light-tertiary-container border border-light-tertiary text-light-on-tertiary-container font-bold';
                      }

                      if (isHighlighted && !isSolved) {
                        tileClasses += ' ring-2 ring-light-primary bg-light-secondary-container/60';
                      } else if (isHighlighted && isSolved) {
                        tileClasses += ` ${SOLVED_HIGHLIGHT_CLASSES[colorIdx]}`;
                      }

                      return (
                        <div
                          key={k}
                          role="gridcell"
                          aria-label={
                            isSolved
                              ? cell.letter
                              : isRevealed
                                ? `Hint: ${cell.letter}`
                                : 'Blank letter tile'
                          }
                          className={`${cellSizeClass} rounded-md flex items-center justify-center font-display select-none transition-colors duration-state-change ${tileClasses}`}
                        >
                          {isSolved || isRevealed ? cell.letter : ''}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Compact Word Clues Bar */}
                <div className="w-full pt-gutter-md mt-gutter-md border-t border-light-outline-variant flex flex-wrap items-center justify-center gap-1.5">
                  {wordListOrdered.map((pw) => {
                    const isSolved = solvedSet.has(pw.word);
                    const isSelected = selectedClueWord === pw.word;
                    return (
                      <button
                        key={`${pw.word}-${pw.direction}`}
                        type="button"
                        onClick={() =>
                          setSelectedClueWord((prev) => (prev === pw.word ? null : pw.word))
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-label text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
                          isSolved
                            ? `${SOLVED_BG_CLASSES[pw.colorIndex % 3]}`
                            : isSelected
                              ? 'bg-light-secondary-container text-light-on-secondary-container border-light-primary'
                              : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-high'
                        }`}
                      >
                        <span className="font-display tabular-nums">
                          {isSolved ? pw.word : `${pw.word.length} letters`}
                        </span>
                        <span className="opacity-80">
                          · {pw.direction === 'across' ? 'Across' : 'Down'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Letter Wheel & Controls Card */}
              <div className="lg:col-span-5 flex flex-col items-center gap-gutter-sm">
                {/* Floating Word Preview Pill */}
                <div className="min-h-10 flex items-center justify-center">
                  {currentWord ? (
                    <div
                      aria-live="polite"
                      className="px-gutter-md py-1.5 rounded-full bg-light-primary text-light-on-primary font-display text-title-md tracking-widest uppercase shadow-sm"
                    >
                      {currentWord}
                    </div>
                  ) : feedback ? (
                    <div
                      role="status"
                      className={`px-gutter-md py-1.5 rounded-full border font-label text-label-sm ${
                        feedback.tone === 'success'
                          ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary'
                          : feedback.tone === 'warn'
                            ? 'bg-light-tertiary-container text-light-on-tertiary-container border-light-tertiary'
                            : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant'
                      }`}
                    >
                      {feedback.text}
                    </div>
                  ) : (
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Drag or tap letters to spell a word
                    </span>
                  )}
                </div>

                {/* Circular Letter Wheel + Side Hint Action */}
                <div className="relative flex items-center justify-center gap-3">
                  <div
                    ref={wheelRef}
                    onPointerDown={handleWheelPointerDown}
                    onPointerMove={handleWheelPointerMove}
                    onPointerUp={handleWheelPointerUp}
                    onPointerCancel={handleWheelPointerUp}
                    className="relative w-[248px] h-[248px] rounded-full bg-light-surface-container-lowest border-2 border-light-outline-variant shadow-md select-none touch-none"
                    aria-label="Draggable letter wheel"
                  >
                    {/* Live SVG Connecting Path */}
                    <svg
                      viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
                      className="absolute inset-0 w-full h-full pointer-events-none"
                      aria-hidden="true"
                    >
                      {selectedIndices.length > 0 && (
                        <polyline
                          fill="none"
                          stroke="#A800AB"
                          strokeWidth="8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity="0.72"
                          points={[
                            ...selectedIndices.map((idx) => {
                              const pos = letterPositions[idx];
                              return pos ? `${pos.x},${pos.y}` : '';
                            }),
                            ...(isDragging && pointerPos
                              ? [`${pointerPos.x},${pointerPos.y}`]
                              : []),
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        />
                      )}
                    </svg>

                    {/* Center Shuffle Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleShuffle();
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                      aria-label="Shuffle wheel letters"
                      title="Shuffle letters"
                      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-primary transition-colors cursor-pointer"
                    >
                      <Shuffle className="w-5 h-5" aria-hidden="true" />
                    </button>

                    {/* Letter Nodes */}
                    {letterPositions.map((pos) => {
                      const isSelected = selectedIndices.includes(pos.idx);
                      return (
                        <button
                          key={`${pos.idx}-${pos.letter}`}
                          type="button"
                          onClick={() => handleTapLetter(pos.idx)}
                          aria-pressed={isSelected}
                          aria-label={`Letter ${pos.letter}`}
                          style={{
                            width: `${nodeSize}px`,
                            height: `${nodeSize}px`,
                            left: `${pos.x - nodeSize / 2}px`,
                            top: `${pos.y - nodeSize / 2}px`,
                          }}
                          className={`absolute rounded-full flex items-center justify-center font-display text-xl font-bold select-none transition-colors duration-100 cursor-pointer ${
                            isSelected
                              ? 'bg-light-tertiary text-light-on-tertiary shadow-md scale-105'
                              : 'bg-light-surface-container text-light-on-surface hover:bg-light-secondary-container hover:text-light-on-secondary-container'
                          }`}
                        >
                          {pos.letter}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Accessible Action Row (Clear / Check / Hint) */}
                <div className="flex flex-wrap items-center justify-center gap-gutter-xs pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedIndices([])}
                    disabled={selectedIndices.length === 0}
                    className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-on-surface disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer min-h-[40px]"
                  >
                    <Delete className="w-4 h-4" aria-hidden="true" />
                    <span className="font-label text-label-md">Clear</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (currentWord.length >= 2) {
                        submitWord(currentWord);
                        setSelectedIndices([]);
                      }
                    }}
                    disabled={currentWord.length < 3}
                    className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container hover:text-light-on-primary-container disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer min-h-[40px]"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span className="font-label text-label-md">Check</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleHint}
                    className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-2 rounded bg-light-tertiary-container border border-light-tertiary text-light-on-tertiary-container hover:opacity-90 transition-opacity cursor-pointer min-h-[40px]"
                  >
                    <Lightbulb className="w-4 h-4" aria-hidden="true" />
                    <span className="font-label text-label-md tabular-nums">
                      Hint ({hintsAvailable})
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Non-Repeating Guarantee Footer Strip */}
      <footer className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant">
        <span className="font-body text-label-sm">
          Active for 24 hours (<strong className="text-light-on-surface font-display">{puzzle.dateKey}</strong>). Unfinished puzzles vanish automatically after 24 hours, and assigned words never repeat.
        </span>
        <span className="font-display text-label-sm text-light-primary tabular-nums whitespace-nowrap">
          {remainingUniqueWords} unique words remaining
        </span>
      </footer>
    </div>
  );
}
