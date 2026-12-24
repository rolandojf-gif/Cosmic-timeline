// Where the visitor looks: gestures, zoom, focus on the marked object and
// their damping. Owns its listeners; the scene reads the damped values.

import { MathUtils, Quaternion, Vector3 } from 'three';
import { dragAngles, radiansPerPixel, zoomFov } from './cameraControls';
import { cameraDamping } from './framePacing';
import { PAN_REFERENCE } from './localView';

export const DEFAULT_FOV = 55;
const FOCUS_FOV = 14;
const LOCAL_FOCUS_FOV = 40;
const FOCUS_MS = 1500;
const CLICK_MS = 500;
const CLICK_PX = 8;
/** A click waits this long, in case it is the first half of a double click. */
const DOUBLE_CLICK_MS = 260;
/** Most that one wheel event counts [px]. */
const WHEEL_STEP = 160;
const MAX_PITCH = (80 * Math.PI) / 180;

export interface CameraRigOptions {
  readonly canvas: HTMLCanvasElement;
  readonly boxMpcH: number;
  /** Orientation of the camera, for lateral pans. */
  readonly orientation: Quaternion;
  /** Something changed: a frame is needed. */
  readonly onChange: () => void;
  readonly onClick: () => void;
  readonly onFocusChange: (focused: boolean) => void;
}

export interface CameraRig {
  readonly yaw: number;
  readonly pitch: number;
  readonly fov: number;
  readonly pan: Vector3;
  readonly focused: boolean;
  /** 0 in the cosmic web, 1 in the Solar System and Earth views. */
  local: number;
  /** Advances the damping. */
  step(now: number, frameMs: number, instant: boolean): void;
  readonly moving: boolean;
  recenter(): void;
  /** Eases towards a direction given in the rig's rest frame. */
  focusOn(direction: Vector3): void;
  zoomBy(factor: number): void;
  dispose(): void;
}

export function createCameraRig(options: CameraRigOptions): CameraRig {
  const { canvas } = options;
  const target = { yaw: 0, pitch: 0, fov: DEFAULT_FOV, pan: new Vector3() };
  const current = { yaw: 0, pitch: 0, fov: DEFAULT_FOV, pan: new Vector3() };
  let move: { start: number; yaw: number; pitch: number; fov: number } | null = null;
  let focused = false;
  let local = 0;
  const right = new Vector3();
  const up = new Vector3();
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  let pendingClick: ReturnType<typeof setTimeout> | undefined;
  let click: { x: number; y: number; time: number } | null = null;

  const isLocal = (): boolean => local > 0.5;

  function interrupt(): void {
    if (!move && !focused) return;
    move = null;
    focused = false;
    target.yaw = current.yaw;
    target.pitch = current.pitch;
    target.fov = current.fov;
    options.onFocusChange(false);
  }
  function zoomBy(factor: number): void {
    interrupt();
    target.fov = zoomFov(target.fov * factor, isLocal());
    options.onChange();
  }
  function recenter(): void {
    interrupt();
    target.fov = DEFAULT_FOV;
    target.yaw = 0;
    target.pitch = 0;
    target.pan.set(0, 0, 0);
    options.onChange();
  }
  const spread = (): number => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a!.x - b!.x, a!.y - b!.y);
  };

  function onPointerDown(e: PointerEvent): void {
    if (e.button > 2) return;
    clearTimeout(pendingClick);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      canvas.setPointerCapture?.(e.pointerId);
      click = e.button === 0 ? { x: e.clientX, y: e.clientY, time: performance.now() } : null;
    } else {
      click = null;
      if (pointers.size === 2) pinch = spread();
    }
    options.onChange();
  }
  function onPointerMove(e: PointerEvent): void {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    if (click && Math.hypot(e.clientX - click.x, e.clientY - click.y) > CLICK_PX) click = null;
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    last.x = e.clientX;
    last.y = e.clientY;
    if (pointers.size === 1) {
      interrupt();
      if (e.shiftKey || (e.buttons & 2) !== 0) {
        const speed = (radiansPerPixel(target.fov, canvas.clientHeight) * PAN_REFERENCE) / options.boxMpcH;
        right.set(1, 0, 0).applyQuaternion(options.orientation);
        up.set(0, 1, 0).applyQuaternion(options.orientation);
        target.pan.addScaledVector(right, -dx * speed).addScaledVector(up, dy * speed);
        if (isLocal()) target.pan.clampLength(0, 0.05);
      } else {
        Object.assign(target, dragAngles(target.yaw, target.pitch, dx, dy, target.fov, canvas.clientHeight, isLocal()));
      }
      options.onChange();
    } else if (pointers.size === 2) {
      const now = spread();
      if (pinch > 0 && now > 0) zoomBy(pinch / now);
      pinch = now;
    }
  }
  function onPointerUp(e: PointerEvent): void {
    // The system took a cancelled pointer over: not a click.
    if (e.type === 'pointerup' && click && e.button === 0 && performance.now() - click.time < CLICK_MS) {
      pendingClick = setTimeout(options.onClick, DOUBLE_CLICK_MS);
    }
    click = null;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = 0;
    options.onChange();
  }
  function onDoubleClick(): void {
    clearTimeout(pendingClick);
    recenter();
  }
  // The wheel zooms. A trackpad pinch arrives as a wheel with Ctrl and much
  // smaller steps, and the page must not zoom with it.
  function onWheel(e: WheelEvent): void {
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 24 : 1);
    zoomBy(Math.exp(MathUtils.clamp(pixels, -WHEEL_STEP, WHEEL_STEP) * (e.ctrlKey ? 0.01 : 0.0018)));
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('dblclick', onDoubleClick);

  return {
    get yaw() { return current.yaw; },
    get pitch() { return current.pitch; },
    get fov() { return current.fov; },
    get pan() { return current.pan; },
    get focused() { return focused; },
    get local() { return local; },
    set local(value) { local = value; },
    step(now, frameMs, instant) {
      const damp = cameraDamping(frameMs, instant);
      current.pan.lerp(target.pan, damp);
      if (move) {
        const t = instant ? 1 : MathUtils.smoothstep(now - move.start, 0, FOCUS_MS);
        current.yaw = MathUtils.lerp(move.yaw, target.yaw, t);
        current.pitch = MathUtils.lerp(move.pitch, target.pitch, t);
        current.fov = MathUtils.lerp(move.fov, target.fov, t);
        if (t === 1) move = null;
      } else {
        current.yaw = MathUtils.lerp(current.yaw, target.yaw, damp);
        current.pitch = MathUtils.lerp(current.pitch, target.pitch, damp);
        current.fov = MathUtils.lerp(current.fov, target.fov, damp);
      }
      if (local > 0.99) {
        current.fov = zoomFov(current.fov, true);
        target.fov = zoomFov(target.fov, true);
      }
    },
    get moving() {
      return (
        move !== null ||
        pointers.size > 0 ||
        Math.abs(current.yaw - target.yaw) > 1e-4 ||
        Math.abs(current.pitch - target.pitch) > 1e-4 ||
        Math.abs(current.fov - target.fov) > 0.01 ||
        current.pan.distanceToSquared(target.pan) > 1e-6
      );
    },
    recenter,
    focusOn(direction) {
      if (isLocal()) {
        recenter();
        target.fov = LOCAL_FOCUS_FOV;
        focused = true;
        return;
      }
      target.pitch = MathUtils.clamp(Math.asin(MathUtils.clamp(direction.y, -1, 1)), -MAX_PITCH, MAX_PITCH);
      target.yaw = Math.atan2(-direction.x, -direction.z);
      // The short way round.
      target.yaw += Math.round((current.yaw - target.yaw) / (2 * Math.PI)) * 2 * Math.PI;
      target.fov = FOCUS_FOV;
      focused = true;
      move = { start: performance.now(), yaw: current.yaw, pitch: current.pitch, fov: current.fov };
      options.onChange();
    },
    zoomBy,
    dispose() {
      clearTimeout(pendingClick);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('dblclick', onDoubleClick);
    },
  };
}
