// The raymarched medium (shaders/volume.ts) at reduced resolution, and the
// quad that brings it into the scene.

import {
  Color,
  Data3DTexture,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  RGFormat,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three';
import type { Triple } from './blackbody';
import { DENSITY_PAIRS, exceededBy, phaseAt, type DensityPair } from './densityVolume';
import { TRAIL_LENGTH } from './pointerField';
import { SCREEN_VERTEX } from './shaders/common';
import { DEDITHER_FRAGMENT, UPSAMPLE_FRAGMENT, VOLUME_FRAGMENT, VOLUME_VERTEX } from './shaders/volume';
import type { VisualState } from './visualMap';

/** ionised fronts: a cold, pale blue (licence reionizationBubbles). */
const FRONT_COLOUR = new Vector3(0.2, 0.36, 0.48);

export interface VolumeLayer {
  /** Full-screen quad for the main scene. */
  readonly quad: Mesh;
  /** Uploads one pair of phases. */
  addDensity(density: DensityPair): void;
  /** True once every phase is on the GPU. */
  readonly complete: boolean;
  resize(width: number, height: number, divisor: number): void;
  setTrail(directions: readonly Vector4[]): void;
  update(state: VisualState, camera: PerspectiveCamera, observer: Vector3, seconds: number, stir: number): void;
  /** Draws the medium into its own target. */
  render(): void;
  dispose(): void;
}

function densityTexture(density: DensityPair): Data3DTexture {
  const texture = new Data3DTexture(density.data, density.n, density.n, density.n);
  texture.format = RGFormat;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

export function createVolumeLayer(renderer: WebGLRenderer, noise: Data3DTexture): VolumeLayer {
  const empty = new Data3DTexture(new Uint8Array([85, 85]), 1, 1, 1);
  empty.format = RGFormat;
  empty.needsUpdate = true;
  const pairs: (DensityPair & { texture: Data3DTexture } | undefined)[] = new Array(DENSITY_PAIRS).fill(undefined);
  let loaded = 0;

  const format = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false } as const;
  const raw = new WebGLRenderTarget(1, 1, format);
  const smooth = new WebGLRenderTarget(1, 1, format);

  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    depthTest: false,
    depthWrite: false,
    vertexShader: VOLUME_VERTEX,
    fragmentShader: VOLUME_FRAGMENT,
    uniforms: {
      uCamera: { value: null },
      uProjInv: { value: null },
      uDensity: { value: empty },
      uNoise: { value: noise },
      uOrigin: { value: new Vector3() },
      uTime: { value: 0 },
      uPhaseMix: { value: 0 },
      uGlow: { value: new Color() },
      uFog: { value: 1 },
      uGrain: { value: 0 },
      uGrainScale: { value: 0 },
      uShimmer: { value: 0 },
      uSpark: { value: 0 },
      uPatchHot: { value: new Color() },
      uPatchCold: { value: new Color() },
      uPatchLevel: { value: 0 },
      uHorizon: { value: 0 },
      uGasLow: { value: new Vector3() },
      uGasMid: { value: new Vector3() },
      uGasHigh: { value: new Vector3() },
      uGas: { value: 0 },
      uFloor: { value: 0 },
      uPower: { value: 1 },
      uOpacity: { value: 0 },
      uDetail: { value: 0 },
      uNeutral: { value: 0 },
      uIonisedAbove: { value: 1 },
      uFront: { value: FRONT_COLOUR },
      uTrail: { value: Array.from({ length: TRAIL_LENGTH }, () => new Vector4()) },
      uStir: { value: 0 },
    },
  });
  const plane = new PlaneGeometry(2, 2);
  const screen = new Mesh(plane, material);
  screen.frustumCulled = false;
  const stage = new Scene();
  stage.add(screen);
  const flat = new OrthographicCamera();

  const texel = { value: new Vector2() };
  const dedither = new ShaderMaterial({
    glslVersion: GLSL3,
    depthTest: false,
    depthWrite: false,
    vertexShader: SCREEN_VERTEX,
    fragmentShader: DEDITHER_FRAGMENT,
    uniforms: { uSource: { value: raw.texture }, uTexel: texel },
  });
  const upsample = new ShaderMaterial({
    glslVersion: GLSL3,
    depthTest: false,
    depthWrite: false,
    vertexShader: SCREEN_VERTEX,
    fragmentShader: UPSAMPLE_FRAGMENT,
    uniforms: { uVolume: { value: smooth.texture }, uTexel: texel },
  });
  const quad = new Mesh(plane, upsample);
  quad.frustumCulled = false;
  quad.renderOrder = -1;

  const u = material.uniforms;
  const setHue = (name: string, hue: Triple, gain = 1): void => {
    (u[name]!.value as Color).setRGB(hue[0], hue[1], hue[2], SRGBColorSpace).multiplyScalar(gain);
  };

  return {
    quad,
    get complete() { return loaded === DENSITY_PAIRS; },
    addDensity(density) {
      const texture = densityTexture(density);
      // Upload now, not on the first frame that needs it.
      renderer.initTexture(texture);
      pairs[density.pair] = { ...density, texture };
      loaded++;
    },
    resize(width, height, divisor) {
      const w = Math.max(1, Math.round(width / divisor));
      const h = Math.max(1, Math.round(height / divisor));
      raw.setSize(w, h);
      smooth.setSize(w, h);
      texel.value.set(1 / w, 1 / h);
    },
    setTrail(directions) {
      const trail = u.uTrail!.value as Vector4[];
      trail.forEach((mark, i) => {
        if (directions[i]) mark.copy(directions[i]);
        else mark.set(0, 0, 0, 0);
      });
    },
    update(state, camera, observer, seconds, stir) {
      u.uCamera!.value = camera.matrixWorld;
      u.uProjInv!.value = camera.projectionMatrixInverse;
      (u.uOrigin!.value as Vector3).copy(observer);
      u.uTime!.value = seconds;

      const { pair, mix } = phaseAt(state.growthD);
      const phases = pairs[pair];
      const ready = phases !== undefined;
      u.uDensity!.value = phases?.texture ?? empty;
      u.uPhaseMix!.value = mix;

      setHue('uGlow', state.colour, state.intensity);
      u.uFog!.value = state.haze;
      u.uGrain!.value = state.grain;
      u.uGrainScale!.value = state.grainScale;
      u.uShimmer!.value = state.shimmer;
      u.uSpark!.value = state.spark;
      setHue('uPatchHot', state.cmbHot);
      setHue('uPatchCold', state.cmbCold);
      u.uPatchLevel!.value = state.cmbLevel;
      u.uHorizon!.value = state.horizon;

      (u.uGasLow!.value as Vector3).fromArray(state.palette.low);
      (u.uGasMid!.value as Vector3).fromArray(state.palette.mid);
      (u.uGasHigh!.value as Vector3).fromArray(state.palette.high);
      u.uGas!.value = ready ? state.gasLevel : 0;
      u.uFloor!.value = state.gasFloor;
      u.uPower!.value = state.gasPower;
      u.uOpacity!.value = state.gasOpacity;
      u.uDetail!.value = state.gasDetail;
      u.uNeutral!.value = ready ? state.reionBubbles : 0;
      if (phases) {
        const low = exceededBy(phases.quantiles[0], state.ionizedFraction);
        const high = exceededBy(phases.quantiles[1], state.ionizedFraction);
        u.uIonisedAbove!.value = low + (high - low) * mix;
      }
      u.uStir!.value = stir;
    },
    render() {
      screen.material = material;
      renderer.setRenderTarget(raw);
      renderer.render(stage, flat);
      screen.material = dedither;
      renderer.setRenderTarget(smooth);
      renderer.render(stage, flat);
    },
    dispose() {
      for (const p of pairs) p?.texture.dispose();
      empty.dispose();
      raw.dispose();
      smooth.dispose();
      dedither.dispose();
      material.dispose();
      upsample.dispose();
      plane.dispose();
    },
  };
}

/** Tileable procedural noise as a 3D texture: fine in red, smooth in green. */
export function noiseTexture(fine: Uint8Array, smooth: Uint8Array, size: number): Data3DTexture {
  const bytes = new Uint8Array(2 * fine.length);
  for (let i = 0; i < fine.length; i++) {
    bytes[2 * i] = fine[i]!;
    bytes[2 * i + 1] = smooth[i]!;
  }
  const noise = new Data3DTexture(bytes, size, size, size);
  noise.format = RGFormat;
  noise.minFilter = noise.magFilter = LinearFilter;
  noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping;
  noise.needsUpdate = true;
  return noise;
}
