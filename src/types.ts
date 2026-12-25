export type TimerMode = 'focus' | 'short' | 'long';

export interface TimerModeConfig {
  label: string;
  shortLabel: string;
  minutes: number;
}

export interface TimerState {
  mode: TimerMode;
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  endTime: number | null;
}

export type TaskCategory = 'professional' | 'personal';

export interface StudyTask {
  id: string;
  text: string;
  done: boolean;
  active: boolean;
  category: TaskCategory;
  date: string;
  completedAt?: string | null;
}

export interface TaskHistoryEntry {
  id: string;
  text: string;
  category: TaskCategory;
  points: number;
}

export type TaskHistoryMap = Record<string, TaskHistoryEntry[]>;

export interface FocusSessionRecord {
  id: string;
  date: string;
  completedAt: string;
  mode: TimerMode;
  minutes: number;
  objective: string;
}

export type SoundChannelId =
  | 'rain'
  | 'library'
  | 'thunder'
  | 'fireplace'
  | 'waves'
  | 'stream';

export type ChannelPlaybackStatus = 'idle' | 'loading' | 'playing' | 'blocked' | 'error';

export interface SoundChannel {
  id: SoundChannelId;
  name: string;
  desc: string;
  url: string;
  enabled: boolean;
  volume: number;
}

export interface AudioState {
  masterOn: boolean;
  channels: SoundChannel[];
}

export type AcousticScene = 'rainy-study' | 'quiet-library' | 'nature-calm' | 'silence';

export type MiniSizeMode = 'minimized' | 'normal' | 'maximized';

export type ActiveView = 'timer' | 'puzzle' | 'analytics';

export type SidebarTab = 'tasks' | 'audio';

export type WordDirection = 'across' | 'down';

export interface PlacedWord {
  word: string;
  row: number;
  col: number;
  direction: WordDirection;
  colorIndex: number; // 0: olive, 1: teal, 2: magenta
}

export interface DailyPuzzleState {
  dateKey: string;
  packId: string;
  baseLetters: string[];
  words: PlacedWord[];
  gridWidth: number;
  gridHeight: number;
  solvedWords: string[];
  revealedCells: string[]; // "row,col"
  hintsUsed: number;
  targetTaskCount: number;
  createdAt?: number;
  expiresAt?: number;
}

