import {
  BookOpen,
  CloudLightning,
  CloudRain,
  Flame,
  Trees,
  Waves,
} from 'lucide-react';
import type {
  AcousticScene,
  AudioState,
  ChannelPlaybackStatus,
  SoundChannelId,
} from '../types';

interface AcousticConsoleProps {
  audio: AudioState;
  channelStatuses: Partial<Record<SoundChannelId, ChannelPlaybackStatus>>;
  onToggleMaster: () => void;
  onToggleChannel: (id: SoundChannelId) => void;
  onChangeVolume: (id: SoundChannelId, volume: number) => void;
  onApplyScene: (scene: AcousticScene) => void;
  embedded?: boolean;
}

const CHANNEL_ICONS: Record<SoundChannelId, typeof CloudRain> = {
  rain: CloudRain,
  library: BookOpen,
  thunder: CloudLightning,
  fireplace: Flame,
  waves: Waves,
  stream: Trees,
};

const SCENES: { id: AcousticScene; label: string; subtle?: boolean }[] = [
  { id: 'rainy-study', label: 'Rainy Study' },
  { id: 'quiet-library', label: 'Quiet Library' },
  { id: 'nature-calm', label: 'Nature Calm' },
  { id: 'silence', label: 'Mute All', subtle: true },
];

export function AcousticConsole({
  audio,
  channelStatuses,
  onToggleMaster,
  onToggleChannel,
  onChangeVolume,
  onApplyScene,
  embedded = false,
}: AcousticConsoleProps) {
  const armedCount = audio.channels.filter((c) => c.enabled).length;
  const playingCount = audio.channels.filter(
    (c) => c.enabled && audio.masterOn && channelStatuses[c.id] === 'playing'
  ).length;
  const loadingCount = audio.channels.filter(
    (c) => c.enabled && audio.masterOn && channelStatuses[c.id] === 'loading'
  ).length;

  const statusSummary = !audio.masterOn
    ? 'Soundscape muted · Toggle to play real recordings'
    : loadingCount > 0
      ? `Buffering ${loadingCount} field ${loadingCount === 1 ? 'recording' : 'recordings'}...`
      : playingCount > 0
        ? `Playing ${playingCount} real ambient ${playingCount === 1 ? 'channel' : 'channels'}`
        : armedCount > 0
          ? `${armedCount} armed · Adjust volume or press Audio On`
          : 'Audio on · Enable a recording below';

  return (
    <aside
      aria-label="Acoustic Layer"
      className={
        embedded
          ? 'flex flex-col gap-gutter-md'
          : 'lg:col-span-7 rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md'
      }
    >
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Acoustic Layer
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {statusSummary}
          </p>
        </div>

        <label className="inline-flex items-center gap-gutter-sm cursor-pointer shrink-0">
          <span className="font-label text-label-md text-light-on-surface whitespace-nowrap">
            {audio.masterOn ? 'Audio On' : 'Audio Off'}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={audio.masterOn}
            aria-label="Toggle all focus sounds"
            onClick={onToggleMaster}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border p-0.5 transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary ${
              audio.masterOn
                ? 'bg-light-primary border-light-primary'
                : 'bg-light-surface-container-highest border-light-outline-variant'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4.5 w-4.5 rounded-full transition-transform duration-state-change ${
                audio.masterOn
                  ? 'translate-x-5 bg-light-on-primary'
                  : 'translate-x-0 bg-light-on-surface-variant'
              }`}
            />
          </button>
        </label>
      </header>

      {/* Quick Acoustic Scenes */}
      <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Soundscape presets">
        {SCENES.map((scene) => (
          <button
            key={scene.id}
            type="button"
            onClick={() => onApplyScene(scene.id)}
            className={`px-gutter-sm py-gutter-xs rounded border font-label text-label-md whitespace-nowrap transition-colors duration-state-change cursor-pointer ${
              scene.subtle
                ? 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-high'
                : 'bg-light-surface-container text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-high'
            }`}
          >
            {scene.label}
          </button>
        ))}
      </div>

      {/* Console Grid */}
      <div className={embedded ? 'grid grid-cols-1 gap-gutter-sm' : 'grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm'}>
        {audio.channels.map((ch) => {
          const Icon = CHANNEL_ICONS[ch.id];
          const status = channelStatuses[ch.id] ?? 'idle';
          const statusHint =
            audio.masterOn && ch.enabled
              ? status === 'loading'
                ? 'Buffering...'
                : status === 'blocked'
                  ? 'Click Audio On to enable playback'
                  : status === 'error'
                    ? 'Stream unavailable in this browser'
                    : status === 'playing'
                      ? 'Playing real recording'
                      : ch.desc
              : ch.desc;

          return (
            <div
              key={ch.id}
              className={`rounded bg-light-surface-container border p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors duration-state-change ${
                ch.enabled ? 'border-light-primary' : 'border-light-outline-variant'
              }`}
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      ch.enabled ? 'text-light-primary' : 'text-light-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-light-on-surface truncate">
                      {ch.name}
                    </span>
                    <span
                      className={`font-body text-label-sm truncate ${
                        status === 'error' && audio.masterOn && ch.enabled
                          ? 'text-light-error'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      {statusHint}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={ch.enabled}
                  aria-label={`Toggle ${ch.name}`}
                  onClick={() => onToggleChannel(ch.id)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border p-0.5 transition-colors duration-state-change ${
                    ch.enabled
                      ? 'bg-light-primary border-light-primary'
                      : 'bg-light-surface-container-highest border-light-outline-variant'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4.5 w-4.5 rounded-full transition-transform duration-state-change ${
                      ch.enabled
                        ? 'translate-x-5 bg-light-on-primary'
                        : 'translate-x-0 bg-light-on-surface-variant'
                    }`}
                  />
                </button>
              </div>

              <label className="flex items-center gap-gutter-md w-full">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={ch.volume}
                  aria-label={`${ch.name} volume`}
                  onChange={(e) => onChangeVolume(ch.id, Number(e.target.value))}
                  className="studio-slider w-full h-1.5 bg-light-surface-container-highest rounded-full appearance-none cursor-pointer accent-light-primary"
                />
                <span className="font-display text-label-sm text-light-on-surface-variant tabular-nums w-9 text-right shrink-0">
                  {ch.volume}%
                </span>
              </label>
            </div>
          );
        })}
      </div>

      <footer className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
        <span className="font-body text-label-sm text-light-on-surface-variant">
          Real ambient field recordings · Zero synthetic static
        </span>
        <span className="font-display text-label-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
          {armedCount} {audio.masterOn ? 'active' : 'armed'}
        </span>
      </footer>
    </aside>
  );
}
