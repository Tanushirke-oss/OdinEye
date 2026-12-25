import type { TimerState } from '../types';
import { formatTime, TIMER_MODES } from './storage';

type DocumentPiPWindow = Window;

export interface FloatingTimerSnapshot {
  timer: TimerState;
  elapsedPct: number;
  activeObjective: string;
}

interface PiPCallbacks {
  onToggleRun: () => void;
  onUserClose: () => void;
  onOpenChange: (isOpen: boolean) => void;
}

const DIAL_CIRCUMFERENCE = 2 * Math.PI * 70; // ~439.82

/**
 * Restores the exact circular-dial OdinEye Document Picture-in-Picture window:
 * - Warm ivory surface (#FAFAF2)
 * - "ACTIVE SESSION · ODINEYE" header
 * - Circular progress ring (#A800AB magenta running, #626200 olive paused)
 * - Centered monospace countdown & mode label
 * - "TIMER ON · PAUSE" / "TIMER OFF · START" pill button
 * - Active objective line below
 * - Freely draggable across browser tabs and desktop apps
 *
 * Closing via the native × button hides ONLY the floating PiP window —
 * the timer keeps ticking inside OdinEye until paused, stopped, or closed.
 */
class FloatingTimerPiPManager {
  private pipWindow: DocumentPiPWindow | null = null;
  private callbacks: PiPCallbacks | null = null;
  private closingProgrammatically = false;

  public get isOpen(): boolean {
    return Boolean(this.pipWindow && !this.pipWindow.closed);
  }

  public isSupported(): boolean {
    return typeof window !== 'undefined' && Boolean(window.documentPictureInPicture);
  }

  public async open(
    snapshot: FloatingTimerSnapshot,
    callbacks: PiPCallbacks
  ): Promise<'opened' | 'focused' | 'unsupported'> {
    this.callbacks = callbacks;

    if (this.pipWindow && !this.pipWindow.closed) {
      this.update(snapshot);
      try {
        this.pipWindow.focus();
      } catch {
        // Ignore focus errors in restricted frames
      }
      return 'focused';
    }

    if (typeof window === 'undefined' || !window.documentPictureInPicture) {
      return 'unsupported';
    }

    try {
      const win = await window.documentPictureInPicture.requestWindow({
        width: 280,
        height: 310,
      });
      this.pipWindow = win;
      this.buildDocument(win);
      this.updateDocument(win, snapshot);
      this.callbacks?.onOpenChange(true);
      return 'opened';
    } catch {
      this.pipWindow = null;
      return 'unsupported';
    }
  }

  public update(snapshot: FloatingTimerSnapshot): void {
    if (this.pipWindow && !this.pipWindow.closed) {
      this.updateDocument(this.pipWindow, snapshot);
    }
  }

  public close(): void {
    this.closingProgrammatically = true;
    if (this.pipWindow && !this.pipWindow.closed) {
      try {
        this.pipWindow.close();
      } catch {
        // Ignore close errors
      }
    }
    this.pipWindow = null;
    this.closingProgrammatically = false;
    this.callbacks?.onOpenChange(false);
  }

  private buildDocument(win: DocumentPiPWindow): void {
    const doc = win.document;
    doc.title = 'OdinEye';

    // Copy icon and fonts cleanly so typography matches OdinEye
    const iconLink = document.querySelector('link[rel="icon"]');
    if (iconLink) {
      try {
        doc.head.appendChild(iconLink.cloneNode(true));
      } catch {
        // Ignore clone errors
      }
    }
    const fontLinks = document.querySelectorAll('link[href*="fonts.googleapis.com"]');
    fontLinks.forEach((link) => {
      try {
        doc.head.appendChild(link.cloneNode(true));
      } catch {
        // Ignore clone errors
      }
    });

    doc.body.innerHTML = '';
    doc.body.style.cssText = [
      'margin:0',
      'padding:18px 16px',
      'font-family:Lato,-apple-system,BlinkMacSystemFont,sans-serif',
      'background:#FAFAF2',
      'color:#1B1C18',
      'display:flex',
      'flex-direction:column',
      'align-items:center',
      'justify-content:center',
      'gap:10px',
      'min-height:100vh',
      'box-sizing:border-box',
      'overflow:hidden',
      'user-select:none',
      'cursor:grab',
    ].join(';');

    // Allow dragging the PiP window from the cream background too (native top bar always works)
    let dragStart: { x: number; y: number } | null = null;
    doc.body.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      dragStart = { x: e.screenX, y: e.screenY };
      doc.body.style.cursor = 'grabbing';
    });
    doc.body.addEventListener('pointermove', (e) => {
      if (!dragStart) return;
      const dx = e.screenX - dragStart.x;
      const dy = e.screenY - dragStart.y;
      if (dx !== 0 || dy !== 0) {
        try {
          win.moveBy(dx, dy);
          dragStart = { x: e.screenX, y: e.screenY };
        } catch {
          // Ignore if browser restricts moveBy
        }
      }
    });
    const endDrag = () => {
      dragStart = null;
      doc.body.style.cursor = 'grab';
    };
    doc.body.addEventListener('pointerup', endDrag);
    doc.body.addEventListener('pointercancel', endDrag);

    const titleDiv = doc.createElement('div');
    titleDiv.style.cssText =
      'font-size:11px;color:#626200;font-weight:700;letter-spacing:0.65px;text-transform:uppercase;text-align:center;';
    titleDiv.textContent = 'ACTIVE SESSION · ODINEYE';

    const dialWrap = doc.createElement('div');
    dialWrap.style.cssText =
      'position:relative;width:164px;height:164px;display:flex;align-items:center;justify-content:center;flex-shrink:0;';

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = doc.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 170 170');
    svg.style.cssText = 'width:164px;height:164px;';

    const outer = doc.createElementNS(svgNS, 'circle');
    outer.setAttribute('cx', '85');
    outer.setAttribute('cy', '85');
    outer.setAttribute('r', '80');
    outer.setAttribute('fill', '#FAFAF2');
    outer.setAttribute('stroke', '#CAC7AE');
    outer.setAttribute('stroke-width', '2');

    const track = doc.createElementNS(svgNS, 'circle');
    track.setAttribute('cx', '85');
    track.setAttribute('cy', '85');
    track.setAttribute('r', '70');
    track.setAttribute('fill', '#FFFFFF');
    track.setAttribute('stroke', '#E3E3DB');
    track.setAttribute('stroke-width', '7');

    const ring = doc.createElementNS(svgNS, 'circle');
    ring.id = 'pip-ring';
    ring.setAttribute('cx', '85');
    ring.setAttribute('cy', '85');
    ring.setAttribute('r', '70');
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', '#626200');
    ring.setAttribute('stroke-width', '7');
    ring.setAttribute('stroke-linecap', 'round');
    ring.setAttribute('stroke-dasharray', DIAL_CIRCUMFERENCE.toFixed(2));
    ring.setAttribute('stroke-dashoffset', DIAL_CIRCUMFERENCE.toFixed(2));
    ring.setAttribute('transform', 'rotate(-90 85 85)');

    svg.append(outer, track, ring);

    const centerText = doc.createElement('div');
    centerText.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;';

    const clockEl = doc.createElement('div');
    clockEl.id = 'pip-clock';
    clockEl.style.cssText =
      'font-family:"Source Code Pro",ui-monospace,monospace;font-size:32px;font-weight:600;font-variant-numeric:tabular-nums;line-height:1;letter-spacing:0.5px;color:#1B1C18;';

    const modeEl = doc.createElement('div');
    modeEl.id = 'pip-mode';
    modeEl.style.cssText = 'font-size:11px;color:#484835;font-weight:600;';

    centerText.append(clockEl, modeEl);
    dialWrap.append(svg, centerText);

    const toggleBtn = doc.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.id = 'pip-toggle';
    toggleBtn.style.cssText = [
      'margin-top:2px',
      'padding:8px 20px',
      'border-radius:9999px',
      'border:none',
      'background:#626200',
      'color:#FFFFFF',
      'font-family:Lato,sans-serif',
      'font-weight:700',
      'font-size:11px',
      'letter-spacing:0.6px',
      'text-transform:uppercase',
      'cursor:pointer',
      'line-height:1',
    ].join(';');
    toggleBtn.addEventListener('click', () => {
      this.callbacks?.onToggleRun();
    });

    const objEl = doc.createElement('div');
    objEl.id = 'pip-obj';
    objEl.style.cssText =
      'font-size:12px;color:#484835;max-width:240px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

    doc.body.append(titleDiv, dialWrap, toggleBtn, objEl);

    // Handle native OS × close button — hides ONLY the PiP window; timer keeps running in OdinEye
    win.addEventListener('pagehide', () => {
      this.pipWindow = null;
      this.callbacks?.onOpenChange(false);
      if (!this.closingProgrammatically) {
        this.callbacks?.onUserClose();
      }
    });
  }

  private updateDocument(win: DocumentPiPWindow, snapshot: FloatingTimerSnapshot): void {
    const doc = win.document;
    const { timer, elapsedPct, activeObjective } = snapshot;

    const clock = doc.getElementById('pip-clock');
    if (clock) clock.textContent = formatTime(timer.remainingSeconds);

    const modeEl = doc.getElementById('pip-mode');
    if (modeEl) modeEl.textContent = TIMER_MODES[timer.mode].label;

    const btn = doc.getElementById('pip-toggle');
    if (btn) {
      btn.textContent = timer.running ? 'TIMER ON · PAUSE' : 'TIMER OFF · START';
      btn.style.background = timer.running ? '#A800AB' : '#626200';
    }

    const ring = doc.getElementById('pip-ring');
    if (ring) {
      const clamped = Math.max(0, Math.min(100, elapsedPct));
      ring.setAttribute(
        'stroke-dashoffset',
        String(DIAL_CIRCUMFERENCE * (1 - clamped / 100))
      );
      ring.setAttribute('stroke', timer.running ? '#A800AB' : '#626200');
    }

    const obj = doc.getElementById('pip-obj');
    if (obj) obj.textContent = activeObjective || 'Open study block';
  }
}

export const floatingTimerPiP = new FloatingTimerPiPManager();
