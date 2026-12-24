// Automatic playback along the journey, which slows down at the stops
// (journey.ts). Pure: no DOM, no clock.

import type { Journey } from '../timeline';

/** Whole journey at normal speed [s], without pauses. */
export const JOURNEY_SECONDS = 60;
export const SPEEDS = [1, 2, 4] as const;
export type Speed = (typeof SPEEDS)[number];
/** The opaque early universe changes little: it passes faster than the rest. */
export const EARLY_PACE = 1.6;

/** The same milestone does not stop the journey twice. */
const SAME = 1e-9;

export interface Playback {
  speed: Speed;
  pauseAtStops: boolean;
  /**
   * Position after `dt` seconds from `u`. `stopped` is true when the journey
   * has reached a milestone with pauses on, or the end.
   */
  advance(u: number, dt: number): { readonly u: number; readonly stopped: boolean };
}

/** `earlyUntil`: control position where the universe becomes transparent. */
export function createPlayback(journey: Journey, stops: readonly number[], earlyUntil: number): Playback {
  const early = journey.progressOf(earlyUntil);
  // Progress per second in the late part, so that the total is JOURNEY_SECONDS.
  const base = (early / EARLY_PACE + (1 - early)) / JOURNEY_SECONDS;
  return {
    speed: 1,
    pauseAtStops: false,
    advance(u, dt) {
      const from = journey.progressOf(u);
      const pace = from < early ? EARLY_PACE : 1;
      const next = journey.positionAt(from + dt * base * pace * this.speed);
      if (this.pauseAtStops) {
        const stop = stops.find((s) => s > u + SAME && s <= next);
        if (stop !== undefined) return { u: stop, stopped: true };
      }
      return next >= 1 ? { u: 1, stopped: true } : { u: next, stopped: false };
    },
  };
}
