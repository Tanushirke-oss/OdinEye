import type {
  AudioState,
  FocusSessionRecord,
  SoundChannel,
  StudyTask,
  TaskHistoryMap,
  TimerMode,
  TimerModeConfig,
  TimerState,
} from '../types';

export const TIMER_MODES: Record<TimerMode, TimerModeConfig> = {
  focus: { label: 'Focus Block', shortLabel: 'FOCUS', minutes: 50 },
  short: { label: 'Short Break', shortLabel: 'SHORT BREAK', minutes: 10 },
  long: { label: 'Long Break', shortLabel: 'LONG BREAK', minutes: 20 },
};

export const DURATION_PRESETS = [25, 50, 90] as const;

export const STORAGE_KEYS = {
  timer: 'odineye_timer_v2',
  miniSize: 'odineye_mini_size_v2',
  tasks: 'odineye_tasks_v2',
  lastDate: 'odineye_last_date_v2',
  taskHistory: 'odineye_task_history_v2',
  sessions: 'odineye_sessions_v2',
  audio: 'odineye_audio_v2',
  streakOffset: 'odineye_streak_offset_v2',
  puzzleState: 'odineye_puzzle_state_v2',
  usedWords: 'odineye_used_words_v2',
} as const;

const LEGACY_KEYS = [
  'reading_room_timer',
  'reading_room_mini_size',
  'reading_room_tasks',
  'reading_room_last_date',
  'reading_room_task_history',
  'reading_room_sessions',
  'reading_room_audio_v2',
  'reading_room_streak_offset',
  'reading_room_puzzle_state',
  'reading_room_used_words',
] as const;

export function purgeLegacyStorage(): void {
  try {
    for (const key of LEGACY_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Curated real ambient field recordings hosted on Google's Sound Library CDN
 * (verified HTTP 200, Access-Control-Allow-Origin: *, byte-range streaming).
 */
export const DEFAULT_CHANNELS: SoundChannel[] = [
  {
    id: 'rain',
    name: 'Steady Rain',
    desc: 'Real rainfall on a quiet rooftop',
    url: 'https://actions.google.com/sounds/v1/weather/rain_on_rooftop.ogg',
    enabled: true,
    volume: 55,
  },
  {
    id: 'library',
    name: 'Library & Study Café',
    desc: 'Warm ambient room hush & murmur',
    url: 'https://actions.google.com/sounds/v1/ambiences/coffee_shop.ogg',
    enabled: true,
    volume: 45,
  },
  {
    id: 'thunder',
    name: 'Distant Thunder',
    desc: 'Gentle rolling thunder in the clouds',
    url: 'https://actions.google.com/sounds/v1/weather/distant_thunder.ogg',
    enabled: false,
    volume: 35,
  },
  {
    id: 'fireplace',
    name: 'Fireplace Crackling',
    desc: 'Real burning hearth & ember pops',
    url: 'https://actions.google.com/sounds/v1/ambiences/fire.ogg',
    enabled: false,
    volume: 45,
  },
  {
    id: 'waves',
    name: 'Ocean Waves',
    desc: 'Steady surf rolling on rocky shore',
    url: 'https://actions.google.com/sounds/v1/water/waves_crashing_on_rock_beach.ogg',
    enabled: false,
    volume: 40,
  },
  {
    id: 'stream',
    name: 'Forest Stream',
    desc: 'Natural woodland brook flowing gently',
    url: 'https://actions.google.com/sounds/v1/water/small_stream_flowing.ogg',
    enabled: false,
    volume: 45,
  },
];

export function loadState<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveState<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDateKeyOffset(daysAgo: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - daysAgo);
  return getLocalDateKey(dt);
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatShortDate(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3) return dateKey;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function getInitialTimerState(): TimerState {
  const saved = loadState<TimerState>(STORAGE_KEYS.timer, {
    mode: 'focus',
    totalSeconds: 50 * 60,
    remainingSeconds: 50 * 60,
    running: false,
    endTime: null,
  });

  if (saved.running && saved.endTime) {
    const diff = Math.max(0, Math.ceil((saved.endTime - Date.now()) / 1000));
    return {
      ...saved,
      remainingSeconds: diff,
      running: diff > 0,
      endTime: diff > 0 ? saved.endTime : null,
    };
  }
  return saved;
}

export function getDefaultTasks(_todayKey: string): StudyTask[] {
  return [];
}

export function getSeededTaskHistory(): TaskHistoryMap {
  return {};
}

export function getSeededFocusSessions(): FocusSessionRecord[] {
  return [];
}

export function loadTasksWithRollover(): {
  tasks: StudyTask[];
  taskHistory: TaskHistoryMap;
  todayKey: string;
} {
  purgeLegacyStorage();
  const todayKey = getLocalDateKey();
  const lastVisitDate = loadState<string>(STORAGE_KEYS.lastDate, todayKey);
  let tasks = loadState<StudyTask[]>(STORAGE_KEYS.tasks, []);
  let taskHistory = loadState<TaskHistoryMap | null>(STORAGE_KEYS.taskHistory, null);

  if (!taskHistory) {
    taskHistory = {};
    saveState(STORAGE_KEYS.taskHistory, taskHistory);
  }

  tasks = tasks.map((t) => ({
    ...t,
    category: t.category === 'personal' ? 'personal' : 'professional',
    date: t.date || todayKey,
  }));

  if (lastVisitDate !== todayKey) {
    const archived = tasks.filter((t) => t.done);
    if (archived.length > 0) {
      const priorBucket = [...(taskHistory[lastVisitDate] ?? [])];
      archived.forEach((t) => {
        if (!priorBucket.some((h) => h.id === t.id)) {
          priorBucket.push({
            id: t.id,
            text: t.text,
            category: t.category,
            points: t.category === 'personal' ? 10 : 15,
          });
        }
      });
      taskHistory = { ...taskHistory, [lastVisitDate]: priorBucket };
      saveState(STORAGE_KEYS.taskHistory, taskHistory);
    }

    tasks = tasks
      .filter((t) => !t.done)
      .map((t) => ({ ...t, date: todayKey }));
    saveState(STORAGE_KEYS.tasks, tasks);
  }

  saveState(STORAGE_KEYS.lastDate, todayKey);
  return { tasks, taskHistory, todayKey };
}

export function getInitialAudioState(): AudioState {
  const saved = loadState<AudioState | null>(STORAGE_KEYS.audio, null);
  if (!saved || !Array.isArray(saved.channels)) {
    return { masterOn: false, channels: DEFAULT_CHANNELS };
  }
  const byId = new Map(saved.channels.map((c) => [c.id, c]));
  const merged = DEFAULT_CHANNELS.map((def) => {
    const stored = byId.get(def.id);
    if (!stored) return def;
    return {
      ...def,
      enabled: typeof stored.enabled === 'boolean' ? stored.enabled : def.enabled,
      volume:
        typeof stored.volume === 'number'
          ? Math.max(0, Math.min(100, stored.volume))
          : def.volume,
    };
  });
  return {
    masterOn: Boolean(saved.masterOn),
    channels: merged,
  };
}
