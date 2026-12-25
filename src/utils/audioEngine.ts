import type {
  AudioState,
  ChannelPlaybackStatus,
  SoundChannel,
  SoundChannelId,
} from '../types';

type StatusListener = (statuses: Partial<Record<SoundChannelId, ChannelPlaybackStatus>>) => void;

/**
 * Streams real ambient field recordings via looping HTMLAudioElement instances
 * with smooth state transitions and accurate buffering/autoplay/error reporting.
 * Zero synthetic white/brown static noise.
 */
class AmbientAudioEngine {
  private elements: Partial<Record<SoundChannelId, HTMLAudioElement>> = {};
  private statuses: Partial<Record<SoundChannelId, ChannelPlaybackStatus>> = {};
  private desiredPlaying: Partial<Record<SoundChannelId, boolean>> = {};
  private listeners = new Set<StatusListener>();
  private chimeCtx: AudioContext | null = null;

  public subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener({ ...this.statuses });
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setStatus(id: SoundChannelId, status: ChannelPlaybackStatus): void {
    if (this.statuses[id] === status) return;
    this.statuses[id] = status;
    const snapshot = { ...this.statuses };
    this.listeners.forEach((fn) => fn(snapshot));
  }

  private getOrCreateElement(ch: SoundChannel): HTMLAudioElement {
    const existing = this.elements[ch.id];
    if (existing) return existing;

    const audio = new Audio();
    audio.src = ch.url;
    audio.loop = true;
    audio.preload = 'metadata';
    audio.volume = Math.max(0, Math.min(1, ch.volume / 100));

    audio.addEventListener('waiting', () => {
      if (this.desiredPlaying[ch.id]) this.setStatus(ch.id, 'loading');
    });
    audio.addEventListener('playing', () => {
      this.setStatus(ch.id, 'playing');
    });
    audio.addEventListener('pause', () => {
      if (!this.desiredPlaying[ch.id] && this.statuses[ch.id] !== 'error') {
        this.setStatus(ch.id, 'idle');
      }
    });
    audio.addEventListener('error', () => {
      if (this.desiredPlaying[ch.id]) {
        this.setStatus(ch.id, 'error');
      }
    });

    this.elements[ch.id] = audio;
    return audio;
  }

  public sync(state: AudioState): void {
    if (typeof window === 'undefined') return;

    state.channels.forEach((ch) => {
      const shouldPlay = state.masterOn && ch.enabled && ch.volume > 0;
      this.desiredPlaying[ch.id] = shouldPlay;
      const existing = this.elements[ch.id];

      if (!shouldPlay) {
        if (existing) {
          existing.pause();
        }
        if (this.statuses[ch.id] !== 'idle') {
          this.setStatus(ch.id, 'idle');
        }
        return;
      }

      const audio = this.getOrCreateElement(ch);
      audio.volume = Math.max(0, Math.min(1, ch.volume / 100));

      if (audio.paused) {
        this.setStatus(ch.id, 'loading');
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              if (this.desiredPlaying[ch.id]) {
                this.setStatus(ch.id, 'playing');
              } else {
                audio.pause();
                this.setStatus(ch.id, 'idle');
              }
            })
            .catch((err: unknown) => {
              if (!this.desiredPlaying[ch.id]) {
                this.setStatus(ch.id, 'idle');
                return;
              }
              const name = err instanceof Error ? err.name : '';
              if (name === 'AbortError') {
                // Benign interruption while toggling quickly
                return;
              }
              if (name === 'NotAllowedError') {
                this.setStatus(ch.id, 'blocked');
                return;
              }
              this.setStatus(ch.id, 'error');
            });
        }
      }
    });
  }

  public playCompletionChime(): void {
    try {
      if (typeof window === 'undefined') return;
      if (!this.chimeCtx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.chimeCtx = new AudioCtx();
      }
      const ctx = this.chimeCtx;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.9);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.95);
      });
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  }
}

export const audioEngine = new AmbientAudioEngine();
