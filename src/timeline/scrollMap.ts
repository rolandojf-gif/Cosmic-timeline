// Mapping between the scroll of the page and the time control position u.
//
// Declared visual licence (`controlScale`): every stretch between two stops
// takes the same scroll, and time moves slowly just after a stop, so that its
// text can be read, and faster on the way to the next one. It never stands
// still: scrolling always moves time. After the last stop there is a short
// tail in which u stays at 1, so that "today" can be read as well.

export interface ScrollMap {
  /** Length of the whole journey, in viewport heights. */
  readonly length: number;
  /** Control position u ∈ [0, 1] at scroll progress s ∈ [0, 1] (clamped). */
  positionAt(s: number): number;
  /** Scroll progress of control position u: the inverse of positionAt. */
  progressOf(u: number): number;
}

/** Scroll between two stops, in viewport heights. */
export const SEGMENT_LENGTH = 1.25;
/** Scroll at the end, with u = 1, in viewport heights. */
export const TAIL_LENGTH = 0.6;
/** Speed at a stop, as a fraction of the average speed of the segment. */
export const SLOWEST = 0.12;
/** Above 1, the slow part is longer after a stop than before the next one. */
const READING_BIAS = 1.35;

const smoother = (x: number): number => x * x * x * (x * (6 * x - 15) + 10);

/** Share of a segment covered after a share x of its scroll. Strictly increasing. */
export function ease(x: number): number {
  return SLOWEST * x + (1 - SLOWEST) * smoother(Math.pow(x, READING_BIAS));
}

/** Inverse of `ease`, by bisection: 50 halvings reach the last bit. */
export function easeInverse(y: number): number {
  if (y <= 0) return 0;
  if (y >= 1) return 1;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 50; i++) {
    const middle = (low + high) / 2;
    if (ease(middle) < y) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** `stops`: control positions with a reading zone, strictly increasing from 0 to 1. */
export function createScrollMap(stops: readonly number[]): ScrollMap {
  if (stops.length < 2 || stops[0] !== 0 || stops.at(-1) !== 1) {
    throw new RangeError('stops must run from 0 to 1');
  }
  for (let i = 1; i < stops.length; i++) {
    if (!(stops[i]! > stops[i - 1]!)) throw new RangeError('stops must be strictly increasing');
  }
  const segments = stops.length - 1;
  const length = segments * SEGMENT_LENGTH + TAIL_LENGTH;
  const share = SEGMENT_LENGTH / length;

  return {
    length,
    positionAt(s) {
      const at = Math.max(0, s) / share;
      const i = Math.floor(at);
      if (i >= segments) return 1;
      return stops[i]! + (stops[i + 1]! - stops[i]!) * ease(at - i);
    },
    progressOf(u) {
      if (u >= 1) return segments * share;
      let i = 0;
      while (i < segments - 1 && u >= stops[i + 1]!) i++;
      const f = (Math.max(0, u) - stops[i]!) / (stops[i + 1]! - stops[i]!);
      return (i + easeInverse(f)) * share;
    },
  };
}
