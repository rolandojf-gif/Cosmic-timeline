import { describe, expect, it } from 'vitest';
import {
  DESKTOP_LADDER,
  MOBILE_LADDER,
  STRUGGLE_MS,
  createQualityController,
  effectiveFps,
  ladderFor,
  pixelRatioFor,
  startLevel,
} from '../../src/scene/qualityTiers';

type Controller = ReturnType<typeof createQualityController>;

/** Feeds `seconds` of steady rendering and returns the levels visited. */
function run(c: Controller, from: number, seconds: number, gpuMs: number, interval: number, cpuMs = 2) {
  const visited: number[] = [];
  for (let ms = 0; ms < seconds * 1000; ms += 500) {
    if (c.sample({ now: from + ms, duration: 500, frames: 500 / interval, gpuMs, cpuMs })) visited.push(c.index);
  }
  return visited;
}
const frame60 = 1000 / 60;
const desktop = (automatic = true): Controller => createQualityController(DESKTOP_LADDER, 0, automatic);

describe('quality levels', () => {
  it('start every desktop at full quality and native resolution, 4K included', () => {
    const level = DESKTOP_LADDER[startLevel(ladderFor(false))]!;
    expect(level.tier).toBe('max');
    for (const ratio of [1, 1.5, 2]) expect(pixelRatioFor(level, ratio)).toBe(ratio);
    expect(pixelRatioFor(level, 3)).toBe(2);
  });

  it('give up frames per second before a single pixel', () => {
    const fps = DESKTOP_LADDER.map((l) => l.fps);
    expect(fps).toEqual([60, 45, 30, 30, 30]);
    for (const level of DESKTOP_LADDER) {
      if (level.fps > 30) expect(pixelRatioFor(level, 2)).toBe(2);
    }
    expect(DESKTOP_LADDER.filter((l) => l.tier === 'max').every((l) => pixelRatioFor(l, 1.5) === 1.5)).toBe(true);
  });

  it('keep the pixel ratio phones always had', () => {
    expect(startLevel(MOBILE_LADDER)).toBe(0);
    expect(pixelRatioFor(MOBILE_LADDER[0]!, 3)).toBe(1.5);
  });

  it('can be asked for with ?tier', () => {
    expect(DESKTOP_LADDER[startLevel(DESKTOP_LADDER, '?tier=adapted')]!.tier).toBe('adapted');
    expect(startLevel(DESKTOP_LADDER, '?tier=max')).toBe(0);
    expect(startLevel(DESKTOP_LADDER, '?tier=bogus')).toBe(0);
  });
});

describe('quality controller', () => {
  it('stays at the top on a fast GPU', () => {
    expect(run(desktop(), 0, 30, 4, frame60)).toEqual([]);
  });

  it('settles at 30 fps with full resolution on a GPU that can hold them', () => {
    const c = desktop();
    expect(run(c, 0, 12, 28, 30)).toEqual([1, 2]);
    expect(run(c, 12_000, 60, 28, 1000 / 30)).toEqual([]);
    expect(c.level.tier).toBe('max');
  });

  it('gives up resolution only after missing 30 fps for a while', () => {
    const c = desktop();
    let now = 0;
    while (c.index < 2 && now < 60_000) {
      run(c, now, 0.5, 60, 60);
      now += 500;
    }
    const reached = now;
    while (c.index === 2 && now < 120_000) {
      run(c, now, 0.5, 60, 60);
      now += 500;
    }
    expect(c.level.tier).toBe('adapted');
    expect(now - reached).toBeGreaterThanOrEqual(STRUGGLE_MS);
  });

  it('never touches the resolution when the visitor has locked it', () => {
    const c = desktop();
    c.lockQuality(true);
    run(c, 0, 120, 90, 90);
    expect(c.level.tier).toBe('max');
    expect(c.level.fps).toBe(30);
  });

  it('goes back to native resolution when it is locked later', () => {
    const c = desktop();
    run(c, 0, 60, 90, 90);
    expect(c.level.tier).toBe('adapted');
    expect(c.lockQuality(true)).toBe(true);
    expect(c.level.tier).toBe('max');
  });

  it('ignores a slow display when the GPU is idle', () => {
    expect(run(desktop(), 0, 30, 5, 1000 / 50)).toEqual([]);
  });

  it('works from frame intervals alone where there is no GPU timer', () => {
    expect(run(desktop(), 0, 20, NaN, 33)).toContain(1);
    expect(run(desktop(), 0, 20, NaN, frame60)).toEqual([]);
  });

  it('waits longer each time before retrying a level that failed', () => {
    const c = desktop();
    let now = 0;
    const failAndRecover = (): number => {
      run(c, now, 6, 20, 20);
      now += 6000;
      const start = now;
      while (c.index > 0 && now - start < 300_000) {
        run(c, now, 1, 4, 1000 / c.level.fps);
        now += 1000;
      }
      return now - start;
    };
    const first = failAndRecover();
    const second = failAndRecover();
    expect(second).toBeGreaterThan(first * 1.5);
  });

  it('does nothing when switched off', () => {
    expect(run(desktop(false), 0, 30, 90, 90)).toEqual([]);
  });

  it("honours the visitor's cap", () => {
    expect(effectiveFps(DESKTOP_LADDER[0]!, null)).toBe(60);
    expect(effectiveFps(DESKTOP_LADDER[0]!, 30)).toBe(30);
    expect(effectiveFps(DESKTOP_LADDER[2]!, 60)).toBe(30);
  });
});
