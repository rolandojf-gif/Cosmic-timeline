// The scene: puts the layers together and decides when a frame is drawn.
// What each instant looks like is decided in visualMap.ts, and how much is
// drawn in qualityTiers.ts.

import { Euler, NoToneMapping, PerspectiveCamera, Quaternion, Scene, Vector3, Vector4, WebGLRenderer } from 'three';
import { PLANCK2018 } from '../physics';
import { createCameraRig, DEFAULT_FOV } from './cameraRig';
import { radiansPerPixel } from './cameraControls';
import type { MatterField } from './cosmicWebBuild';
import { loadCosmicWeb } from './cosmicWebLoader';
import { diagnosticsFromUrl } from './diagnostics';
import { cameraDamping, frameDeadline, sceneNeedsFrames, shouldRenderFrame, type SceneFpsCap } from './framePacing';
import { createGalaxyLayer } from './galaxyLayer';
import { MILKY_WAY_INDEX } from './galaxyField';
import { createGpuFrameTimer } from './gpuTimer';
import { createLocalView } from './localView';
import { createMatterLayer, type MatterLayer, type PointLayer } from './matterLayer';
import { createMediumLayer, noiseTexture } from './mediumLayer';
import { tileableNoise } from './noise3d';
import { createPointerField } from './pointerField';
import { READING_BLOCKS, createPostProcess, type ReadingBlock, type ReadingState } from './postprocess';
import { createQualityController, effectiveFps, ladderFor, pixelRatioFor, startLevel } from './qualityTiers';
import { benchRequested, type SceneBench } from './sceneBench';
import { COPIES_DESKTOP, COPIES_MOBILE, DRIFT_SECONDS, FIELD_DESKTOP, FIELD_MOBILE, type VisualState } from './visualMap';

const BOX = 200; // Mpc/h
const NOISE_SIZE = 64;
const WIDE_FROM_PX = 900;
const WIDE_SHIFT = 0.1;
/** motion: glide of the observer, in box units per second. */
const DRIFT = new Vector3(0.00024, 0.00012, 0.00018);
/** motion: the abstract media are coarser than the web and need a faster glide. */
const MEDIUM_PACE = 12;
/** From the richest peak to the resting observer, in box units. */
const OBSERVER_OFFSET = new Vector3(0.17, 0.08, 0.14);
/** The view rests a little to the side of the peak. */
const LOOK_ASIDE = new Vector3(0.12, 0.05, 0);
/** motion: the drift slows to a stop over the last seconds before resting. */
const SETTLE_SECONDS = 3;

export type CosmicWebState = 'loading' | 'ready' | 'error';

export interface SceneOptions {
  /** Visual state at a control position u ∈ [0, 1]. */
  readonly stateAt: (u: number) => VisualState;
  readonly reducedMotion: boolean;
  readonly mobile: boolean;
  /** Frame-rate cap chosen by the visitor; null leaves it to the quality level. */
  readonly fpsCap?: SceneFpsCap | null;
  /** Full quality whatever the frame rate. */
  readonly lockQuality?: boolean;
  readonly fpsLabels: () => { fpsPaused: string; gpuUnavailable: string };
  readonly onFpsChange?: (cap: SceneFpsCap, automatic: boolean) => void;
  readonly onTargetScreenPos?: (pos: { x: number; y: number; visible: boolean }) => void;
  readonly onFocusChange?: (focused: boolean) => void;
  readonly onSceneClick?: () => void;
  readonly onWebStateChange?: (state: CosmicWebState) => void;
  /** The graphics context was lost, or is back. */
  readonly onContextChange?: (lost: boolean) => void;
}

export interface ParticleScene {
  readonly element: HTMLCanvasElement;
  /** Draw control position u. `moving`: time is on its way, more positions will follow. */
  show(u: number, moving: boolean): void;
  /** Where the interface has text, so that the image stays quiet behind it. */
  setReadingBlocks(blocks: readonly ReadingBlock[], visible: boolean): void;
  setFpsCap(fps: SceneFpsCap | 'auto'): void;
  /** Full quality whatever the frame rate, or resolution as the last thing to give way. */
  setQualityLock(locked: boolean): void;
  setImmersive(hidden: boolean): void;
  /** Follows prefers-reduced-motion while the page is open. */
  setReducedMotion(reduced: boolean): void;
  recenter(): void;
  zoomBy(factor: number): void;
  /** Toggle smooth camera zoom/focus on the current landmark; returns new focused state. */
  toggleTargetFocus(): boolean;
  dispose(): void;
  /** Capture hooks, only with ?bench in the URL. */
  readonly bench?: SceneBench | undefined;
}

const wrapUnit = (v: Vector3): Vector3 => v.set(v.x - Math.floor(v.x), v.y - Math.floor(v.y), v.z - Math.floor(v.z));

export function createParticleScene(options: SceneOptions): ParticleScene | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  const search = window.location.search;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  renderer.toneMapping = NoToneMapping;

  // --- Camera at rest: beside the richest peak, looking just past it.
  const camera = new PerspectiveCamera(DEFAULT_FOV, 1, 0.05, 400);
  const restObserver = new Vector3(0.5, 0.5, 0.5);
  const observer = restObserver.clone();
  /** How far the observer has moved through the abstract media. */
  const travelled = new Vector3();
  const lookDirection = OBSERVER_OFFSET.clone().normalize().negate().add(LOOK_ASIDE).normalize();
  const restOrientation = new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), lookDirection);
  const toRestFrame = restOrientation.clone().invert();

  // --- Layers.
  const scene = new Scene();
  const noise = noiseTexture(tileableNoise(NOISE_SIZE), tileableNoise(NOISE_SIZE, 11, [8], [1]), NOISE_SIZE);
  const medium = createMediumLayer(renderer, noise);
  scene.add(medium.group);
  const localView = createLocalView(noise, restOrientation, BOX);
  scene.add(localView.group);
  const post = createPostProcess(renderer, options.mobile ? 3 : 6);
  let matter: MatterLayer | null = null;
  let galaxies: PointLayer | null = null;
  let markedOrigin: Vector3 | null = null;
  const markedPsi = new Vector3();

  // --- Frame state.
  let reducedMotion = options.reducedMotion;
  let disposed = false;
  let contextLost = false;
  let immersive = false;
  let frameId = 0;
  let deadline = 0;
  let renderedAt = 0;
  let currentU = 0;
  let timeMoves = false;
  const readingTarget: ReadingState = { edges: new Float32Array(4 * READING_BLOCKS), strength: 0 };
  const reading: ReadingState = { edges: new Float32Array(4 * READING_BLOCKS), strength: 0 };
  /** The scene's own clock: advances only while it moves. */
  let clock = 0;
  let aliveUntil = 0;
  let projection = 1;
  let localWeight = 0;

  const pointer = createPointerField();
  const trail = Array.from({ length: pointer.trail(0).length }, () => new Vector4());
  const rig = createCameraRig({
    canvas,
    boxMpcH: BOX,
    orientation: camera.quaternion,
    onChange: () => wake(),
    onClick: () => options.onSceneClick?.(),
    onFocusChange: (focused) => options.onFocusChange?.(focused),
  });

  // --- Quality and measurement.
  const diagnostics = diagnosticsFromUrl(search);
  const benchMode = benchRequested(search);
  const pinned = benchMode || diagnostics.size > 0 || new URLSearchParams(search).has('tier');
  const ladder = ladderFor(options.mobile);
  const quality = createQualityController(ladder, startLevel(ladder, search), !pinned);
  if (options.lockQuality) quality.lockQuality(true);
  let fpsCap: SceneFpsCap | null = options.fpsCap ?? null;
  const fps = (): SceneFpsCap => effectiveFps(quality.level, fpsCap);
  const reportFps = (): void => options.onFpsChange?.(fps(), fpsCap === null);
  reportFps();
  const gpuTimer = createGpuFrameTimer(renderer.getContext() as WebGL2RenderingContext);
  const sampleOf = { start: 0, frames: 0, cpu: 0 };
  const overlay = createOverlay(renderer, new URLSearchParams(search).has('fps'));

  const scratch = { a: new Vector3(), b: new Vector3(), q: new Quaternion(), e: new Euler(0, 0, 0, 'YXZ') };

  function size(): { width: number; height: number } {
    return { width: canvas.clientWidth || window.innerWidth, height: canvas.clientHeight || window.innerHeight };
  }

  function updateProjection(): void {
    const { width, height } = size();
    camera.fov = rig.fov;
    camera.aspect = width / Math.max(1, height);
    // Shift the whole frustum equally for the web and the local system.
    const lift = immersive ? 0 : localWeight * 0.14;
    if (width >= WIDE_FROM_PX || lift > 0) {
      const shift = width >= WIDE_FROM_PX ? WIDE_SHIFT * (1 - 0.55 * localWeight) : 0;
      camera.setViewOffset(width, height, -shift * width, lift * height, width, height);
    } else {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
    projection = canvas.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
  }

  function resize(): void {
    const { width, height } = size();
    renderer.setPixelRatio(pixelRatioFor(quality.level, window.devicePixelRatio || 1));
    renderer.setSize(width, height, false);
    post.resize(canvas.width, canvas.height);
    matter?.resize(canvas.width, canvas.height);
    updateProjection();
    wake();
  }

  /** Places camera and observer for `state` at the scene's clock. */
  function placeCamera(state: VisualState): void {
    const weight = markedOrigin ? state.solarDisc + state.protoEarth : 0;
    if (camera.fov !== rig.fov || localWeight !== weight) {
      localWeight = weight;
      rig.local = weight;
      updateProjection();
    }
    scratch.e.set(rig.pitch + pointer.pitch, rig.yaw + pointer.yaw, 0, 'YXZ');
    camera.quaternion.copy(restOrientation).multiply(scratch.q.setFromEuler(scratch.e));
    travelled.copy(DRIFT).multiplyScalar(MEDIUM_PACE * clock).add(rig.pan);
    observer.copy(restObserver).addScaledVector(DRIFT, clock);
    if (markedOrigin) {
      scratch.a.copy(markedOrigin).addScaledVector(markedPsi, state.growthD);
      localView.update(state, clock, scratch.a, observer, rig.pan, camera.aspect, camera.quaternion, rig.fov, rig.yaw, rig.pitch);
    } else {
      observer.add(rig.pan);
    }
    wrapUnit(observer);
    camera.updateMatrixWorld();
  }

  function draw(state: VisualState, now: number): void {
    placeCamera(state);
    pointer.trail(now / 1000).forEach((mark, i) => {
      scratch.b.set(mark.x, mark.y, 0.5).unproject(camera).sub(camera.position).normalize();
      (trail[i] ??= new Vector4()).set(scratch.b.x, scratch.b.y, scratch.b.z, mark.strength);
    });
    medium.setTrail(trail);
    medium.update(state, camera, observer, travelled, clock, reducedMotion ? 0 : 1);
    matter?.update(state, observer, projection, camera);
    galaxies?.update(state, observer, projection, camera);
    medium.group.visible = !diagnostics.has('novolume');
    if (matter && diagnostics.has('nomatter')) matter.points.visible = false;
    if (galaxies && diagnostics.has('nogalaxies')) galaxies.points.visible = false;

    matter?.render(renderer, camera);
    renderer.setRenderTarget(post.scene);
    renderer.render(scene, camera);
    post.render(state, !diagnostics.has('nobloom'), reading);
  }

  /** Screen position of the marked galaxy, for its label. */
  function reportTarget(state: VisualState): void {
    if (!options.onTargetScreenPos || !markedOrigin) return;
    const { width, height } = size();
    const at = scratch.a.copy(localView.target).project(camera);
    const focal = 1 / radiansPerPixel(rig.fov, height);
    const offset = state.solarDisc * focal * 0.16 + state.protoEarth * localView.labelRadius(focal);
    const centre = (-at.y * 0.5 + 0.5) * height;
    options.onTargetScreenPos({
      x: (at.x * 0.5 + 0.5) * width,
      y: centre - offset,
      visible: at.z > 0 && at.z < 1 && Math.abs(at.x) <= 0.9 && Math.abs(at.y) <= 0.9 && state.galaxiesVisible > 0.05,
    });
  }

  function step(now: number): void {
    frameId = 0;
    if (disposed || document.hidden || contextLost) return;
    if (!shouldRenderFrame(now, deadline, fps())) {
      frameId = requestAnimationFrame(step);
      return;
    }
    const cpuStart = performance.now();
    deadline = frameDeadline(now, deadline, fps());
    const frameMs = renderedAt > 0 ? now - renderedAt : 1000 / 60;
    renderedAt = now;

    const seconds = now / 1000;
    const state = options.stateAt(currentU);
    rig.step(now, frameMs, reducedMotion);
    const settle = cameraDamping(frameMs, reducedMotion);
    reading.strength += (readingTarget.strength - reading.strength) * settle;
    readingTarget.edges.forEach((edge, i) => { reading.edges[i]! += (edge - reading.edges[i]!) * settle; });
    if (!reducedMotion) {
      // Clamped, so that a stalled tab does not make the scene jump.
      const dt = Math.min(frameMs / 1000, 0.1);
      pointer.step(dt);
      const busy = timeMoves || rig.moving;
      const rest = Math.min(1, Math.max(0, (aliveUntil - seconds) / SETTLE_SECONDS));
      clock += dt * (busy ? 1 : rest * rest * (3 - 2 * rest));
    }

    const measure = overlay.visible || (!pinned && sampleOf.frames % 4 === 0);
    if (measure) gpuTimer.begin();
    draw(state, now);
    if (measure) gpuTimer.end();
    reportTarget(state);
    sampleQuality(now, performance.now() - cpuStart);

    const moving = rig.moving || (!reducedMotion && pointer.busy(seconds));
    if (sceneNeedsFrames(timeMoves, readingMoves(), moving, !reducedMotion && seconds < aliveUntil)) {
      frameId = requestAnimationFrame(step);
    } else {
      overlay.write(`${options.fpsLabels().fpsPaused} · 0 fps`);
      restartSampling();
    }
  }

  const readingMoves = (): boolean =>
    Math.abs(readingTarget.strength - reading.strength) > 0.002 ||
    readingTarget.edges.some((edge, i) => Math.abs(edge - reading.edges[i]!) > 0.001);

  /** The first frame after a rest is not comparable, so it only starts the clock. */
  function sampleQuality(now: number, cpuMs: number): void {
    if (sampleOf.start === 0) {
      sampleOf.start = now;
      return;
    }
    sampleOf.frames++;
    sampleOf.cpu += cpuMs;
    const duration = now - sampleOf.start;
    if (duration < 500) return;
    const frames = sampleOf.frames;
    const gpuMs = gpuTimer.takeMean();
    if (quality.sample({ now, duration, frames, gpuMs, cpuMs: sampleOf.cpu / frames })) {
      resize();
      reportFps();
    }
    overlay.write(
      [
        `${Math.round((frames * 1000) / duration)} fps · ${(duration / frames).toFixed(1)} ms · ${
          gpuTimer.available ? (Number.isNaN(gpuMs) ? 'GPU …' : `GPU ${gpuMs.toFixed(1)} ms`) : options.fpsLabels().gpuUnavailable
        }`,
        `${canvas.width}×${canvas.height} px · ${quality.level.tier} · ${((matter?.drawn ?? 0) / 1e6).toFixed(2)} M`,
        ...[...diagnostics],
      ].join('\n'),
    );
    sampleOf.start = now;
    sampleOf.frames = 0;
    sampleOf.cpu = 0;
  }

  function restartSampling(): void {
    sampleOf.start = sampleOf.frames = sampleOf.cpu = 0;
    renderedAt = deadline = 0;
    quality.pause();
  }

  function schedule(): void {
    if (frameId === 0 && !document.hidden && !contextLost && !disposed && !benchMode) frameId = requestAnimationFrame(step);
  }
  /** Someone is here: draw, and stay alive for a while. */
  function wake(): void {
    aliveUntil = performance.now() / 1000 + DRIFT_SECONDS;
    schedule();
  }
  function halt(): void {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
    restartSampling();
  }

  /** Compiles every shader before its first use, which would otherwise stall a transition. */
  function warmUp(): void {
    // Programs depend on the target they draw to.
    renderer.setRenderTarget(post.scene);
    renderer.compile(scene, camera);
    renderer.setRenderTarget(null);
  }
  warmUp();

  // --- The cosmic web arrives from its worker in pieces.
  function addMatter(field: MatterField): void {
    const { galaxies: g } = field;
    const D = 1;
    restObserver
      .fromArray(g.topOrigin)
      .addScaledVector(scratch.a.fromArray(g.topPsi), D)
      .add(OBSERVER_OFFSET);
    wrapUnit(restObserver);
    markedOrigin = new Vector3().fromArray(g.origin, 3 * MILKY_WAY_INDEX);
    markedPsi.fromArray(g.psi, 3 * MILKY_WAY_INDEX);
    matter = createMatterLayer(field.particles, BOX, options.mobile ? COPIES_MOBILE : COPIES_DESKTOP);
    matter.resize(canvas.width, canvas.height);
    galaxies = createGalaxyLayer(g, BOX);
    scene.add(matter.points, galaxies.points);
    warmUp();
  }
  const abort = new AbortController();
  options.onWebStateChange?.('loading');
  const ready = loadCosmicWeb(
    {
      spectrum: {
        omegaM: PLANCK2018.omegaM,
        h: PLANCK2018.H0 / 100,
        omegaBh2: PLANCK2018.omegaBh2,
        TCMB0: PLANCK2018.TCMB0,
        ns: PLANCK2018.ns,
        sigma8: PLANCK2018.sigma8,
      },
      options: { n: options.mobile ? FIELD_MOBILE : FIELD_DESKTOP, boxMpcH: BOX, smoothingMpcH: 2.5, seed: 11 },
      dFirstStars: options.stateAt(0).dFirstStars,
    },
    {
      signal: abort.signal,
      onMatter: (field) => {
        addMatter(field);
        schedule();
      },
      onDensity: (density) => {
        medium.addDensity(density);
        schedule();
      },
    },
  ).then(
    () => options.onWebStateChange?.('ready'),
    (error: unknown) => {
      if (disposed) return;
      console.error('cosmic-timeline: cosmic web generation failed', error);
      options.onWebStateChange?.('error');
    },
  );

  // --- Page events.
  function onPointer(e: PointerEvent): void {
    if (reducedMotion || e.pointerType === 'touch') return;
    const { width, height } = size();
    pointer.move((2 * e.clientX) / width - 1, 1 - (2 * e.clientY) / height, performance.now() / 1000);
    wake();
  }
  const onLeave = (): void => pointer.release();
  const onLost = (e: Event): void => {
    e.preventDefault();
    contextLost = true;
    halt();
    options.onContextChange?.(true);
  };
  const onRestored = (): void => {
    contextLost = false;
    resize();
    options.onContextChange?.(false);
  };
  const onVisibility = (): void => {
    if (document.hidden) halt();
    else wake();
  };
  const onKey = (e: KeyboardEvent): void => {
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    if (e.shiftKey && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !typing && e.key.toLowerCase() === 'f') {
      overlay.toggle();
      wake();
    }
  };
  window.addEventListener('pointermove', onPointer);
  document.documentElement.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('keydown', onKey);
  window.addEventListener('resize', resize);
  resize();

  const bench: SceneBench | undefined = benchMode
    ? {
        ready,
        capture(u, seconds = 0, type = 'image/png', quality_ = 1) {
          clock = seconds;
          const state = options.stateAt(u);
          // Twice: the first pass settles the projection of the local views.
          placeCamera(state);
          rig.step(0, 0, true);
          resize();
          draw(state, 0);
          return canvas.toDataURL(type, quality_);
        },
      }
    : undefined;

  return {
    element: canvas,
    bench,
    show(u, moving) {
      currentU = u;
      timeMoves = moving;
      wake();
    },
    setReadingBlocks(blocks, visible) {
      const first = readingTarget.strength === 0 && reading.strength === 0;
      readingTarget.strength = visible ? 1 : 0;
      for (let i = 0; i < READING_BLOCKS; i++) {
        // A missing block hides far below the screen, where it reaches nothing.
        const { left, right, bottom, top } = blocks[i] ?? { left: 0, right: 0, bottom: -2, top: -2 };
        readingTarget.edges.set([left, right, bottom, top], 4 * i);
      }
      if (first) reading.edges.set(readingTarget.edges);
      wake();
    },
    recenter: () => rig.recenter(),
    zoomBy: (factor) => rig.zoomBy(factor),
    setImmersive(hidden) {
      immersive = hidden;
      updateProjection();
      wake();
    },
    setReducedMotion(reduced) {
      reducedMotion = reduced;
      if (reduced) pointer.release();
      wake();
    },
    setFpsCap(next) {
      fpsCap = next === 'auto' ? null : next;
      reportFps();
      restartSampling();
      wake();
    },
    setQualityLock(locked) {
      if (quality.lockQuality(locked)) {
        resize();
        reportFps();
      }
    },
    toggleTargetFocus() {
      if (rig.focused || !markedOrigin || localView.target.lengthSq() === 0) {
        rig.recenter();
        return false;
      }
      rig.focusOn(scratch.a.copy(localView.target).normalize().applyQuaternion(toRestFrame));
      return true;
    },
    dispose() {
      disposed = true;
      abort.abort();
      halt();
      rig.dispose();
      window.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', resize);
      overlay.dispose();
      localView.dispose();
      medium.dispose();
      matter?.dispose();
      galaxies?.dispose();
      noise.dispose();
      post.dispose();
      renderer.dispose();
    },
  };
}

/** Frame counter for measuring on real machines (?fps, or Shift+F). */
function createOverlay(renderer: WebGLRenderer, initiallyVisible: boolean) {
  const box = document.createElement('div');
  box.className = 'scene-fps';
  box.style.cssText =
    'position:fixed;top:12px;left:12px;padding:6px 9px;background:rgba(0,0,0,.82);color:#e8e6e1;font:11px/1.5 ui-monospace,monospace;z-index:9999;pointer-events:none;white-space:pre';
  box.hidden = !initiallyVisible;
  document.body.appendChild(box);
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const device = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return {
    get visible() { return !box.hidden; },
    toggle() { box.hidden = !box.hidden; },
    write(text: string) {
      if (!box.hidden) box.textContent = `${text}\n${device}`;
    },
    dispose() { box.remove(); },
  };
}
