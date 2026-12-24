/**
 * When frames are drawn. Browsers may ask for 60 to 144+ per second; the scene
 * draws at most its cap, while the timeline and input stay responsive. How much
 * each frame draws is decided in qualityTiers.ts.
 */
export const DEFAULT_SCENE_FPS = 30;
export const VALID_SCENE_FPS = [30, 45, 60] as const;
export type SceneFpsCap = (typeof VALID_SCENE_FPS)[number];
export const FPS_CAP_STORAGE_KEY = 'cosmic-timeline:fpscap';

export function parseFpsCap(raw: string | null | undefined): SceneFpsCap | null {
  if (raw == null || raw.trim() === '') return null;
  const parsed = Number(raw);
  return VALID_SCENE_FPS.includes(parsed as SceneFpsCap) ? (parsed as SceneFpsCap) : null;
}

/** Optional ?fpscap=30/45/60 for visual comparison and GPU diagnostics. */
export function sceneFpsCap(search: string): SceneFpsCap {
  return parseFpsCap(new URLSearchParams(search).get('fpscap')) ?? DEFAULT_SCENE_FPS;
}

/** URL ?fpscap overrides persisted preference; falls back to DEFAULT_SCENE_FPS. */
export function resolveInitialFpsCap(search: string, stored: string | null | undefined): SceneFpsCap {
  return parseFpsCap(new URLSearchParams(search).get('fpscap')) ?? parseFpsCap(stored) ?? DEFAULT_SCENE_FPS;
}

export function nextFpsCap(current: SceneFpsCap | 'auto', allowAuto = true): SceneFpsCap | 'auto' {
  if (current === 'auto') return 60;
  if (current === 60) return 45;
  if (current === 45) return 30;
  return allowAuto ? 'auto' : 60;
}

/** Allow a 1 ms margin to avoid missing every second browser refresh. */
export function shouldRenderFrame(nowMs: number, lastRenderedMs: number, fpsCap: number): boolean {
  return lastRenderedMs === 0 || nowMs - lastRenderedMs >= 1000 / fpsCap - 1;
}

/** A paused, settled universe nobody is watching does not need the GPU. */
export function sceneNeedsFrames(playing: boolean, transitioning: boolean, interacting: boolean, alive = false): boolean {
  return playing || transitioning || interacting || alive;
}

/** Preserve camera damping per *second*, not per frame, when FPS is capped. */
export function cameraDamping(frameMs: number, reducedMotion: boolean): number {
  if (reducedMotion) return 1;
  const clampedMs = Math.max(0, Math.min(frameMs, 100));
  return 1 - Math.pow(0.88, clampedMs / (1000 / 60));
}

/** Carry fractional display intervals (e.g. 45 renders per 60 refreshes).
 * Never accumulate a backlog of frames after a stall. */
export function frameDeadline(now: number, previous: number, cap: SceneFpsCap): number {
  const period = 1000 / cap;
  // At the baseline a missed refresh must not cause a back-to-back GPU submission.
  const resetAfter = cap === 30 ? 1.45 : 2;
  return previous === 0 || now - previous >= resetAfter * period ? now : previous + period;
}
