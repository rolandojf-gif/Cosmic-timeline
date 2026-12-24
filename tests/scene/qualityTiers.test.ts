import { describe, expect, it } from 'vitest';
import {
  QUALITY_LADDER,
  createQualityController,
  effectiveFps,
  pixelRatioFor,
  startLevel,
} from '../../src/scene/qualityTiers';

/** Feeds `seconds` of steady rendering and returns the levels visited. */
function run(c: ReturnType<typeof createQualityController>, from: number, seconds: number, gpuMs: number, interval: number, cpuMs = 2) {
  const visited: number[] = [];
  for (let ms = 0; ms < seconds * 1000; ms += 500) {
    if (c.sample({ now: from + ms, duration: 500, frames: 500 / interval, gpuMs, cpuMs })) visited.push(c.index);
  }
  return visited;
}
const frame60 = 1000 / 60;

describe('pixel budget', () => {
  it('never exceeds the budget of the level, whatever the screen', () => {
    for (const level of QUALITY_LADDER) {
      for (const [w, h, dpr] of [[3840, 2160, 1], [2560, 1440, 2], [1920, 1080, 1], [390, 844, 3]] as const) {
        const ratio = pixelRatioFor(level, w, h, dpr);
        expect(w * h * ratio * ratio).toBeLessThanOrEqual(level.maxPixels * (1 + 1e-9));
        expect(ratio).toBeLessThanOrEqual(Math.min(dpr, 2));
      }
    }
  });

  it('draws a full HD screen at native resolution from the medium level up', () => {
    expect(pixelRatioFor(QUALITY_LADDER[1]!, 1920, 1080, 1)).toBe(1);
  });

  it('starts at medium on desktop, low on phones, or where ?tier says', () => {
    expect(QUALITY_LADDER[startLevel(false)]!.tier).toBe('medium');
    expect(QUALITY_LADDER[startLevel(true)]!.tier).toBe('low');
    expect(QUALITY_LADDER[startLevel(false, '?tier=high')]!.tier).toBe('high');
    expect(QUALITY_LADDER[startLevel(true, '?tier=bogus')]!.tier).toBe('low');
  });

  it('orders the ladder from dearest to cheapest', () => {
    const cost = QUALITY_LADDER.map((l) => l.maxPixels * (1 / l.volumeDivisor ** 2 + 1) * l.fps);
    for (let i = 1; i < cost.length; i++) expect(cost[i]!).toBeLessThan(cost[i - 1]!);
  });
});

describe('quality controller', () => {
  it('climbs on a fast GPU and stays there', () => {
    const c = createQualityController(1, 0, true);
    expect(run(c, 0, 30, 4, frame60)).toEqual([0]);
  });

  it('sheds volume, pixels and only then frames on a slow GPU', () => {
    const c = createQualityController(1, 0, true);
    expect(run(c, 0, 30, 40, 40)).toEqual([2, 3, 4]);
    expect(c.level.fps).toBe(30);
  });

  it('ignores a slow display when the GPU is idle', () => {
    const c = createQualityController(1, 0, true);
    expect(run(c, 0, 30, 5, 1000 / 50)).toEqual([]);
  });

  it('works from frame intervals alone where there is no GPU timer', () => {
    expect(run(createQualityController(1, 0, true), 0, 20, NaN, 33)).toContain(2);
    expect(run(createQualityController(1, 0, true), 0, 20, NaN, frame60)).toEqual([0]);
  });

  it('waits longer each time before retrying a level that failed', () => {
    const c = createQualityController(1, 1, true);
    let now = 0;
    const failAndRecover = (): number => {
      now += run(c, now, 6, 30, 30).length >= 0 ? 6000 : 0;
      const start = now;
      while (c.index > 1 && now - start < 300_000) {
        run(c, now, 1, 4, frame60);
        now += 1000;
      }
      return now - start;
    };
    const first = failAndRecover();
    const second = failAndRecover();
    expect(second).toBeGreaterThan(first * 1.5);
  });

  it('does nothing when switched off', () => {
    const c = createQualityController(1, 0, false);
    expect(run(c, 0, 30, 90, 90)).toEqual([]);
  });

  it("honours the visitor's cap", () => {
    expect(effectiveFps(QUALITY_LADDER[0]!, null)).toBe(60);
    expect(effectiveFps(QUALITY_LADDER[0]!, 30)).toBe(30);
    expect(effectiveFps(QUALITY_LADDER[4]!, 60)).toBe(30);
  });
});
