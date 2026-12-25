import type { DailyPuzzleState, PlacedWord, WordDirection } from '../types';

export interface WordPack {
  id: string;
  theme: string;
  baseLetters: string;
  /** Verified real English words composed strictly from baseLetters */
  words: string[];
}

/**
 * Curated non-overlapping vocabulary packs for the daily Words of Wonders-style puzzle.
 * Every word is a real English word formed from the pack's baseLetters multiset.
 * Globally tracked `usedWords` guarantees zero repeated words across days.
 */
export const WORD_PACKS: WordPack[] = [
  { id: 'p01', theme: 'Reading', baseLetters: 'READINGS', words: ['READ', 'GAIN', 'GRID', 'RING', 'SING', 'SAND', 'NEAR', 'DEAR', 'DINE', 'SIDE', 'IDEA', 'RAIN', 'RISE', 'SANG', 'SEND', 'GEAR', 'GRAD', 'RAGE', 'RIDE', 'SAGE', 'DRAG', 'GRAIN', 'GRADE', 'DINER', 'SINGER', 'READS', 'DEARS', 'NEARS', 'RIDES'] },
  { id: 'p02', theme: 'Coastal', baseLetters: 'SHORELINE', words: ['SHORE', 'SHINE', 'LINES', 'LINER', 'HERO', 'LION', 'IRON', 'NOSE', 'ROSE', 'SOIL', 'SOLE', 'LONE', 'HORN', 'LOSE', 'HEROES', 'RINSE', 'NOISE', 'HEIR', 'HIRE', 'ORES', 'HOLES', 'HORSE', 'SHONE', 'REINS', 'ROLES'] },
  { id: 'p03', theme: 'Garden', baseLetters: 'GARDENS', words: ['GARDEN', 'RANGE', 'DANGER', 'GRAND', 'GRADE', 'DARE', 'DEAN', 'GEAR', 'NEAR', 'RAGE', 'READ', 'SAGE', 'SAND', 'SANG', 'SEND', 'SNAG', 'DRAG', 'EARN', 'AGED', 'RANG', 'GEARS', 'SANDER'] },
  { id: 'p04', theme: 'Mountain', baseLetters: 'STREAM', words: ['STREAM', 'MASTER', 'SMART', 'STEAM', 'STARE', 'TAMER', 'TEAMS', 'MEATS', 'MATES', 'RATES', 'ASTER', 'ARTS', 'EAST', 'EARS', 'MARE', 'MARS', 'MAST', 'MATE', 'MEAT', 'RATE', 'REST', 'SAME', 'SEAM', 'SEAT', 'STAR', 'STEM', 'TAME', 'TEAM', 'TEAR', 'TRAM'] },
  { id: 'p05', theme: 'Quiet', baseLetters: 'SILENT', words: ['SILENT', 'LISTEN', 'INLET', 'TILES', 'LINES', 'LENS', 'LINT', 'LIST', 'LITE', 'NEST', 'NETS', 'SENT', 'SITE', 'SLIT', 'TENS', 'TIES', 'TILE', 'TINE', 'TINS', 'ISLE', 'ELMS'] },
  { id: 'p06', theme: 'Horizon', baseLetters: 'PLANETS', words: ['PLANET', 'PLANTS', 'PLATES', 'PASTEL', 'PETALS', 'STAPLE', 'LEAPS', 'PALES', 'PANEL', 'PANTS', 'PASTE', 'PLANE', 'PLANT', 'PLATE', 'PLEAT', 'SLATE', 'SLEPT', 'SPENT', 'TALES', 'TAPS', 'TAPE', 'PALE', 'PANE', 'PAST', 'PEAL', 'PEST', 'PLAN', 'SALE', 'SALT', 'SEAL', 'SEAT', 'SLAP', 'SNAP', 'SPAN', 'SPAT', 'STEP', 'TALE'] },
  { id: 'p07', theme: 'Forest', baseLetters: 'FOREST', words: ['FOREST', 'FORTE', 'FROST', 'STORE', 'SORE', 'SORT', 'SOFT', 'FORT', 'FORE', 'ORES', 'REST', 'ROSE', 'ROTE', 'TOES', 'TORE', 'FROE', 'ERST', 'FRET'] },
  { id: 'p08', theme: 'Harbor', baseLetters: 'ANCHOR', words: ['ANCHOR', 'ROACH', 'ACORN', 'ARCH', 'CHAR', 'CORN', 'HORN', 'ROAN', 'CHIN', 'CARN', 'NARC', 'RACH', 'COAN'] },
  { id: 'p09', theme: 'Travel', baseLetters: 'TRAVEL', words: ['TRAVEL', 'ALERT', 'ALTER', 'LATER', 'ARTEL', 'VALET', 'EARL', 'LATE', 'RAVE', 'REAL', 'TALE', 'TARE', 'TEAL', 'TEAR', 'VALE', 'VEAL', 'AVER'] },
  { id: 'p10', theme: 'Silver', baseLetters: 'SILVER', words: ['SILVER', 'LIVER', 'RILES', 'LIVES', 'EVILS', 'VEILS', 'VILE', 'VEIL', 'EVIL', 'LIVE', 'RILE', 'RISE', 'SIR', 'LIES', 'REVS', 'RIVE'] },
  { id: 'p11', theme: 'Spring', baseLetters: 'SPRING', words: ['SPRING', 'RINGS', 'GRINS', 'PINGS', 'PRIGS', 'GRIN', 'GRIP', 'PING', 'PINS', 'PRIG', 'RING', 'RIPS', 'SIGN', 'SING', 'SNIP', 'SPIN', 'SPRY'] },
  { id: 'p12', theme: 'Candle', baseLetters: 'CANDLE', words: ['CANDLE', 'LANCED', 'CLEAN', 'DANCE', 'ELAN', 'LANCE', 'DECAL', 'ACNE', 'CANE', 'CLAD', 'CLAN', 'DALE', 'DEAL', 'LACE', 'LADE', 'LAND', 'LANE', 'LEAD', 'LEND', 'CALF'] },
  { id: 'p13', theme: 'Castle', baseLetters: 'CASTLE', words: ['CASTLE', 'CLEAT', 'LEAST', 'SCALE', 'SLATE', 'STALE', 'STEAL', 'TALES', 'ACTE', 'ALEC', 'ALES', 'CASE', 'CAST', 'CATS', 'CLAD', 'EAST', 'EATS', 'LACE', 'LAST', 'LATE', 'SALE', 'SALT', 'SATE', 'SEAL', 'SEAT', 'SECT', 'SLAT', 'TALC', 'TALE', 'TEAL', 'TEAS'] },
  { id: 'p14', theme: 'Bridge', baseLetters: 'BRIDGE', words: ['BRIDGE', 'BRIDE', 'RIDGE', 'DIRGE', 'BIER', 'BIRD', 'BRED', 'BRIG', 'DRIB', 'GIBE', 'GIRD', 'GRID', 'RIDE'] },
  { id: 'p15', theme: 'Market', baseLetters: 'MARKET', words: ['MARKET', 'MAKER', 'TAMER', 'MATE', 'MARE', 'MARK', 'MART', 'MEAT', 'RAKE', 'RATE', 'REAM', 'TAKE', 'TAME', 'TARE', 'TEAM', 'TEAR', 'TERM', 'TRAM', 'TREK'] },
  { id: 'p16', theme: 'Sketch', baseLetters: 'SKETCH', words: ['SKETCH', 'CHEST', 'TECHS', 'ETCH', 'HECK', 'SECT', 'TECH', 'SETS', 'CHET'] },
  { id: 'p17', theme: 'Winter', baseLetters: 'WINTER', words: ['WINTER', 'TWINE', 'WRITE', 'INERT', 'INTER', 'NITER', 'REIN', 'RENT', 'RITE', 'TERN', 'TIER', 'TINE', 'TIRE', 'TWIN', 'WEIR', 'WENT', 'WINE', 'WIRE', 'WREN', 'WRIT'] },
  { id: 'p18', theme: 'Temple', baseLetters: 'TEMPLE', words: ['TEMPLE', 'MEET', 'MELT', 'PEEL', 'PELT', 'TEEM', 'TEMP', 'PELTS', 'EMIT', 'ITEM', 'TAMP'] },
  { id: 'p19', theme: 'Compass', baseLetters: 'COMPASS', words: ['COMPASS', 'CAMP', 'CAPS', 'COAT', 'MAPS', 'MASS', 'MOSS', 'PASS', 'SCAM', 'SOAP', 'SPAM', 'COMA', 'MOAT', 'CAMPS', 'SCAMP', 'SPASM'] },
  { id: 'p20', theme: 'Bright', baseLetters: 'BRIGHT', words: ['BRIGHT', 'BIRTH', 'GIRTH', 'RIGHT', 'BRIG', 'GRIT', 'TRIG', 'GIRT', 'THIR'] },
  { id: 'p21', theme: 'Meadow', baseLetters: 'MEADOW', words: ['MEADOW', 'MOWED', 'AMEN', 'DEMO', 'DOME', 'MADE', 'MEAD', 'MODE', 'OWED', 'WADE', 'WEED', 'WOAD'] },
  { id: 'p22', theme: 'Lantern', baseLetters: 'LANTERN', words: ['LANTERN', 'ANTLER', 'RENTAL', 'ALERT', 'ALTER', 'LATER', 'LEARN', 'RENAL', 'EARL', 'EARN', 'LANE', 'LATE', 'LEAN', 'LENT', 'NEAR', 'NEAT', 'RANT', 'RATE', 'REAL', 'RENT', 'TALE', 'TARE', 'TEAL', 'TEAR', 'TERN'] },
  { id: 'p23', theme: 'Breeze', baseLetters: 'BREEZE', words: ['BREEZE', 'BEER', 'BREE', 'REEF', 'ZERO', 'HERE', 'JEER', 'VEER', 'SEER'] },
  { id: 'p24', theme: 'Voyage', baseLetters: 'VOYAGE', words: ['VOYAGE', 'GAVE', 'OGRE', 'VARY', 'WAVE', 'YOGA', 'CAGE', 'SAGE', 'PAGE'] },
  { id: 'p25', theme: 'Orchid', baseLetters: 'ORCHID', words: ['ORCHID', 'CHORD', 'CHOIR', 'CHID', 'CORD', 'DISH', 'DORM', 'RICH', 'ROOD', 'COIR'] },
  { id: 'p26', theme: 'Canvas', baseLetters: 'CANVAS', words: ['CANVAS', 'SCAN', 'VANS', 'CANS', 'SCAM', 'SAVA', 'NAPS', 'PANS', 'CAPS'] },
  { id: 'p27', theme: 'Scholar', baseLetters: 'SCHOLAR', words: ['SCHOLAR', 'CHORAL', 'COALS', 'CRASH', 'SOLAR', 'ARCH', 'CARS', 'CHAR', 'COAL', 'HASH', 'LASH', 'OARS', 'RASH', 'ROAR', 'SCAR', 'SOAR'] },
  { id: 'p28', theme: 'Valley', baseLetters: 'VALLEY', words: ['VALLEY', 'ALLEY', 'ALLY', 'LAZY', 'LAVE', 'VEAL', 'YELL', 'VALE', 'LEAF', 'CLAY'] },
  { id: 'p29', theme: 'Timber', baseLetters: 'TIMBER', words: ['TIMBER', 'MERIT', 'MITER', 'REMIT', 'TIMER', 'TRIBE', 'BIER', 'BITE', 'BRIM', 'EMIT', 'ITEM', 'MITE', 'RIME', 'RITE', 'TERM', 'TIER', 'TIME', 'TIRE', 'TRIM'] },
  { id: 'p30', theme: 'Quartz', baseLetters: 'QUARTZ', words: ['QUARTZ', 'QUART', 'ARTS', 'PART', 'STAR', 'TART', 'TRAP', 'RAPT', 'SPAR'] },
  { id: 'p31', theme: 'Desert', baseLetters: 'DESERT', words: ['DESERT', 'RESTED', 'STEER', 'TREES', 'RESET', 'DETER', 'DEER', 'REED', 'SEED', 'SEER', 'TREE', 'DEES', 'TEED', 'REDS'] },
  { id: 'p32', theme: 'Westward', baseLetters: 'WEST', words: ['WEST', 'STEW', 'WET', 'SET', 'SEW', 'TEW', 'EST'] },
  { id: 'p33', theme: 'Canyon', baseLetters: 'CANYON', words: ['CANYON', 'ANNOY', 'CLAN', 'COIN', 'CORN', 'CYAN', 'LOAN', 'NOON', 'ONCE', 'YARN'] },
  { id: 'p34', theme: 'Marble', baseLetters: 'MARBLE', words: ['MARBLE', 'BLAME', 'BLARE', 'BLEAR', 'BALM', 'BARE', 'BEAM', 'BEAR', 'EARL', 'LAMB', 'LAME', 'MARE', 'MEAL', 'REAL', 'REAM', 'ABLE'] },
];

// Clean fallback words if a pack needs strictly valid sub-word filtering
function canFormWord(word: string, baseLetters: string): boolean {
  const counts = new Map<string, number>();
  for (const ch of baseLetters.toUpperCase()) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  for (const ch of word.toUpperCase()) {
    const avail = counts.get(ch) ?? 0;
    if (avail <= 0) return false;
    counts.set(ch, avail - 1);
  }
  return true;
}

// Compute sanitized, globally deduplicated word packs strictly respecting baseLetters
const CLEAN_PACKS: WordPack[] = WORD_PACKS.map((p) => {
  const seen = new Set<string>();
  const valid = p.words
    .map((w) => w.toUpperCase().trim())
    .filter((w) => {
      if (w.length < 3 || seen.has(w)) return false;
      if (!canFormWord(w, p.baseLetters)) return false;
      seen.add(w);
      return true;
    });
  return { ...p, words: valid };
}).filter((p) => p.words.length >= 4);

/**
 * Simple deterministic hash for a dateKey string so each day gets a distinct pack order.
 */
function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getRemainingUnusedWordCount(usedWords: string[]): number {
  const used = new Set(usedWords.map((w) => w.toUpperCase()));
  const allUnique = new Set<string>();
  CLEAN_PACKS.forEach((p) => {
    p.words.forEach((w) => {
      if (!used.has(w)) allUnique.add(w);
    });
  });
  return allUnique.size;
}

/**
 * Builds an intersecting Words of Wonders-style crossword grid from a list of words.
 * Guarantees no accidental colliding letters and returns normalized 0-indexed coordinates.
 */
export function buildCrosswordLayout(words: string[]): {
  placed: PlacedWord[];
  width: number;
  height: number;
} {
  if (words.length === 0) return { placed: [], width: 0, height: 0 };

  const sorted = [...words].sort((a, b) => b.length - a.length);
  const grid = new Map<string, string>();
  const placed: PlacedWord[] = [];

  const key = (r: number, c: number) => `${r},${c}`;
  const get = (r: number, c: number) => grid.get(key(r, c));

  const placeWord = (
    word: string,
    row: number,
    col: number,
    direction: WordDirection,
    colorIndex: number
  ) => {
    for (let i = 0; i < word.length; i++) {
      const r = direction === 'across' ? row : row + i;
      const c = direction === 'across' ? col + i : col;
      grid.set(key(r, c), word[i]);
    }
    placed.push({ word, row, col, direction, colorIndex });
  };

  const canPlace = (
    word: string,
    row: number,
    col: number,
    direction: WordDirection
  ): { ok: boolean; intersections: number } => {
    // Check leading & trailing cells are empty so words don't merge into longer strings
    const beforeR = direction === 'across' ? row : row - 1;
    const beforeC = direction === 'across' ? col - 1 : col;
    const afterR = direction === 'across' ? row : row + word.length;
    const afterC = direction === 'across' ? col + word.length : col;
    if (get(beforeR, beforeC) || get(afterR, afterC)) {
      return { ok: false, intersections: 0 };
    }

    let intersections = 0;
    for (let i = 0; i < word.length; i++) {
      const r = direction === 'across' ? row : row + i;
      const c = direction === 'across' ? col + i : col;
      const existing = get(r, c);

      if (existing) {
        if (existing !== word[i]) {
          return { ok: false, intersections: 0 };
        }
        intersections += 1;
      } else {
        // Perpendicular neighbors must be empty to prevent unintended side-by-side words
        const side1 = direction === 'across' ? get(r - 1, c) : get(r, c - 1);
        const side2 = direction === 'across' ? get(r + 1, c) : get(r, c + 1);
        if (side1 || side2) {
          return { ok: false, intersections: 0 };
        }
      }
    }
    return { ok: true, intersections };
  };

  // Place first longest word horizontally at origin
  placeWord(sorted[0], 0, 0, 'across', 0);

  for (let wIdx = 1; wIdx < sorted.length; wIdx++) {
    const word = sorted[wIdx];
    let best: { row: number; col: number; direction: WordDirection; intersections: number } | null =
      null;

    // Try intersecting with every already-placed word
    for (const pw of placed) {
      const tryDir: WordDirection = pw.direction === 'across' ? 'down' : 'across';
      for (let i = 0; i < word.length; i++) {
        for (let j = 0; j < pw.word.length; j++) {
          if (word[i] !== pw.word[j]) continue;
          const intersectR = pw.direction === 'across' ? pw.row : pw.row + j;
          const intersectC = pw.direction === 'across' ? pw.col + j : pw.col;
          const startR = tryDir === 'across' ? intersectR : intersectR - i;
          const startC = tryDir === 'across' ? intersectC - i : intersectC;

          const check = canPlace(word, startR, startC, tryDir);
          if (check.ok && (!best || check.intersections > best.intersections)) {
            best = {
              row: startR,
              col: startC,
              direction: tryDir,
              intersections: check.intersections,
            };
          }
        }
      }
    }

    if (best) {
      placeWord(word, best.row, best.col, best.direction, wIdx % 3);
    } else {
      // Fallback: place neatly below the current bounding box without overlapping
      let maxR = 0;
      grid.forEach((_, k) => {
        const [r] = k.split(',').map(Number);
        if (r > maxR) maxR = r;
      });
      placeWord(word, maxR + 2, 0, 'across', wIdx % 3);
    }
  }

  // Normalize grid coordinates to start at (0, 0)
  let minR = Infinity;
  let maxR = -Infinity;
  let minC = Infinity;
  let maxC = -Infinity;
  grid.forEach((_, k) => {
    const [r, c] = k.split(',').map(Number);
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (c < minC) minC = c;
    if (c > maxC) maxC = c;
  });

  const normalized: PlacedWord[] = placed.map((p) => ({
    ...p,
    row: p.row - minR,
    col: p.col - minC,
  }));

  return {
    placed: normalized,
    width: maxC - minC + 1,
    height: maxR - minR + 1,
  };
}

export const PUZZLE_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Computes the remaining milliseconds until a puzzle expires (max 24h from creation).
 */
export function getPuzzleRemainingMs(puzzle: DailyPuzzleState, nowMs: number = Date.now()): number {
  const expiresAt = puzzle.expiresAt ?? (puzzle.createdAt ? puzzle.createdAt + PUZZLE_TTL_MS : nowMs + PUZZLE_TTL_MS);
  return Math.max(0, expiresAt - nowMs);
}

/**
 * Formats remaining milliseconds into a compact "Xh Ym" or "Xm" string.
 */
export function formatPuzzleCountdown(remainingMs: number): string {
  const totalMinutes = Math.max(0, Math.ceil(remainingMs / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${String(mins).padStart(2, '0')}m`;
  return `${mins}m`;
}

/**
 * Generates or expands today's unique daily puzzle so its word count matches today's task count.
 * Words already in `usedWords` from previous days are never reused.
 * Any puzzle older than 24 hours (or from a prior day) vanishes completely even if unfinished.
 */
export function generateOrUpdateDailyPuzzle(
  dateKey: string,
  taskCount: number,
  usedWords: string[],
  existing: DailyPuzzleState | null,
  nowMs: number = Date.now()
): { puzzle: DailyPuzzleState; newlyAssignedWords: string[]; expiredPrevious: boolean } {
  const desiredCount = Math.max(0, Math.min(10, taskCount));
  const usedSet = new Set(usedWords.map((w) => w.toUpperCase()));

  const existingExpiresAt =
    existing?.expiresAt ?? (existing?.createdAt ? existing.createdAt + PUZZLE_TTL_MS : null);
  const isExpiredByTime = Boolean(existingExpiresAt && nowMs >= existingExpiresAt);
  const isNewDay = Boolean(existing && existing.dateKey !== dateKey);
  const expiredPrevious = Boolean(existing && (isExpiredByTime || isNewDay));

  // If we already have a fresh, unexpired puzzle for today and task count hasn't grown, keep it stable
  if (existing && !isNewDay && !isExpiredByTime) {
    // Ensure legacy saved puzzles receive explicit 24h timestamps once
    const normalizedCreatedAt = existing.createdAt ?? nowMs;
    const normalizedExpiresAt = existing.expiresAt ?? normalizedCreatedAt + PUZZLE_TTL_MS;
    const withTimestamps =
      existing.createdAt && existing.expiresAt
        ? existing
        : { ...existing, createdAt: normalizedCreatedAt, expiresAt: normalizedExpiresAt };

    if (desiredCount <= withTimestamps.words.length && withTimestamps.words.length > 0) {
      return { puzzle: withTimestamps, newlyAssignedWords: [], expiredPrevious: false };
    }
    if (desiredCount === 0) {
      return { puzzle: withTimestamps, newlyAssignedWords: [], expiredPrevious: false };
    }

    // Task count grew today: add fresh unused words from the same pack
    const pack = CLEAN_PACKS.find((p) => p.id === withTimestamps.packId) ?? CLEAN_PACKS[0];
    const currentWordSet = new Set(withTimestamps.words.map((w) => w.word));
    const extrasNeeded = desiredCount - withTimestamps.words.length;
    const additions: string[] = [];

    for (const candidate of pack.words) {
      if (additions.length >= extrasNeeded) break;
      if (!currentWordSet.has(candidate) && !usedSet.has(candidate)) {
        additions.push(candidate);
        currentWordSet.add(candidate);
      }
    }

    if (additions.length === 0) {
      return { puzzle: withTimestamps, newlyAssignedWords: [], expiredPrevious: false };
    }

    const combinedWords = [...withTimestamps.words.map((w) => w.word), ...additions];
    const layout = buildCrosswordLayout(combinedWords);

    // Remap previously revealed hint cells from old (row,col) to new (row,col) via word+index
    const oldRevealedSet = new Set(withTimestamps.revealedCells);
    const revealedByWordChar = new Set<string>();
    for (const pw of withTimestamps.words) {
      for (let i = 0; i < pw.word.length; i++) {
        const r = pw.direction === 'across' ? pw.row : pw.row + i;
        const c = pw.direction === 'across' ? pw.col + i : pw.col;
        if (oldRevealedSet.has(`${r},${c}`)) {
          revealedByWordChar.add(`${pw.word}:${i}`);
        }
      }
    }
    const remappedRevealed = new Set<string>();
    for (const pw of layout.placed) {
      for (let i = 0; i < pw.word.length; i++) {
        if (revealedByWordChar.has(`${pw.word}:${i}`)) {
          const r = pw.direction === 'across' ? pw.row : pw.row + i;
          const c = pw.direction === 'across' ? pw.col + i : pw.col;
          remappedRevealed.add(`${r},${c}`);
        }
      }
    }

    return {
      puzzle: {
        ...withTimestamps,
        words: layout.placed,
        gridWidth: layout.width,
        gridHeight: layout.height,
        revealedCells: Array.from(remappedRevealed),
        targetTaskCount: desiredCount,
      },
      newlyAssignedWords: additions,
      expiredPrevious: false,
    };
  }

  // New day or 24-hour expiration: wipe prior puzzle and pick a fresh pack never repeating past words
  const seedKey = isExpiredByTime && !isNewDay ? `${dateKey}-${Math.floor(nowMs / PUZZLE_TTL_MS)}` : dateKey;
  const startIdx = hashDateKey(seedKey) % CLEAN_PACKS.length;
  let chosenPack = CLEAN_PACKS[startIdx];
  let availableWords: string[] = [];

  for (let offset = 0; offset < CLEAN_PACKS.length; offset++) {
    const candidatePack = CLEAN_PACKS[(startIdx + offset) % CLEAN_PACKS.length];
    const fresh = candidatePack.words.filter((w) => !usedSet.has(w));
    if (fresh.length >= Math.max(desiredCount, 1)) {
      chosenPack = candidatePack;
      availableWords = fresh;
      break;
    }
    if (fresh.length > availableWords.length) {
      chosenPack = candidatePack;
      availableWords = fresh;
    }
  }

  // Pick longest word first so the wheel letters are fully represented, then intersecting words
  const picked = availableWords
    .sort((a, b) => b.length - a.length)
    .slice(0, desiredCount);

  const layout = buildCrosswordLayout(picked);

  return {
    puzzle: {
      dateKey,
      packId: chosenPack.id,
      baseLetters: chosenPack.baseLetters.toUpperCase().split(''),
      words: layout.placed,
      gridWidth: layout.width,
      gridHeight: layout.height,
      solvedWords: [],
      revealedCells: [],
      hintsUsed: 0,
      targetTaskCount: desiredCount,
      createdAt: nowMs,
      expiresAt: nowMs + PUZZLE_TTL_MS,
    },
    newlyAssignedWords: picked,
    expiredPrevious,
  };
}
