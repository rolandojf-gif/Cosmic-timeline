// Native scroll as the time control. The page is as long as the journey; this
// reads the scroll, and moves it when time changes by any other means, so the
// next turn of the wheel continues from there.

import type { ScrollMap } from '../timeline';

export interface ScrollDriver {
  /** Puts the scroll where position u is, without it counting as a gesture. */
  sync(u: number): void;
  /** The size of the window changed: keeps position u in place. */
  measure(u: number): void;
}

/** Shortest viewport used to size the journey: a phone lying down still gets room to read. */
const MIN_VIEWPORT_PX = 560;
/** Movement of a finger that counts as a scroll. */
const TOUCH_SLOP_PX = 6;

export function createScrollDriver(
  map: ScrollMap,
  story: HTMLElement,
  handlers: {
    /** The visitor scrolled to position u. */
    readonly onScroll: (u: number) => void;
    /** A gesture begins that will scroll: time obeys the hand from now on. */
    readonly onGesture: () => void;
  },
): ScrollDriver {
  let range = 0;
  let width = -1;
  let expected = 0;

  function measure(u: number): void {
    // Phones change the height when their address bar hides, in the middle of a
    // gesture. Only a new width counts there.
    const sameWidth = window.innerWidth === width;
    if (sameWidth && matchMedia('(pointer: coarse)').matches) return;
    width = window.innerWidth;
    range = Math.round(map.length * Math.max(MIN_VIEWPORT_PX, window.innerHeight));
    story.style.setProperty('--range', `${range}px`);
    sync(u);
  }
  function sync(u: number): void {
    window.scrollTo({ top: map.progressOf(u) * range, behavior: 'instant' });
    expected = window.scrollY;
  }

  history.scrollRestoration = 'manual';
  window.addEventListener(
    'scroll',
    () => {
      if (Math.abs(window.scrollY - expected) < 1) return;
      expected = window.scrollY;
      handlers.onScroll(map.positionAt(window.scrollY / range));
    },
    { passive: true },
  );
  const scrollsPage = (e: Event): boolean => !(e.target instanceof Element && e.target.closest('[data-own-scroll]'));
  window.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey && scrollsPage(e)) handlers.onGesture();
    },
    { passive: true },
  );
  // A sideways drag looks around and a pinch zooms: only vertical ones scroll.
  let start: { readonly x: number; readonly y: number } | null = null;
  window.addEventListener(
    'touchstart',
    (e) => {
      const touch = e.touches.length === 1 && scrollsPage(e) ? e.touches[0]! : null;
      start = touch && { x: touch.clientX, y: touch.clientY };
    },
    { passive: true },
  );
  window.addEventListener(
    'touchmove',
    (e) => {
      const touch = e.touches[0];
      if (!start || !touch || e.touches.length !== 1) return;
      const dy = Math.abs(touch.clientY - start.y);
      if (dy < TOUCH_SLOP_PX || dy < Math.abs(touch.clientX - start.x)) return;
      start = null;
      handlers.onGesture();
    },
    { passive: true },
  );

  return { sync, measure };
}
