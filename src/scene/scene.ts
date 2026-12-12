// The redesigned 5-regime scene: raymarched plasma background, Zel'dovich
// matter particles, peak galaxies, and ACES tone mapping with bloom and grading.
// Follows visualState() strictly for all visual properties. Pure WebGL/three.js.

import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferGeometry,
  Color,
  Data3DTexture,
  Euler,
  Float32BufferAttribute,
  GLSL3,
  HalfFloatType,
  Int16BufferAttribute,
  LinearFilter,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Quaternion,
  RedFormat,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { PLANCK2018 } from '../physics';
import type { CosmicWeb } from './cosmicWeb';
import { generateCosmicWeb } from './cosmicWebLoader';
import { dragAngles, radiansPerPixel, zoomFov } from './cameraControls';
import { createLocalView, PAN_REFERENCE } from './localView';
import { tileableNoise } from './noise3d';
import { createTween } from './tween';
import {
  cameraDamping,
  createAdaptivePacing,
  frameDeadline,
  sceneFpsCap,
  sceneNeedsFrames,
  shouldRenderFrame,
  type SceneFpsCap,
} from './framePacing';
import { diagnosticsFromUrl } from './diagnostics';
import { createGpuFrameTimer } from './gpuTimer';
import { drawnLayers, shouldDrawBackground } from './layerCulling';
import { optimisationsFromUrl, type OptimisationId } from './optimisations';
import { ProbePass, benchRequested, readCanvas, readFloatTarget, type BenchBuffer, type SceneBench } from './sceneBench';
import {
  BACKGROUND_FRAGMENT_SHADER,
  BACKGROUND_VERTEX_SHADER,
  GALAXIES_FRAGMENT_SHADER,
  GALAXIES_VERTEX_SHADER,
  GRADING_FRAGMENT_SHADER,
  GRADING_VERTEX_SHADER,
  MATTER_FRAGMENT_SHADER,
  MATTER_VERTEX_SHADER,
} from './sceneShaders';
import {
  PARTICLES_DESKTOP,
  PARTICLES_MOBILE,
  TRANSITION_SECONDS,
  type VisualState,
} from './visualMap';

const BOX = 200; // Mpc/h
const PSI_SCALE = 0.25; // |ψ| < 0.25 box
const LAMBDA_SCALE = 8;
const COLLAPSE = 1.686;
const WIDE_FROM_PX = 900;
const WIDE_SHIFT = 0.1;

export type CosmicWebState = 'loading' | 'ready' | 'error';

export interface SceneOptions {
  /** Visual state at a control position u ∈ [0, 1]. */
  readonly stateAt: (u: number) => VisualState;
  readonly reducedMotion: boolean;
  readonly mobile: boolean;
  readonly fpsCap?: SceneFpsCap;
  readonly fpsLabels: () => { fpsPaused: string; gpuUnavailable: string };
  readonly adaptive?: boolean;
  readonly onFpsChange?: (cap: SceneFpsCap, automatic: boolean) => void;
  readonly onTargetScreenPos?: (pos: { x: number; y: number; visible: boolean }) => void;
  readonly onFocusChange?: (focused: boolean) => void;
  readonly onSceneClick?: () => void;
  readonly onWebStateChange?: (state: CosmicWebState) => void;
}

export interface ParticleScene {
  readonly element: HTMLCanvasElement;
  /** Ease towards control position u (or jump with reduced motion / direct sync). */
  show(u: number, immediate?: boolean, playing?: boolean): void;
  /** Update the render frame-rate cap live without recreating WebGL resources. */
  setFpsCap(fps: SceneFpsCap | 'auto'): void;
  setImmersive(hidden: boolean): void;
  recenter(): void;
  /** Toggle smooth camera zoom/focus on the current landmark; returns new focused state. */
  toggleTargetFocus(): boolean;
  dispose(): void;
  /** Readback hooks, only with ?bench in the URL. */
  readonly bench?: SceneBench | undefined;
}

function buildMatterGeometry(web: CosmicWeb, n: number): BufferGeometry {
  let psi = web.psiInt16;
  let lambda = web.lambdaInt16;
  if (!psi || !lambda) {
    const n3 = n * n * n;
    psi = new Int16Array(3 * n3);
    lambda = new Int16Array(3 * n3);
    for (let i = 0; i < 3 * n3; i++) {
      psi[i] = Math.round(Math.max(-1, Math.min(1, web.displacement[i]! / PSI_SCALE)) * 32767);
      lambda[i] = Math.round(Math.max(-1, Math.min(1, web.eigenvalues[i]! / LAMBDA_SCALE)) * 32767);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Int16BufferAttribute(psi, 3, true));
  geometry.setAttribute('aLambda', new Int16BufferAttribute(lambda, 3, true));
  return geometry;
}

export function buildGalaxies(
  web: CosmicWeb,
  dFirstStars: number,
  n: number,
): {
  readonly geometry: BufferGeometry;
  readonly boost: number;
  readonly targetQ: Vector3;
  readonly targetPsi: Vector3;
} {
  const boost = COLLAPSE / (dFirstStars * web.peaks[Math.min(1500, web.peaks.length - 1)]!.delta);
  const PEAKS = Math.min(6000, web.peaks.length);
  const gal: number[] = [];
  const galAttr: number[] = [];
  let rng = 12345;
  const rand = (): number => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return rng / 4294967296;
  };
  for (let p = 0; p < PEAKS; p++) {
    const { index, delta } = web.peaks[p]!;
    const qx = ((index % n) + 0.5) / n;
    const qy = ((Math.floor(index / n) % n) + 0.5) / n;
    const qz = (Math.floor(index / (n * n)) + 0.5) / n;
    const members = p < 12 ? 70 : p < 60 ? 14 : 1;
    for (let m = 0; m < members; m++) {
      const spread = m === 0 ? 0 : (0.004 + 0.01 * rand()) * (p < 12 ? 1.0 : 0.6);
      const theta = 2 * Math.PI * rand();
      const phi = Math.acos(2 * rand() - 1);
      gal.push(
        qx + spread * Math.sin(phi) * Math.cos(theta),
        qy + spread * Math.sin(phi) * Math.sin(theta),
        qz + spread * Math.cos(phi),
      );
      galAttr.push(delta * (m === 0 ? 1 : 0.92 - 0.25 * rand()), m === 0 ? 0 : 1, rand(), index);
    }
  }
  const galCount = gal.length / 3;
  const galPsi = new Float32Array(3 * galCount);
  const galData = new Float32Array(4 * galCount);
  for (let g = 0; g < galCount; g++) {
    const index = galAttr[4 * g + 3]!;
    galPsi[3 * g] = web.displacement[3 * index]!;
    galPsi[3 * g + 1] = web.displacement[3 * index + 1]!;
    galPsi[3 * g + 2] = web.displacement[3 * index + 2]!;
    galData[4 * g] = galAttr[4 * g]!;
    galData[4 * g + 1] = galAttr[4 * g + 1]!;
    galData[4 * g + 2] = galAttr[4 * g + 2]!;
    galData[4 * g + 3] = rand();
  }
  // Designated Milky Way representative galaxy (member 2 of primary cluster).
  // Keep its exact 3D position (gal[6..8]), but render it as a bright, open
  // spiral disk rather than a cluster-member elliptical (vMember = 0, vKind < 0.62).
  const TARGET_GALAXY = 2;
  if (galCount > TARGET_GALAXY) {
    galData[4 * TARGET_GALAXY + 1] = 0;
    galData[4 * TARGET_GALAXY + 2] = 0.81;
    galData[4 * TARGET_GALAXY + 3] = 0.2;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(gal, 3));
  geometry.setAttribute('aPsi', new Float32BufferAttribute(galPsi, 3));
  geometry.setAttribute('aData', new Float32BufferAttribute(galData, 4));

  const targetQ = new Vector3(gal[6] ?? 0.5, gal[7] ?? 0.5, gal[8] ?? 0.5);
  const targetPsi = new Vector3(galPsi[6] ?? 0, galPsi[7] ?? 0, galPsi[8] ?? 0);

  return { geometry, boost, targetQ, targetPsi };
}

function setDefine(material: ShaderMaterial, name: string, on: boolean): void {
  if (on === (name in material.defines)) return;
  if (on) material.defines[name] = '';
  else delete material.defines[name];
  material.needsUpdate = true;
}

export function createParticleScene(options: SceneOptions): ParticleScene | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }

  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.mobile ? 1.5 : 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;

  const scene = new Scene();
  const camera = new PerspectiveCamera(55, 1, 0.05, 400);
  camera.position.set(0, 0, 0);

  const baseCamBox = new Vector3(0.5, 0.5, 0.5);
  const camBox = baseCamBox.clone();
  const toTop = new Vector3(-0.17, -0.08, -0.14).normalize();
  camera.lookAt(toTop.clone().add(new Vector3(0.12, 0.05, 0)));

  // Interactive camera controls (zoom & pan/orbit)
  const DEFAULT_FOV = 55;
  const FOCUS_FOV = 14;
  const FOCUS_MS = 1500;
  let focusMove: { start: number; yaw: number; pitch: number; fov: number } | null = null;
  let targetFov = DEFAULT_FOV;
  let currentFov = DEFAULT_FOV;
  let targetFocused = false;

  let targetYaw = 0;
  let currentYaw = 0;
  let targetPitch = 0;
  let currentPitch = 0;

  const targetPan = new Vector3(0, 0, 0);
  const currentPan = new Vector3(0, 0, 0);

  const baseLookDir = toTop.clone().add(new Vector3(0.12, 0.05, 0)).normalize();
  const baseLookQuat = new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), baseLookDir);
  const invBaseLookQuat = baseLookQuat.clone().invert();
  const rotEuler = new Euler(0, 0, 0, 'YXZ');
  const rotQuat = new Quaternion();
  // Preallocated scratch vectors to avoid per-frame / per-pointer allocations.
  const driftOffset = new Vector3();
  const targetWorld = new Vector3();
  const anchor = new Vector3();
  const focusLocalDir = new Vector3();
  const panRight = new Vector3();
  const panUp = new Vector3();

  // --- Background: 3D noise texture and raymarched plasma/CMB sky ---
  const noiseSize = 64;
  const noise = new Data3DTexture(tileableNoise(noiseSize), noiseSize, noiseSize, noiseSize);
  noise.format = RedFormat;
  noise.minFilter = noise.magFilter = LinearFilter;
  noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping;
  noise.needsUpdate = true;

  const bgUniforms = {
    uNoise: { value: noise },
    uCamera: { value: camera.matrixWorld },
    uProjInv: { value: camera.projectionMatrixInverse },
    uOrigin: { value: camBox.clone().multiplyScalar(4) },
    uTime: { value: 0 },
    uHaze: { value: 0 },
    uColour: { value: new Color(1, 1, 1) },
    uIntensity: { value: 1 },
    uCmbHot: { value: new Color(1, 1, 1) },
    uCmbCold: { value: new Color(1, 1, 1) },
    uCmbLevel: { value: 0 },
    uDarkVeil: { value: 0 },
    uThermalVeil: { value: 0 },
    uDarkProgress: { value: 0 },
    uCmbReveal: { value: 0 },
    uSigma: { value: 1 },
    uEmit: { value: 3 },
    uIonized: { value: 0 },
    uReion: { value: 0 },
  };

  const bgMaterial = new ShaderMaterial({
    glslVersion: GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms: bgUniforms,
    vertexShader: BACKGROUND_VERTEX_SHADER,
    fragmentShader: BACKGROUND_FRAGMENT_SHADER,
  });

  const background = new Mesh(new PlaneGeometry(2, 2), bgMaterial);
  background.frustumCulled = false;
  background.renderOrder = -1;
  scene.add(background);
  const localView = createLocalView(noise, baseLookQuat, BOX);
  scene.add(localView.group);
  let localWeight = 0;
  let immersive = false;

  // --- Post-processing Composer ---
  const composer = new EffectComposer(renderer);
  composer.renderTarget1.texture.type = HalfFloatType;
  composer.renderTarget2.texture.type = HalfFloatType;
  composer.addPass(new RenderPass(scene, camera));

  // ?bench: probes that copy the image after each pass (they draw nothing).
  const benchMode = benchRequested(window.location.search);
  const probes = benchMode
    ? { scene: new ProbePass(), postBloom: new ProbePass() }
    : null;
  if (probes) composer.addPass(probes.scene);

  let bloomPass: UnrealBloomPass | null = null;
  if (!options.mobile) {
    bloomPass = new UnrealBloomPass(new Vector2(innerWidth, innerHeight), 0.6, 0.5, 0.7);
    composer.addPass(bloomPass);
    if (probes) composer.addPass(probes.postBloom);
  }

  // Merged Output (ACES Filmic + sRGB OETF) and Grading (vignette, saturation,
  // grain) in a single final full-screen pass, avoiding an extra HalfFloat
  // read/write over the entire viewport each frame.
  const gradingPass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      toneMappingExposure: { value: renderer.toneMappingExposure },
      uSeed: { value: 0.37 },
      uSaturation: { value: 1.2 },
      uOpticalHorizon: { value: new Vector3(0, 0, 0) },
      uHorizonPhase: { value: 0 },
    },
    vertexShader: GRADING_VERTEX_SHADER,
    fragmentShader: GRADING_FRAGMENT_SHADER,
  });
  composer.addPass(gradingPass);

  // --- Matter & Galaxies: populated when Cosmic Web worker resolves ---
  let matterGeometry: BufferGeometry | null = null;
  let matterMaterial: ShaderMaterial | null = null;
  let haloMaterial: ShaderMaterial | null = null;
  let galaxiesGeometry: BufferGeometry | null = null;
  let galaxiesMaterial: ShaderMaterial | null = null;
  let matterPoints: Points | null = null;
  let haloPoints: Points | null = null;
  let galaxyPoints: Points | null = null;
  let targetQ: Vector3 | null = null;
  let targetPsi: Vector3 | null = null;

  const N = options.mobile ? 64 : 128;
  let resolveWebReady: () => void = () => {};
  const webReady = new Promise<void>((resolve) => {
    resolveWebReady = resolve;
  });

  const webAbort = new AbortController();
  options.onWebStateChange?.('loading');

  void generateCosmicWeb(
    {
      omegaM: PLANCK2018.omegaM,
      h: PLANCK2018.H0 / 100,
      omegaBh2: PLANCK2018.omegaBh2,
      TCMB0: PLANCK2018.TCMB0,
      ns: PLANCK2018.ns,
      sigma8: PLANCK2018.sigma8,
    },
    { n: N, boxMpcH: BOX, smoothingMpcH: 2.5, seed: 11 },
    { quantiseForScene: true, signal: webAbort.signal },
  ).then((web) => {
    if (disposed) return;

    const top = web.peaks[0];
    if (top) {
      const topX = ((top.index % N) + 0.5) / N + web.displacement[3 * top.index]!;
      const topY = ((Math.floor(top.index / N) % N) + 0.5) / N + web.displacement[3 * top.index + 1]!;
      const topZ = (Math.floor(top.index / (N * N)) + 0.5) / N + web.displacement[3 * top.index + 2]!;
      baseCamBox.set(topX + 0.17, topY + 0.08, topZ + 0.14);
      baseCamBox.set(
        baseCamBox.x - Math.floor(baseCamBox.x),
        baseCamBox.y - Math.floor(baseCamBox.y),
        baseCamBox.z - Math.floor(baseCamBox.z),
      );
      camBox.copy(baseCamBox);
      baseLookDir.copy(toTop).add(new Vector3(0.12, 0.05, 0)).normalize();
      baseLookQuat.setFromUnitVectors(new Vector3(0, 0, -1), baseLookDir);
      invBaseLookQuat.copy(baseLookQuat).invert();
    }

    matterGeometry = buildMatterGeometry(web, N);
    const height = canvas.clientHeight || window.innerHeight;
    const projScale = height / (2 * Math.tan((camera.fov * Math.PI) / 360));

    matterMaterial = new ShaderMaterial({
      glslVersion: GLSL3,
      blending: AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      uniforms: {
        uN: { value: N },
        uD: { value: 0 },
        uCam: { value: camBox },
        uBox: { value: BOX },
        uPsiScale: { value: PSI_SCALE },
        uLambdaScale: { value: LAMBDA_SCALE },
        uGas: { value: 0 },
        uGain: { value: 1 },
        uProj: { value: projScale },
        uPointScale: { value: 1 },
        uHalo: { value: 0 },
      },
      vertexShader: MATTER_VERTEX_SHADER,
      fragmentShader: MATTER_FRAGMENT_SHADER,
    });

    const matter = new Points(matterGeometry, matterMaterial);
    matter.frustumCulled = false;
    scene.add(matter);
    matterPoints = matter;

    haloMaterial = matterMaterial.clone();
    haloMaterial.uniforms.uHalo!.value = 0.6;
    const halo = new Points(matterGeometry, haloMaterial);
    halo.frustumCulled = false;
    scene.add(halo);
    haloPoints = halo;

    const firstState = options.stateAt(currentU);
    const { geometry: galGeom, boost, targetQ: tQ, targetPsi: tPsi } = buildGalaxies(web, firstState.dFirstStars, N);
    galaxiesGeometry = galGeom;
    targetQ = tQ;
    targetPsi = tPsi;

    applyOptimisations();

    galaxiesMaterial = new ShaderMaterial({
      glslVersion: GLSL3,
      blending: AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      uniforms: {
        uD: { value: 0 },
        uBoost: { value: boost },
        uCam: { value: camBox },
        uBox: { value: BOX },
        uProj: { value: projScale },
        uVisible: { value: 0 },
        uDFirst: { value: firstState.dFirstStars },
      },
      vertexShader: GALAXIES_VERTEX_SHADER,
      fragmentShader: GALAXIES_FRAGMENT_SHADER,
    });

    const galaxies = new Points(galaxiesGeometry, galaxiesMaterial);
    galaxies.frustumCulled = false;
    scene.add(galaxies);
    galaxyPoints = galaxies;

    applyOptimisations();
    scheduleFrame();
    options.onWebStateChange?.('ready');
    resolveWebReady();
  }).catch((error) => {
    if (!disposed) {
      console.error('cosmic-timeline: cosmic web generation failed', error);
      options.onWebStateChange?.('error');
    }
    resolveWebReady();
  });

  // --- Animation loop, tweens and camera drift ---
  const tween = createTween(0, TRANSITION_SECONDS);
  let currentU = 0;
  let isFirstJump = true;
  let disposed = false;
  let contextLost = false;
  let animFrameId = 0;
  let isRunning = false;
  let playbackActive = false;
  // Keep original scene quality: only limit how often composer.render() runs.
  let deadline = 0;
  // Exact optimisations (see optimisations.ts); ?oN=0 turns one off.
  const optimisationDefaults = optimisationsFromUrl(window.location.search);
  const optimisation = { ...optimisationDefaults };

  // Applies the optimisations that live in materials and geometry (o1 is
  // decided per frame in step()).
  function applyOptimisations(): void {
    for (const material of [matterMaterial, haloMaterial]) {
      if (!material) continue;
      setDefine(material, 'CULL_DARK_POINTS', optimisation.o2);
      setDefine(material, 'DISCARD_DARK_FRAGMENTS', optimisation.o4);
    }
    if (galaxiesMaterial) {
      setDefine(galaxiesMaterial, 'CULL_DARK_POINTS', optimisation.o2);
    }
    scheduleFrame();
  }
  let lastRenderedMs = 0;
  // Advance visual time only while playing, transitioning, or interacting.
  // This prevents camera/background animation from jumping after a long pause.
  let visualSeconds = 0;
  let lastMotionTimestamp = 0;

  // --- Development FPS counter (?fps in URL or press Shift+F) ---
  let fpsVisible = typeof location !== 'undefined' && new URLSearchParams(location.search).has('fps');
  const fpsEl = document.createElement('div');
  fpsEl.className = 'scene-fps';
  fpsEl.style.cssText =
    'position:fixed;bottom:12px;right:12px;padding:4px 8px;background:rgba(0,0,0,0.8);color:#4ade80;font:11px monospace;border-radius:4px;z-index:9999;pointer-events:none;letter-spacing:0.05em;border:1px solid rgba(255,255,255,0.1);';
  fpsEl.style.whiteSpace = 'pre';
  fpsEl.hidden = !fpsVisible;
  document.body.appendChild(fpsEl);
  // GPU time per frame (when the browser allows it) and what is being drawn,
  // so a measurement on another machine says which GPU and settings it is.
  const gpuTimer = createGpuFrameTimer(renderer.getContext() as WebGL2RenderingContext);
  const diagnostics = diagnosticsFromUrl(window.location.search);
  const canAdapt = !options.mobile && !diagnostics.size && !benchMode;
  const pacing = createAdaptivePacing(
    options.fpsCap ?? sceneFpsCap(window.location.search),
    !!options.adaptive && canAdapt,
  );
  options.onFpsChange?.(pacing.cap, pacing.automatic);
  const rendererName = (() => {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  })();

  let lastFpsTime = 0;
  let frameCount = 0;
  let callbacks = 0;
  let cpuTotal = 0;

  function onKeyDown(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.shiftKey && !e.repeat && e.key.toLowerCase() === 'f' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
      fpsVisible = !fpsVisible;
      fpsEl.hidden = !fpsVisible;
      if (fpsVisible) scheduleFrame();
    }
  }

  function updateProjection(): void {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    camera.fov = currentFov;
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

    const projScale = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    if (matterMaterial) matterMaterial.uniforms.uProj!.value = projScale;
    if (haloMaterial) haloMaterial.uniforms.uProj!.value = projScale;
    if (galaxiesMaterial) galaxiesMaterial.uniforms.uProj!.value = projScale;
  }

  function resize(): void {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    if (bloomPass) bloomPass.resolution.set(width, height);
    updateProjection();
    scheduleFrame();
  }

  function step(timestamp: number): void {
    animFrameId = 0;
    if (disposed || document.hidden || contextLost) {
      isRunning = false;
      return;
    }

    // requestAnimationFrame may tick at 60–144+ Hz; avoid sending the entire
    // 2.1M-particle + bloom + raymarch pipeline to the GPU on every callback.
    // We still request the next RAF so UI and camera input never wait on timers.
    if (lastFpsTime) callbacks++;
    if (!shouldRenderFrame(timestamp, deadline, pacing.cap)) {
      animFrameId = requestAnimationFrame(step);
      return;
    }
    const cpuStart = pacing.automatic ? performance.now() : 0;
    // Keep fractional refresh intervals at the initial desktop cap, too.
    // Leave the fixed mobile scheduler and the manual baseline unchanged.
    deadline = options.mobile || (pacing.cap === 30 && !pacing.automatic)
      ? timestamp : frameDeadline(timestamp, deadline, pacing.cap);
    const frameMs = lastRenderedMs > 0 ? timestamp - lastRenderedMs : 1000 / 60;
    lastRenderedMs = timestamp;

    const nowSec = timestamp / 1000;
    const isTransitioning = !tween.doneAt(nowSec);
    const u = options.reducedMotion ? currentU : Math.min(1, Math.max(0, tween.valueAt(nowSec)));
    const state = options.stateAt(u);

    // Smooth damping for interactive camera controls
    const damp = cameraDamping(frameMs, options.reducedMotion);
    currentPan.lerp(targetPan, damp);

    const prevFov = currentFov;
    if (focusMove) {
      const t = options.reducedMotion ? 1 : MathUtils.smoothstep(timestamp - focusMove.start, 0, FOCUS_MS);
      currentYaw = MathUtils.lerp(focusMove.yaw, targetYaw, t);
      currentPitch = MathUtils.lerp(focusMove.pitch, targetPitch, t);
      currentFov = MathUtils.lerp(focusMove.fov, targetFov, t);
      if (t === 1) focusMove = null;
    } else {
      currentYaw = MathUtils.lerp(currentYaw, targetYaw, damp);
      currentPitch = MathUtils.lerp(currentPitch, targetPitch, damp);
      currentFov = MathUtils.lerp(currentFov, targetFov, damp);
    }
    const weight = targetQ ? state.solarDisc + state.protoEarth : 0;
    if (weight > 0.99) {
      currentFov = zoomFov(currentFov, true);
      targetFov = zoomFov(targetFov, true);
    }
    if (currentFov !== prevFov || localWeight !== weight) {
      localWeight = weight;
      updateProjection();
    }

    const isInteracting =
      focusMove !== null ||
      pointers.size > 0 ||
      Math.abs(currentYaw - targetYaw) > 0.0001 ||
      Math.abs(currentPitch - targetPitch) > 0.0001 ||
      Math.abs(currentFov - targetFov) > 0.01 ||
      currentPan.distanceToSquared(targetPan) > 1e-6;

    const needsMotion = sceneNeedsFrames(playbackActive, isTransitioning, isInteracting);
    if (needsMotion && !options.reducedMotion) {
      if (lastMotionTimestamp > 0) {
        // Clamp any OS/browser scheduling stalls so playback does not jump.
        visualSeconds += Math.min((timestamp - lastMotionTimestamp) / 1000, 0.1);
      }
      lastMotionTimestamp = timestamp;
    } else {
      lastMotionTimestamp = 0;
    }

    // Apply interactive rotation: yaw around world Y, pitch around local X
    rotEuler.set(currentPitch, currentYaw, 0, 'YXZ');
    rotQuat.setFromEuler(rotEuler);
    camera.quaternion.copy(baseLookQuat).multiply(rotQuat);

    // Continuous subtle camera drift with parallax: steady forward glide through the periodic box
    if (!options.reducedMotion) {
      const driftSpeed = 0.0003;
      driftOffset.set(
        (visualSeconds * driftSpeed * 0.8) % 1,
        (visualSeconds * driftSpeed * 0.4) % 1,
        (visualSeconds * driftSpeed * 0.6) % 1,
      );
    }
    camBox.copy(baseCamBox).add(driftOffset);
    if (targetQ && targetPsi) {
      anchor.copy(targetQ).addScaledVector(targetPsi, state.growthD);
      localView.update(state, visualSeconds, anchor, camBox, currentPan, camera.aspect, camera.quaternion, currentFov, currentYaw, currentPitch);
    } else {
      camBox.add(currentPan);
    }
    camBox.set(camBox.x - Math.floor(camBox.x), camBox.y - Math.floor(camBox.y), camBox.z - Math.floor(camBox.z));

    camera.updateMatrixWorld();

    // Background uniforms
    bgMaterial.uniforms.uCamera!.value = camera.matrixWorld;
    bgMaterial.uniforms.uProjInv!.value = camera.projectionMatrixInverse;
    bgMaterial.uniforms.uOrigin!.value.copy(camBox).multiplyScalar(4);
    bgMaterial.uniforms.uTime!.value = visualSeconds;
    bgMaterial.uniforms.uHaze!.value = state.haze;
    (bgMaterial.uniforms.uColour!.value as Color).setRGB(
      state.colour[0],
      state.colour[1],
      state.colour[2],
      SRGBColorSpace,
    );
    bgMaterial.uniforms.uIntensity!.value = state.intensity;
    bgMaterial.uniforms.uEmit!.value = state.emit;
    (bgMaterial.uniforms.uCmbHot!.value as Color).setRGB(
      state.cmbHot[0],
      state.cmbHot[1],
      state.cmbHot[2],
      SRGBColorSpace,
    );
    (bgMaterial.uniforms.uCmbCold!.value as Color).setRGB(
      state.cmbCold[0],
      state.cmbCold[1],
      state.cmbCold[2],
      SRGBColorSpace,
    );
    bgMaterial.uniforms.uDarkVeil!.value = state.neutralVeil;
    bgMaterial.uniforms.uThermalVeil!.value = state.thermalVeil;
    bgMaterial.uniforms.uDarkProgress!.value = state.darkProgress;
    bgMaterial.uniforms.uCmbReveal!.value = state.cmbReveal;
    bgMaterial.uniforms.uCmbLevel!.value = state.cmbLevel;
    bgMaterial.uniforms.uIonized!.value = state.ionizedFraction;
    bgMaterial.uniforms.uReion!.value = state.reionBubbles;
    gradingPass.uniforms.uSaturation!.value = state.gradingSaturation;
    (gradingPass.uniforms.uOpticalHorizon!.value as Vector3).set(
      state.opticalPressure,
      state.clearingRelease,
      state.epistemicVeil,
    );
    gradingPass.uniforms.uHorizonPhase!.value = options.reducedMotion ? 0 : visualSeconds;

    // Matter uniforms
    if (matterMaterial && haloMaterial) {
      // Reduce glare from the dense host cluster behind the young Sun.
      const gas = state.gasLevel * (1 - 0.65 * state.solarDisc - 0.94 * state.protoEarth);
      matterMaterial.uniforms.uD!.value = state.growthD;
      matterMaterial.uniforms.uCam!.value.copy(camBox);
      matterMaterial.uniforms.uGas!.value = gas;
      matterMaterial.uniforms.uGain!.value = state.contrastGain;

      haloMaterial.uniforms.uD!.value = state.growthD;
      haloMaterial.uniforms.uCam!.value.copy(camBox);
      haloMaterial.uniforms.uGas!.value = gas;
      haloMaterial.uniforms.uGain!.value = state.contrastGain;
      haloMaterial.uniforms.uHalo!.value = state.halo;
    }

    // Galaxy uniforms
    if (galaxiesMaterial) {
      galaxiesMaterial.uniforms.uD!.value = state.growthD;
      galaxiesMaterial.uniforms.uCam!.value.copy(camBox);
      galaxiesMaterial.uniforms.uVisible!.value = state.galaxiesVisible * (1 - 0.9 * state.protoEarth);
    }

    const drawn = drawnLayers(state, optimisation.o1);
    background.visible = shouldDrawBackground(state, optimisation.o1);
    if (matterPoints) matterPoints.visible = drawn.matter && !diagnostics.has('nomatter');
    if (haloPoints) haloPoints.visible = drawn.matter && !diagnostics.has('nomatter') && !diagnostics.has('nohalo');
    if (galaxyPoints) galaxyPoints.visible = drawn.galaxies && !diagnostics.has('nogalaxies');
    if (bloomPass) bloomPass.enabled = !diagnostics.has('nobloom');

    // Bloom parameters
    if (bloomPass) {
      bloomPass.strength = state.bloomStrength;
      bloomPass.threshold = state.bloomThreshold;
    }

    const measure = fpsVisible || (pacing.automatic && frameCount % 4 === 0);
    if (measure) gpuTimer.begin();
    composer.render();
    if (measure) gpuTimer.end();

    // Target galaxy screen projection for local landmark callouts (Milky Way / Solar System / Earth)
    if (options.onTargetScreenPos && targetQ && targetPsi) {
      targetWorld.copy(localView.target).project(camera);
      const width = canvas.clientWidth || window.innerWidth;
      const height = canvas.clientHeight || window.innerHeight;
      const sx = (targetWorld.x * 0.5 + 0.5) * width;
      // Leave space for the milestone card above the object on narrow screens.
      const focal = 1 / radiansPerPixel(currentFov, height);
      const offset = state.solarDisc * focal * 0.16 + state.protoEarth * localView.labelRadius(focal);
      const centreY = (-targetWorld.y * 0.5 + 0.5) * height;
      const sy = width < WIDE_FROM_PX
        ? centreY + offset + localWeight * 56
        : centreY - offset;
      const inView =
        targetWorld.z > 0 &&
        targetWorld.z < 1 &&
        targetWorld.x >= -0.9 &&
        targetWorld.x <= 0.9 &&
        targetWorld.y >= -0.9 &&
        targetWorld.y <= 0.9;
      options.onTargetScreenPos({ x: sx, y: sy, visible: inView && state.galaxiesVisible > 0.05 });
    }

    // Exclude the first frame after idle. Share asynchronous GPU samples
    // between the diagnostics overlay and the controller.
    if (!lastFpsTime) lastFpsTime = timestamp;
    else {
      frameCount++;
      if (pacing.automatic) cpuTotal += performance.now() - cpuStart;
    }
    if (timestamp - lastFpsTime >= 500) {
      const gpuMs = fpsVisible || pacing.automatic ? gpuTimer.takeMean() : NaN;
      const previousCap = pacing.cap;
      if (pacing.sample(timestamp, timestamp - lastFpsTime, frameCount, gpuMs, cpuTotal / frameCount, callbacks) !== previousCap) {
        deadline = timestamp;
        options.onFpsChange?.(pacing.cap, true);
      }
      if (fpsVisible) {
        const fps = Math.round((frameCount * 1000) / (timestamp - lastFpsTime));
        const ms = ((timestamp - lastFpsTime) / frameCount).toFixed(1);
        const gpu = !gpuTimer.available ? options.fpsLabels().gpuUnavailable : Number.isNaN(gpuMs) ? 'GPU …' : `GPU ${gpuMs.toFixed(1)} ms`;
        const off = Object.entries(optimisation)
          .filter(([, on]) => !on)
          .map(([id]) => `${id}=0`);
        const extra = [...diagnostics, ...off];
        fpsEl.textContent =
          `${fps} fps · ${ms} ms · ${gpu}\n` +
          `${renderer.domElement.width}×${renderer.domElement.height} px · DPR ${renderer.getPixelRatio()}\n` +
          rendererName +
          (extra.length > 0 ? `\n${extra.join(' ')}` : '');
      }
      callbacks = cpuTotal = frameCount = 0;
      lastFpsTime = timestamp;
    }

    // Sleep completely when paused and settled. No redraw needed until a
    // new timeline position, a camera gesture, resize or cosmic-web load.
    if (sceneNeedsFrames(playbackActive, isTransitioning, isInteracting)) {
      animFrameId = requestAnimationFrame(step);
      isRunning = true;
    } else {
      isRunning = false;
      lastMotionTimestamp = 0;
      if (fpsVisible) fpsEl.textContent = options.fpsLabels().fpsPaused + ' · 0 fps';
      resetPacing();
    }
  }

  function resetPacing(): void {
    callbacks = cpuTotal = frameCount = lastFpsTime = lastRenderedMs = deadline = 0;
    pacing.pause();
  }

  function scheduleFrame(): void {
    if (!isRunning && !document.hidden && !contextLost && !disposed) {
      animFrameId = requestAnimationFrame(step);
      isRunning = true;
    }
  }

  function onContextLost(e: Event): void {
    e.preventDefault();
    contextLost = true;
    resetPacing();
    lastMotionTimestamp = 0;
    if (animFrameId) {
      cancelAnimationFrame(animFrameId);
      animFrameId = 0;
    }
    isRunning = false;
  }

  function onContextRestored(): void {
    contextLost = false;
    noise.needsUpdate = true;
    bgMaterial.needsUpdate = true;
    if (matterMaterial) matterMaterial.needsUpdate = true;
    if (haloMaterial) haloMaterial.needsUpdate = true;
    if (galaxiesMaterial) galaxiesMaterial.needsUpdate = true;
    resize();
    scheduleFrame();
  }

  function onVisibilityChange(): void {
    resetPacing();
    lastMotionTimestamp = 0;
    if (document.hidden) {
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = 0;
      }
      isRunning = false;
    } else {
      scheduleFrame();
    }
  }

  // --- Interactive camera gestures: drag look/pan & wheel zoom ---
  const pointers = new Map<number, { x: number; y: number }>();
  let prevPinchDist = 0;
  let clickCandidate: { x: number; y: number; time: number } | null = null;
  let didMovePointer = false;

  function onPointerDown(e: PointerEvent): void {
    if (e.button !== 0 && e.button !== 1 && e.button !== 2) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      canvas.setPointerCapture?.(e.pointerId);
      if (e.button === 0) {
        clickCandidate = { x: e.clientX, y: e.clientY, time: performance.now() };
        didMovePointer = false;
      }
    } else {
      clickCandidate = null;
      if (pointers.size === 2) {
        const [p1, p2] = Array.from(pointers.values());
        prevPinchDist = Math.hypot(p1!.x - p2!.x, p1!.y - p2!.y);
      }
    }
    scheduleFrame();
  }

  function onPointerMove(e: PointerEvent): void {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;

    if (clickCandidate) {
      const dist = Math.hypot(e.clientX - clickCandidate.x, e.clientY - clickCandidate.y);
      if (dist > 8) {
        didMovePointer = true;
      }
    }

    if (pointers.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;

      // Primary drag / Shift drag
      interruptFocus();
      if (e.shiftKey || (e.buttons & 2) !== 0) {
        // Lateral pan through periodic box space
        const panSpeed = radiansPerPixel(targetFov, canvas.clientHeight) * PAN_REFERENCE / BOX;
        panRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
        panUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
        targetPan.addScaledVector(panRight, -dx * panSpeed);
        targetPan.addScaledVector(panUp, dy * panSpeed);
        if (localWeight > 0.5) targetPan.clampLength(0, 0.05);
      } else {
        // Orbit / Look around
        const angles = dragAngles(targetYaw, targetPitch, dx, dy, targetFov, canvas.clientHeight, localWeight > 0.5);
        targetYaw = angles.yaw;
        targetPitch = angles.pitch;
      }
      scheduleFrame();
    } else if (pointers.size === 2) {
      prev.x = e.clientX;
      prev.y = e.clientY;
      const [p1, p2] = Array.from(pointers.values());
      const dist = Math.hypot(p1!.x - p2!.x, p1!.y - p2!.y);
      if (prevPinchDist > 0 && dist > 0) {
        interruptFocus();
        const factor = prevPinchDist / dist;
        targetFov = zoomFov(targetFov * factor, localWeight > 0.5);
        scheduleFrame();
      }
      prevPinchDist = dist;
    }
  }

  function onPointerUp(e: PointerEvent): void {
    if (clickCandidate && !didMovePointer && e.button === 0) {
      const elapsed = performance.now() - clickCandidate.time;
      if (elapsed < 500) {
        options.onSceneClick?.();
      }
    }
    clickCandidate = null;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) {
      prevPinchDist = 0;
    }
    scheduleFrame();
  }

  function interruptFocus(): void {
    if (!focusMove && !targetFocused) return;
    focusMove = null;
    targetFocused = false;
    targetYaw = currentYaw;
    targetPitch = currentPitch;
    targetFov = currentFov;
    options.onFocusChange?.(false);
  }

  function startFocusMove(): void {
    targetYaw += Math.round((currentYaw - targetYaw) / (2 * Math.PI)) * 2 * Math.PI;
    focusMove = { start: performance.now(), yaw: currentYaw, pitch: currentPitch, fov: currentFov };
    scheduleFrame();
  }

  function onWheel(e: WheelEvent): void {
    interruptFocus();
    e.preventDefault();
    const zoomFactor = Math.exp(e.deltaY * 0.0018);
    targetFov = zoomFov(targetFov * zoomFactor, localWeight > 0.5);
    scheduleFrame();
  }

  function recenter(): void {
    // Re-selecting a stop and double-clicking share the same eased return.
    interruptFocus();
    targetFov = DEFAULT_FOV;
    targetYaw = 0;
    targetPitch = 0;
    targetPan.set(0, 0, 0);
    scheduleFrame();
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('dblclick', recenter);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVisibilityChange);
  resize();

  // A bench capture is an ordinary paused frame: same step(), same composer.
  let benchClock = 0;
  const bench: SceneBench | undefined = probes
    ? {
        ready: webReady,
        setOptimisation(id: OptimisationId, on: boolean | null): void {
          optimisation[id] = on ?? optimisationDefaults[id];
          applyOptimisations();
        },
        capture(u: number): Record<string, BenchBuffer> {
          if (animFrameId) {
            cancelAnimationFrame(animFrameId);
            animFrameId = 0;
          }
          isRunning = false;
          currentU = u;
          playbackActive = false;
          isFirstJump = false;
          tween.jump(u);
          visualSeconds = 0;
          lastMotionTimestamp = 0;
          benchClock = Math.max(benchClock, lastRenderedMs, performance.now()) + 1000;
          for (const probe of Object.values(probes)) {
            probe.captured = null;
            probe.armed = true;
          }
          step(benchClock);
          const out: Record<string, BenchBuffer> = {};
          for (const [name, probe] of Object.entries(probes)) {
            probe.armed = false;
            if (probe.captured) out[name] = probe.captured;
          }
          out.canvas = readCanvas(renderer);
          if (bloomPass) {
            out.bright = readFloatTarget(renderer, bloomPass.renderTargetBright);
            out.bloom = readFloatTarget(renderer, bloomPass.renderTargetsHorizontal[0]!);
          }
          renderer.setRenderTarget(null);
          return out;
        },
      }
    : undefined;

  return {
    element: canvas,
    bench,
    show(u: number, immediate?: boolean, playing = false) {
      currentU = u;
      playbackActive = playing;
      const nowSec = performance.now() / 1000;
      if (options.reducedMotion || isFirstJump || immediate) {
        tween.jump(u);
        isFirstJump = false;
      } else {
        tween.retarget(u, nowSec);
      }
      scheduleFrame();
    },
    recenter,
    setImmersive(hidden) {
      immersive = hidden;
      if (localWeight > 0) {
        updateProjection();
        scheduleFrame();
      }
    },
    setFpsCap(nextCap) {
      pacing.select(nextCap === 'auto' && !canAdapt ? 30 : nextCap);
      options.onFpsChange?.(pacing.cap, pacing.automatic);
      resetPacing();
      scheduleFrame();
    },
    toggleTargetFocus(): boolean {
      if (targetFocused || !targetQ || !targetPsi) {
        recenter();
        return false;
      }
      if (localWeight > 0.5) {
        recenter();
        targetFov = 40;
        targetFocused = true;
        return true;
      }
      if (localView.target.lengthSq() === 0) return false;
      focusLocalDir.copy(localView.target).normalize().applyQuaternion(invBaseLookQuat);
      const maxPitch = (80 * Math.PI) / 180;
      targetPitch = Math.max(-maxPitch, Math.min(maxPitch, Math.asin(MathUtils.clamp(focusLocalDir.y, -1, 1))));
      targetYaw = Math.atan2(-focusLocalDir.x, -focusLocalDir.z);
      targetFov = FOCUS_FOV;
      targetFocused = true;
      startFocusMove();
      return true;
    },
    dispose() {
      disposed = true;
      webAbort.abort();
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = 0;
      }
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('dblclick', recenter);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      fpsEl.remove();

      localView.dispose();
      noise.dispose();
      bgMaterial.dispose();
      background.geometry.dispose();

      matterGeometry?.dispose();
      matterMaterial?.dispose();
      haloMaterial?.dispose();
      galaxiesGeometry?.dispose();
      galaxiesMaterial?.dispose();

      composer.dispose();
      renderer.dispose();
    },
  };
}
