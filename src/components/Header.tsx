import {
  BarChart3,
  Cloud,
  Flame,
  LogIn,
  LogOut,
  PictureInPicture2,
  Puzzle,
  Timer,
} from 'lucide-react';
import type { ActiveView } from '../types';

interface HeaderProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  streakDays: number;
  isRunning: boolean;
  onPopOut: () => void;
  userEmail: string | null;
  cloudSyncing: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  puzzleUnlocksAvailable: number;
}

export function Header({
  activeView,
  onNavigate,
  streakDays,
  isRunning,
  onPopOut,
  userEmail,
  cloudSyncing,
  onSignIn,
  onSignOut,
  puzzleUnlocksAvailable,
}: HeaderProps) {
  return (
    <header className="w-full border-b border-light-outline-variant bg-light-surface-container-lowest">
      <div className="max-w-[1200px] mx-auto px-3 sm:px-gutter-md md:px-page-margin py-2.5 sm:py-gutter-md flex flex-col md:flex-row md:flex-wrap md:items-center md:justify-between gap-2.5 sm:gap-gutter-md">
        <div className="flex items-center justify-between md:justify-start gap-2 sm:gap-gutter-lg w-full md:w-auto">
          <button
            type="button"
            onClick={() => onNavigate('timer')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded"
          >
            <img
              src="/assets/aistudio/image_03657006.png"
              alt="OdinEye logo"
              className="w-9 h-9 rounded-md object-cover shrink-0 ring-1 ring-light-outline-variant"
            />
            <span className="font-headline text-xl sm:text-headline-md text-light-on-surface whitespace-nowrap shrink-0">
              OdinEye
            </span>
          </button>

          {/* Mobile compact status actions */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <div className="inline-flex items-center gap-1 px-2 py-1 rounded bg-light-tertiary-container text-light-on-tertiary-container whitespace-nowrap">
              <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="font-label text-label-sm tabular-nums">{streakDays}d</span>
            </div>

            {userEmail ? (
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out of cloud sync"
                title={`Synced as ${userEmail}`}
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-secondary-container text-light-on-secondary-container border border-light-secondary cursor-pointer"
              >
                <Cloud className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                aria-label="Sign in to sync cloud memory"
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container text-light-on-surface border border-light-outline-variant cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={onPopOut}
              aria-label="Pop out timer"
              className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container text-light-on-surface border border-light-outline-variant cursor-pointer"
            >
              <PictureInPicture2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs (original page names preserved) */}
        <nav
          aria-label="Primary navigation"
          className="grid grid-cols-3 md:flex items-center gap-1 p-1 rounded bg-light-surface-container border border-light-outline-variant w-full md:w-auto"
        >
          <button
            type="button"
            onClick={() => onNavigate('timer')}
            aria-current={activeView === 'timer' ? 'page' : undefined}
            className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-gutter-md py-1.5 sm:py-gutter-xs rounded font-label text-label-sm sm:text-label-md whitespace-nowrap shrink-0 transition-colors duration-state-change cursor-pointer min-h-[38px] ${
              activeView === 'timer'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-on-surface'
            }`}
          >
            <Timer className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Timer</span>
            <span className="hidden sm:inline">Reading Room</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('puzzle')}
            aria-current={activeView === 'puzzle' ? 'page' : undefined}
            className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-gutter-md py-1.5 sm:py-gutter-xs rounded font-label text-label-sm sm:text-label-md whitespace-nowrap shrink-0 transition-colors duration-state-change cursor-pointer min-h-[38px] ${
              activeView === 'puzzle'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-on-surface'
            }`}
          >
            <Puzzle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Puzzle</span>
            <span className="hidden sm:inline">Word Puzzle</span>
            {puzzleUnlocksAvailable > 0 && (
              <span
                className={`inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full font-display text-[11px] font-bold tabular-nums ${
                  activeView === 'puzzle'
                    ? 'bg-light-on-primary text-light-primary'
                    : 'bg-light-tertiary text-light-on-tertiary'
                }`}
              >
                {puzzleUnlocksAvailable}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            aria-current={activeView === 'analytics' ? 'page' : undefined}
            className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-gutter-md py-1.5 sm:py-gutter-xs rounded font-label text-label-sm sm:text-label-md whitespace-nowrap shrink-0 transition-colors duration-state-change cursor-pointer min-h-[38px] ${
              activeView === 'analytics'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-on-surface'
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Analytics</span>
            <span className="hidden sm:inline">Focus Analytics</span>
          </button>
        </nav>

        {/* Desktop status & cloud actions */}
        <div className="hidden md:flex flex-wrap items-center gap-gutter-sm">
          <div className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-tertiary-container text-light-on-tertiary-container whitespace-nowrap shrink-0">
            <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="font-label text-label-sm tabular-nums">{streakDays}d Streak</span>
          </div>

          <div className="hidden xl:inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container border border-light-outline-variant whitespace-nowrap shrink-0">
            <span
              className={`inline-block w-2 h-2 rounded-full ${
                isRunning ? 'bg-light-tertiary' : 'bg-light-primary'
              }`}
              aria-hidden="true"
            />
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {isRunning ? 'Running Across Tabs' : 'Background Sync Ready'}
            </span>
          </div>

          {userEmail ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`Synced as ${userEmail} — Click to sign out`}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-secondary-container text-light-on-secondary-container border border-light-secondary hover:opacity-90 transition-opacity duration-state-change cursor-pointer whitespace-nowrap shrink-0"
            >
              <Cloud className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-label text-label-sm">
                {cloudSyncing ? 'Syncing...' : 'Cloud Saved'}
              </span>
              <LogOut className="w-3.5 h-3.5 shrink-0 ml-0.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-high transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-label text-label-sm">Sync Cloud</span>
            </button>
          )}

          <button
            type="button"
            onClick={onPopOut}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
          >
            <PictureInPicture2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="font-label text-label-md">Pop Out Timer</span>
          </button>
        </div>
      </div>
    </header>
  );
}
