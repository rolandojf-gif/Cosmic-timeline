// Scroll and time control: exact at the stops, invertible, never stuck, and
// slower where there is something to read.

import { describe, expect, it } from 'vitest';
import { createCosmology } from '../../src/physics';
import { EPOCHS, SLOWEST, createScrollMap, createTimeScale, ease, easeInverse, resolveEpochs } from '../../src/timeline';
import { reheatingPosition } from '../../src/ui/urlState';

const scale = createTimeScale(resolveEpochs(createCosmology(), EPOCHS).map((e) => e.anchor));
const stops = [...scale.positions, reheatingPosition(scale)].sort((a, b) => a - b);
const map = createScrollMap(stops);

describe('scroll map', () => {
  it('goes from the Planck time to today', () => {
    expect(map.positionAt(0)).toBe(0);
    expect(map.positionAt(1)).toBe(1);
    expect(map.positionAt(-1)).toBe(0);
    expect(map.positionAt(2)).toBe(1);
  });

  it('returns to every stop and to any other position', () => {
    for (const stop of stops) expect(map.positionAt(map.progressOf(stop))).toBeCloseTo(stop, 12);
    for (let u = 0; u <= 1; u += 0.0137) expect(map.positionAt(map.progressOf(u))).toBeCloseTo(u, 12);
  });

  it('always moves forward: no scroll leaves time standing, except the tail at today', () => {
    const end = map.progressOf(1);
    let last = -1;
    for (let i = 0; i <= 2000; i++) {
      const u = map.positionAt((i / 2000) * end);
      expect(u).toBeGreaterThan(last);
      last = u;
    }
    expect(end).toBeLessThan(1);
    expect(map.positionAt((1 + end) / 2)).toBe(1);
  });

  it('slows down at the stops and dwells longer after them than before', () => {
    const step = 1e-6;
    expect(ease(step) / step).toBeCloseTo(SLOWEST, 3);
    expect((1 - ease(1 - step)) / step).toBeCloseTo(SLOWEST, 3);
    expect(easeInverse(0.03)).toBeGreaterThan(1 - easeInverse(0.97));
    expect(easeInverse(0.03)).toBeGreaterThan(0.15);
  });

  it('refuses stops that do not cover the control', () => {
    expect(() => createScrollMap([0])).toThrow(RangeError);
    expect(() => createScrollMap([0, 0.5])).toThrow(RangeError);
    expect(() => createScrollMap([0, 0.5, 0.5, 1])).toThrow(RangeError);
  });
});
