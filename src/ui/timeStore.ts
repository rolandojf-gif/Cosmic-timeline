// The one position everything follows. Scroll, timeline, keyboard, playback
// and links all move this value, so figures and image cannot disagree.
// Pure: time is passed in, nothing is scheduled.

import { createTween } from '../timeline';

/** Time for the position to cover most of the way to the scroll [s]. */
export const FOLLOW_SECONDS = 0.13;
/** Fastest the scroll can carry the control [1/s]: the whole history in under two seconds. */
export const FOLLOW_MAX_SPEED = 0.6;
const ARRIVED = 1e-7;

export interface TimeStore {
  /** Control position shown now, u ∈ [0, 1]. */
  readonly u: number;
  /** Where it is heading; equal to `u` at rest. */
  readonly target: number;
  readonly moving: boolean;
  /** On the way to a chosen stop, as opposed to following the scroll. */
  readonly travelling: boolean;
  /** At once: dragging the timeline, playback, first position. */
  set(u: number): void;
  /** Close behind a target that keeps changing: the scroll. */
  follow(u: number): void;
  /** A chosen stop: eases there through the instants in between. */
  travel(u: number, now: number): void;
  /** Without easing from now on (reduced motion). */
  setInstant(instant: boolean): void;
  /** Advances to time `now` [s]; `dt` is the time since the last frame [s]. */
  step(now: number, dt: number): void;
}

export function createTimeStore(initial: number, travelSeconds: number): TimeStore {
  const clamp = (x: number): number => Math.min(1, Math.max(0, x));
  let u = clamp(initial);
  let target = u;
  let mode: 'rest' | 'follow' | 'travel' = 'rest';
  let instant = false;
  const tween = createTween(u, travelSeconds);

  function arrive(): void {
    u = target;
    mode = 'rest';
  }

  return {
    get u() { return u; },
    get target() { return target; },
    get moving() { return mode !== 'rest'; },
    get travelling() { return mode === 'travel'; },
    set(next) {
      target = clamp(next);
      arrive();
    },
    follow(next) {
      target = clamp(next);
      if (instant) arrive();
      else mode = 'follow';
    },
    travel(next, now) {
      const speed = mode === 'travel';
      target = clamp(next);
      if (instant || target === u) return arrive();
      if (!speed) tween.jump(u);
      tween.retarget(target, now);
      mode = 'travel';
    },
    setInstant(next) {
      instant = next;
      if (instant) arrive();
    },
    step(now, dt) {
      if (mode === 'travel') {
        u = clamp(tween.valueAt(now));
        if (tween.doneAt(now)) arrive();
      } else if (mode === 'follow') {
        const wanted = (target - u) * (1 - Math.exp((-3 * dt) / FOLLOW_SECONDS));
        const limit = FOLLOW_MAX_SPEED * dt;
        u += Math.min(limit, Math.max(-limit, wanted));
        if (Math.abs(target - u) < ARRIVED) arrive();
      }
    },
  };
}
