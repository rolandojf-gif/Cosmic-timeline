// Pace of the automatic journey: how its progress maps to the control
// position u.
//
// Declared visual licence (`transitions`): every stretch between two stops
// takes the same share of the journey, and time moves slowly just after a
// stop, so that its text can be read, and faster on the way to the next one.
// It never stands still.

export interface Journey {
  /** Control position u ∈ [0, 1] at progress s ∈ [0, 1] (clamped). */
  positionAt(s: number): number;
  /** Progress at control position u: the inverse of positionAt. */
  progressOf(u: number): number;
}

/** Speed at a stop, as a fraction of the average speed of the segment. */
export const SLOWEST = 0.12;
/** Above 1, the slow part is longer after a stop than before the next one. */
const READING_BIAS = 1.35;

const smoother = (x: number): number => x * x * x * (x * (6 * x - 15) + 10);

/** Share of a segment covered after a share x of its progress. Strictly increasing. */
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

/** `stops`: control positions where the journey slows down, strictly increasing from 0 to 1. */
export function createJourney(stops: readonly number[]): Journey {
  if (stops.length < 2 || stops[0] !== 0 || stops.at(-1) !== 1) {
    throw new RangeError('stops must run from 0 to 1');
  }
  for (let i = 1; i < stops.length; i++) {
    if (!(stops[i]! > stops[i - 1]!)) throw new RangeError('stops must be strictly increasing');
  }
  const segments = stops.length - 1;

  return {
    positionAt(s) {
      const at = Math.max(0, s) * segments;
      const i = Math.floor(at);
      if (i >= segments) return 1;
      return stops[i]! + (stops[i + 1]! - stops[i]!) * ease(at - i);
    },
    progressOf(u) {
      if (u >= 1) return 1;
      let i = 0;
      while (i < segments - 1 && u >= stops[i + 1]!) i++;
      const f = (Math.max(0, u) - stops[i]!) / (stops[i + 1]! - stops[i]!);
      return (i + easeInverse(f)) / segments;
    },
  };
}
