// How much the scene draws, and what gives way on a machine that cannot keep
// up. Pure.
//
// Every desktop starts at full quality: native resolution, every particle and
// every halo, whatever its graphics card. If frames come late, frames per
// second give way first, with the image untouched. Resolution only drops on a
// machine that has not held the lowest frame rate for several seconds, and
// never if the visitor has locked full quality. Text is HTML and always stays
// at native resolution.

import { VALID_SCENE_FPS, type SceneFpsCap } from './framePacing';

export type TierName = 'max' | 'adapted';

export interface QualityLevel {
  readonly tier: TierName;
  /** Drawing-buffer pixels per CSS pixel, at most. */
  readonly maxPixelRatio: number;
  /** Share of the native resolution, per side. */
  readonly scale: number;
  readonly fps: SceneFpsCap;
}

/** From best to cheapest. */
export const DESKTOP_LADDER: readonly QualityLevel[] = [
  { tier: 'max', maxPixelRatio: 2, scale: 1, fps: 60 },
  { tier: 'max', maxPixelRatio: 2, scale: 1, fps: 45 },
  { tier: 'max', maxPixelRatio: 2, scale: 1, fps: 30 },
  { tier: 'adapted', maxPixelRatio: 1.5, scale: 0.75, fps: 30 },
  { tier: 'adapted', maxPixelRatio: 1, scale: 0.6, fps: 30 },
];

/** Phones have a smaller field (visualMap.ts) and the pixel ratio they always had. */
export const MOBILE_LADDER: readonly QualityLevel[] = [
  { tier: 'adapted', maxPixelRatio: 1.5, scale: 1, fps: 60 },
  { tier: 'adapted', maxPixelRatio: 1.5, scale: 1, fps: 30 },
  { tier: 'adapted', maxPixelRatio: 1, scale: 1, fps: 30 },
  { tier: 'adapted', maxPixelRatio: 1, scale: 0.7, fps: 30 },
];

export const ladderFor = (mobile: boolean): readonly QualityLevel[] => (mobile ? MOBILE_LADDER : DESKTOP_LADDER);

/** The best level, unless ?tier=adapted asks for the first one with fewer pixels. */
export function startLevel(ladder: readonly QualityLevel[], search = ''): number {
  if (new URLSearchParams(search).get('tier') !== 'adapted') return 0;
  return Math.max(0, ladder.findIndex((level) => level.tier === 'adapted'));
}

/** Drawing-buffer pixels per CSS pixel. */
export function pixelRatioFor(level: QualityLevel, devicePixelRatio: number): number {
  return Math.min(Math.max(devicePixelRatio, 0.5), level.maxPixelRatio) * level.scale;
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
  /** Keeps the resolution native whatever happens; returns true when the level changed. */
  lockQuality(locked: boolean): boolean;
  /** Forget the running window: the next frames are not comparable. */
  pause(): void;
}

const WINDOW_MS = 1500;
/** Settling time after a change, so that a rebuild is not measured. */
const SETTLE_MS = 3000;
const HEALTHY_MS = 6000;
const FIRST_RETRY_MS = 20_000;
/** The lowest frame rate has to be missed for this long before the image gives way. */
export const STRUGGLE_MS = 6000;

/**
 * Steps down when a window misses its frame budget and up only after sustained
 * slack. A level that failed is retried after a pause that doubles each time,
 * so a machine at the edge does not flicker between two levels.
 */
export function createQualityController(ladder: readonly QualityLevel[], start: number, automatic: boolean): QualityController {
  let index = start;
  let locked = false;
  let elapsed = 0;
  let frames = 0;
  let gpu = 0;
  let gpuFrames = 0;
  let cpu = 0;
  let healthy = 0;
  let struggling = 0;
  let changedAt = -Infinity;
  let retryAt = -Infinity;
  let backoff = FIRST_RETRY_MS;

  const clear = (): void => {
    elapsed = frames = gpu = gpuFrames = cpu = 0;
  };
  const sharpness = (level: QualityLevel): number => level.maxPixelRatio * level.scale;
  const costsImage = (from: number): boolean => sharpness(ladder[from + 1]!) < sharpness(ladder[from]!);

  return {
    get index() { return index; },
    get level() { return ladder[index]!; },
    pause() {
      clear();
      healthy = struggling = 0;
    },
    lockQuality(next) {
      locked = next;
      const before = index;
      while (locked && index > 0 && sharpness(ladder[index]!) < sharpness(ladder[0]!)) index--;
      return index !== before;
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
      const budget = 1000 / ladder[index]!.fps;
      const timed = Number.isFinite(gpuMean);
      const late = interval > budget * 1.15;
      // With a timer, a late frame counts only if the GPU was busy: a 50 Hz
      // screen or a busy page is not a reason to draw less.
      const overloaded = timed ? gpuMean > budget * 0.98 || (late && gpuMean > budget * 0.7) : late && cpuMean < budget;
      const above = 1000 / ladder[Math.max(0, index - 1)]!.fps;
      const slack = !late && (timed ? gpuMean < above * 0.6 : cpuMean < budget * 0.4);
      healthy = slack ? healthy + elapsed : 0;
      struggling = overloaded ? struggling + elapsed : 0;
      clear();

      if (s.now - changedAt < SETTLE_MS) return false;
      const last = index >= ladder.length - 1;
      if (overloaded && !last && (!costsImage(index) || (!locked && struggling >= STRUGGLE_MS))) {
        index++;
        retryAt = s.now + backoff;
        backoff *= 2;
      } else if (index > start && healthy >= HEALTHY_MS && s.now >= retryAt) {
        index--;
      } else return false;
      healthy = struggling = 0;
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
