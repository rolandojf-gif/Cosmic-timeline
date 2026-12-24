import { describe, expect, it } from 'vitest';
import { FOLLOW_MAX_SPEED, createTimeStore } from '../../src/ui/timeStore';

const FRAME = 1 / 60;

function run(store: ReturnType<typeof createTimeStore>, seconds: number, from = 0): number[] {
  const path: number[] = [];
  for (let t = from + FRAME; t <= from + seconds + 1e-9; t += FRAME) {
    store.step(t, FRAME);
    path.push(store.u);
  }
  return path;
}

describe('time store', () => {
  it('moves at once when the timeline is dragged', () => {
    const store = createTimeStore(0, 1.75);
    store.set(0.4);
    expect(store.u).toBe(0.4);
    expect(store.moving).toBe(false);
  });

  it('follows the scroll closely and arrives exactly', () => {
    const store = createTimeStore(0.5, 1.75);
    store.follow(0.52);
    const path = run(store, 0.2);
    expect(path.at(-1)!).toBeGreaterThan(0.519);
    run(store, 1);
    expect(store.u).toBe(0.52);
    expect(store.moving).toBe(false);
  });

  it('never crosses the whole history in a flash', () => {
    const store = createTimeStore(0, 1.75);
    store.follow(1);
    let last = 0;
    for (const u of run(store, 1)) {
      expect(u - last).toBeLessThanOrEqual(FOLLOW_MAX_SPEED * FRAME + 1e-12);
      last = u;
    }
  });

  it('travels to a chosen stop through every instant in between', () => {
    const store = createTimeStore(0.1, 1.75);
    store.travel(0.9, 0);
    const path = run(store, 1.8);
    for (let i = 1; i < path.length; i++) expect(path[i]!).toBeGreaterThanOrEqual(path[i - 1]! - 1e-12);
    expect(path.some((u) => u > 0.45 && u < 0.55)).toBe(true);
    expect(store.u).toBe(0.9);
  });

  it('lets a new gesture take over from a journey under way', () => {
    const store = createTimeStore(0, 1.75);
    store.travel(1, 0);
    run(store, 0.5);
    store.follow(store.u);
    run(store, 0.5, 0.5);
    expect(store.u).toBeLessThan(0.5);
    expect(store.moving).toBe(false);
  });

  it('does not ease with reduced motion, even when it is turned on mid-way', () => {
    const store = createTimeStore(0, 1.75);
    store.travel(0.8, 0);
    run(store, 0.3);
    store.setInstant(true);
    expect(store.u).toBe(0.8);
    store.follow(0.2);
    expect(store.u).toBe(0.2);
    store.travel(0.6, 1);
    expect(store.u).toBe(0.6);
  });
});
