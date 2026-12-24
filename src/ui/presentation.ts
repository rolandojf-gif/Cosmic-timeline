// Two ways of clearing the screen: hiding the interface and going fullscreen.

import { button } from './dom';

export type FullscreenState = 'unavailable' | 'on' | 'off' | 'failed';

export interface Presentation {
  /** The one control left while the interface is hidden. */
  readonly restore: HTMLButtonElement;
  readonly hidden: boolean;
  setHidden(hidden: boolean): void;
  toggleFullscreen(): Promise<void>;
  /** True if the key was one of its own (H, F, Escape). */
  handleKey(event: KeyboardEvent): boolean;
}

/** Without moving the pointer, the restore button fades after this. */
const RESTORE_VISIBLE_MS = 3000;

export function createPresentation(
  root: HTMLElement,
  handlers: { readonly onHidden: (hidden: boolean) => void; readonly onFullscreen: (state: FullscreenState) => void },
): Presentation {
  const restore = button('text-button restore', () => setHidden(false));
  restore.hidden = true;
  let previousFocus: HTMLElement | null = null;
  let fade: ReturnType<typeof setTimeout> | undefined;

  function wakeRestore(): void {
    if (restore.hidden) return;
    restore.classList.remove('idle');
    clearTimeout(fade);
    fade = setTimeout(() => restore.classList.add('idle'), RESTORE_VISIBLE_MS);
  }
  window.addEventListener('pointermove', wakeRestore, { passive: true });
  window.addEventListener('pointerdown', wakeRestore, { passive: true });

  function setHidden(hidden: boolean): void {
    if (hidden === !restore.hidden) return;
    if (hidden) previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    root.classList.toggle('immersive', hidden);
    restore.hidden = !hidden;
    wakeRestore();
    handlers.onHidden(hidden);
    if (!hidden) previousFocus?.focus({ preventScroll: true });
  }

  const state = (): FullscreenState =>
    !document.fullscreenEnabled ? 'unavailable' : document.fullscreenElement ? 'on' : 'off';
  async function toggleFullscreen(): Promise<void> {
    if (state() === 'unavailable') return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      handlers.onFullscreen('failed');
    }
  }
  document.addEventListener('fullscreenchange', () => {
    handlers.onFullscreen(state());
    // Browsers can consume Escape before the page receives keydown.
    if (!document.fullscreenElement) setHidden(false);
  });
  handlers.onFullscreen(state());

  return {
    restore,
    get hidden() { return !restore.hidden; },
    setHidden,
    toggleFullscreen,
    handleKey(event) {
      const key = event.key.toLowerCase();
      if (key === 'escape' && (!restore.hidden || document.fullscreenElement)) {
        setHidden(false);
        if (document.fullscreenElement) void toggleFullscreen();
      } else if (key === 'h') {
        if (!event.repeat) setHidden(!!restore.hidden);
      } else if (!event.shiftKey && key === 'f' && state() !== 'unavailable') {
        if (!event.repeat) void toggleFullscreen();
      } else return false;
      event.preventDefault();
      return true;
    },
  };
}
