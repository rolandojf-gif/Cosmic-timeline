// How much the scene draws, and how it adapts to the machine. Pure.
//
// The budget is in pixels, not in device pixel ratio: a 4K screen at DPR 2
// would otherwise ask for four times the work of a 4K screen at DPR 1. Text is
// HTML and always stays at native resolution.

import { VALID_SCENE_FPS, type SceneFpsCap } from './framePacing';

export type TierName = 'high' | 'medium' | 'low';

export interface QualityLevel {
  readonly tier: TierName;
  /** Most pixels the scene may shade in full resolution. */
  readonly maxPixels: number;
  /** Linear divisor of the raymarched volume. */
  readonly volumeDivisor: 2 | 3;
  readonly fps: SceneFpsCap;
}

/**
 * From best to cheapest. The volume loses resolution first, then the points,
 * and frame rate only at the very end.
 */
export const QUALITY_LADDER: readonly QualityLevel[] = [
  { tier: 'high', maxPixels: 3_700_000, volumeDivisor: 2, fps: 60 },
  { tier: 'medium', maxPixels: 2_100_000, volumeDivisor: 2, fps: 60 },
  { tier: 'medium', maxPixels: 2_100_000, volumeDivisor: 3, fps: 60 },
  { tier: 'low', maxPixels: 1_000_000, volumeDivisor: 3, fps: 60 },
  { tier: 'low', maxPixels: 1_000_000, volumeDivisor: 3, fps: 30 },
];

/** Largest device pixel ratio worth drawing: the scene has no hard edges. */
export const MAX_PIXEL_RATIO = 2;

export function startLevel(mobile: boolean, search = ''): number {
  const asked = new URLSearchParams(search).get('tier');
  const index = QUALITY_LADDER.findIndex((level) => level.tier === asked);
  if (index >= 0) return index;
  return QUALITY_LADDER.findIndex((level) => level.tier === (mobile ? 'low' : 'medium'));
}

/** Pixel ratio that keeps width × height (CSS px) within the budget of `level`. */
export function pixelRatioFor(level: QualityLevel, width: number, height: number, devicePixelRatio: number): number {
  const wanted = Math.min(Math.max(devicePixelRatio, 0.5), MAX_PIXEL_RATIO);
  const area = Math.max(1, width * height);
  return Math.min(wanted, Math.sqrt(level.maxPixels / area));
}

export interface QualitySample {
  readonly now: number;
  /** Wall-clock length of the sample and frames drawn in it. */
  readonly duration: number;
  readonly frames: number;
  /** Mean GPU time per frame [ms], NaN where the browser does not tell. */
  readonly gpuMs: number;
  /** Mean main-thread time per frame [ms]. */
  readonly cpuMs: number;
}

export interface QualityController {
  readonly index: number;
  readonly level: QualityLevel;
  /** Returns true when the level changed. */
  sample(sample: QualitySample): boolean;
  /** Forget the running window: the next frames are not comparable. */
  pause(): void;
}

const WINDOW_MS = 1500;
/** Settling time after a change, so that a rebuild is not measured. */
const SETTLE_MS = 3000;
const HEALTHY_MS = 6000;
const FIRST_RETRY_MS = 20_000;

/**
 * Steps down as soon as a window misses its frame budget and up only after
 * sustained slack. A level that failed is retried after a pause that doubles
 * each time, so a machine at the edge does not flicker between two levels.
 */
export function createQualityController(start: number, best: number, automatic: boolean): QualityController {
  let index = start;
  let elapsed = 0;
  let frames = 0;
  let gpu = 0;
  let gpuFrames = 0;
  let cpu = 0;
  let healthy = 0;
  let changedAt = -Infinity;
  let retryAt = -Infinity;
  let backoff = FIRST_RETRY_MS;

  const clear = (): void => {
    elapsed = frames = gpu = gpuFrames = cpu = 0;
  };

  return {
    get index() { return index; },
    get level() { return QUALITY_LADDER[index]!; },
    pause() {
      clear();
      healthy = 0;
    },
    sample(s) {
      if (!automatic || s.duration <= 0 || s.frames <= 0) return false;
      elapsed += s.duration;
      frames += s.frames;
      cpu += s.cpuMs * s.frames;
      if (Number.isFinite(s.gpuMs) && s.gpuMs > 0) {
        gpu += s.gpuMs * s.frames;
        gpuFrames += s.frames;
      }
      if (elapsed < WINDOW_MS) return false;

      const interval = elapsed / frames;
      const gpuMean = gpuFrames >= frames / 2 ? gpu / gpuFrames : NaN;
      const cpuMean = cpu / frames;
      const budget = 1000 / QUALITY_LADDER[index]!.fps;
      const timed = Number.isFinite(gpuMean);
      const late = interval > budget * 1.15;
      // With a timer, a late frame counts only if the GPU was busy: a 50 Hz
      // screen or a busy page is not a reason to draw less.
      const overloaded = timed ? gpuMean > budget * 0.92 || (late && gpuMean > budget * 0.7) : late && cpuMean < budget;
      const slack = !late && (timed ? gpuMean < budget * 0.45 : cpuMean < budget * 0.4);
      healthy = slack ? healthy + elapsed : 0;
      clear();

      if (s.now - changedAt < SETTLE_MS) return false;
      if (overloaded && index < QUALITY_LADDER.length - 1) {
        index++;
        retryAt = s.now + backoff;
        backoff *= 2;
      } else if (index > best && healthy >= HEALTHY_MS && s.now >= retryAt) {
        index--;
      } else return false;
      healthy = 0;
      changedAt = s.now;
      return true;
    },
  };
}

/** The frame rate in force: the visitor's cap, never above what the level allows. */
export function effectiveFps(level: QualityLevel, cap: SceneFpsCap | null): SceneFpsCap {
  if (cap === null) return level.fps;
  return VALID_SCENE_FPS.reduce((best, fps) => (fps <= Math.min(cap, level.fps) ? fps : best), VALID_SCENE_FPS[0]);
}
