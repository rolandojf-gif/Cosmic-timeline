// The one position everything follows. Timeline, keyboard, playback and links all move this value, so figures and image cannot disagree.
// Pure: time is passed in, nothing is scheduled.

import { createTween } from '../timeline';

export interface TimeStore {
  /** Control position shown now, u ∈ [0, 1]. */
  readonly u: number;
  /** Where it is heading; equal to `u` at rest. */
  readonly target: number;
  /** On the way to a chosen stop. */
  readonly moving: boolean;
  /** At once: dragging the timeline, playback, first position. */
  set(u: number): void;
  /** A chosen stop: eases there through the instants in between. */
  travel(u: number, now: number): void;
  /** Without easing from now on (reduced motion). */
  setInstant(instant: boolean): void;
  /** Advances to time `now` [s]. */
  step(now: number): void;
}

export function createTimeStore(initial: number, travelSeconds: number): TimeStore {
  const clamp = (x: number): number => Math.min(1, Math.max(0, x));
  let u = clamp(initial);
  let target = u;
  let moving = false;
  let instant = false;
  const tween = createTween(u, travelSeconds);

  function arrive(): void {
    u = target;
    moving = false;
  }

  return {
    get u() { return u; },
    get target() { return target; },
    get moving() { return moving; },
    set(next) {
      target = clamp(next);
      arrive();
    },
    travel(next, now) {
      target = clamp(next);
      if (instant || target === u) return arrive();
      if (!moving) tween.jump(u);
      tween.retarget(target, now);
      moving = true;
    },
    setInstant(next) {
      instant = next;
      if (instant) arrive();
    },
    step(now) {
      if (!moving) return;
      u = clamp(tween.valueAt(now));
      if (tween.doneAt(now)) arrive();
    },
  };
}
