// The scene's quiet reaction to the pointer. Pure: positions and times in,
// damped camera angles and a fading trail out.
//
// - Parallax: the camera turns at most MAX_TILT towards the pointer.
// - Trail: the last places the pointer passed, each fading in FADE_SECONDS.
//   The shaders stir the plasma there, or light the gas a little.

export const MAX_TILT = (1.2 * Math.PI) / 180;
export const FADE_SECONDS = 1.5;
export const TRAIL_LENGTH = 6;
/** Travel [normalised device units] between two marks of the trail. */
const MARK_SPACING = 0.09;
/** Time for the camera to cover most of the way to the pointer [s]. */
const TILT_SECONDS = 0.7;

export interface TrailMark {
  /** Normalised device coordinates, -1 to 1, y up. */
  readonly x: number;
  readonly y: number;
  /** 1 where the pointer has just been, 0 when faded. */
  readonly strength: number;
}

export interface PointerField {
  move(x: number, y: number, seconds: number): void;
  /** The pointer left the scene, or the scene stopped listening. */
  release(): void;
  /** Advances the damping by `dt` seconds. */
  step(dt: number): void;
  readonly yaw: number;
  readonly pitch: number;
  trail(seconds: number): readonly TrailMark[];
  /** True while something still moves or fades. */
  busy(seconds: number): boolean;
}

export function createPointerField(): PointerField {
  const marks: { x: number; y: number; at: number }[] = [];
  let targetYaw = 0;
  let targetPitch = 0;
  let yaw = 0;
  let pitch = 0;

  const strengthOf = (at: number, seconds: number): number => {
    const left = 1 - (seconds - at) / FADE_SECONDS;
    return left <= 0 ? 0 : left >= 1 ? 1 : left * left * (3 - 2 * left);
  };

  return {
    move(x, y, seconds) {
      const cx = Math.min(1, Math.max(-1, x));
      const cy = Math.min(1, Math.max(-1, y));
      targetYaw = -cx * MAX_TILT;
      targetPitch = cy * MAX_TILT;
      const last = marks.at(-1);
      if (last && Math.hypot(last.x - cx, last.y - cy) < MARK_SPACING) {
        last.at = seconds;
        last.x = cx;
        last.y = cy;
        return;
      }
      marks.push({ x: cx, y: cy, at: seconds });
      if (marks.length > TRAIL_LENGTH) marks.shift();
    },
    release() {
      targetYaw = 0;
      targetPitch = 0;
    },
    step(dt) {
      const share = 1 - Math.exp((-3 * Math.max(0, dt)) / TILT_SECONDS);
      yaw += (targetYaw - yaw) * share;
      pitch += (targetPitch - pitch) * share;
    },
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    trail: (seconds) => marks.map(({ x, y, at }) => ({ x, y, strength: strengthOf(at, seconds) })),
    busy(seconds) {
      return (
        Math.abs(targetYaw - yaw) + Math.abs(targetPitch - pitch) > 1e-4 ||
        marks.some((m) => strengthOf(m.at, seconds) > 0)
      );
    },
  };
}
