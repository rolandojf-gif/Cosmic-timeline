// The media that fill the view (shaders/media.ts), one full-screen quad each.
// They are drawn straight into the scene at its full resolution, first the one
// that is leaving and over it, with its weight, the one that arrives.

import {
  CustomBlending,
  Data3DTexture,
  GLSL3,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoBlending,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  RepeatWrapping,
  RGFormat,
  ShaderMaterial,
  SrcAlphaFactor,
  SRGBColorSpace,
  Color,
  Vector3,
  Vector4,
  ZeroFactor,
  OneFactor,
  type IUniform,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three';
import type { Triple } from './blackbody';
import { DENSITY_PAIRS, exceededBy, phaseAt, type DensityPair } from './densityVolume';
import { TRAIL_LENGTH } from './pointerField';
import {
  FIRST_LIGHT_FRAGMENT,
  FOAM_FRAGMENT,
  GAS_FRAGMENT,
  IGNITION_FRAGMENT,
  MEDIUM_VERTEX,
  PLASMA_FRAGMENT,
  SHEETS_FRAGMENT,
} from './shaders/media';
import type { MediumId, VisualState } from './visualMap';

/** ionised fronts: a cold, pale blue (licence reionizationBubbles). */
const FRONT_COLOUR = new Vector3(0.10, 0.42, 0.75);

export interface MediumLayer {
  /** Full-screen quads for the main scene. */
  readonly group: Group;
  /** Uploads one pair of density phases. */
  addDensity(density: DensityPair): void;
  setTrail(directions: readonly Vector4[]): void;
  update(state: VisualState, camera: PerspectiveCamera, observer: Vector3, travelled: Vector3, seconds: number, stir: number): void;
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

export function createMediumLayer(renderer: WebGLRenderer, noise: Data3DTexture): MediumLayer {
  const empty = new Data3DTexture(new Uint8Array([85, 85]), 1, 1, 1);
  empty.format = RGFormat;
  empty.needsUpdate = true;
  const pairs: (DensityPair & { texture: Data3DTexture } | undefined)[] = new Array(DENSITY_PAIRS).fill(undefined);

  const shared = {
    uCamera: { value: null as unknown },
    uProjInv: { value: null as unknown },
    uNoise: { value: noise },
    uTime: { value: 0 },
    uTrail: { value: Array.from({ length: TRAIL_LENGTH }, () => new Vector4()) },
    uStir: { value: 0 },
  };
  const number = (): IUniform<number> => ({ value: 0 });
  const vector = (): IUniform<Vector3> => ({ value: new Vector3() });
  // The gas is where the matter is; the abstract media only need to slide past.
  const journey = { uOrigin: vector() };
  const own = {
    foam: { ...journey, uStretch: number() },
    sheets: { ...journey, uCalm: number() },
    ignition: { ...journey, uIgnite: number(), uFlash: number(), uGlow: vector() },
    plasma: { ...journey, uGlow: vector(), uConfined: number(), uCalm: number(), uSparks: number(), uLevel: number() },
    firstLight: { ...journey, uObserver: vector(), uFirst: { value: empty }, uHot: vector(), uCold: vector(), uFog: number(), uSky: number() },
    gas: {
      uOrigin: vector(),
      uDensity: { value: empty },
      uPhaseMix: number(),
      uLow: vector(),
      uMid: vector(),
      uHigh: vector(),
      uFar: vector(),
      uLevel: number(),
      uFloor: number(),
      uPower: number(),
      uOpacity: number(),
      uDetail: number(),
      uNeutral: number(),
      uIonisedAbove: { value: 1 },
      uFront: { value: FRONT_COLOUR },
    },
  };
  const fragments: Record<MediumId, string> = {
    foam: FOAM_FRAGMENT,
    sheets: SHEETS_FRAGMENT,
    ignition: IGNITION_FRAGMENT,
    plasma: PLASMA_FRAGMENT,
    firstLight: FIRST_LIGHT_FRAGMENT,
    gas: GAS_FRAGMENT,
  };

  const plane = new PlaneGeometry(2, 2);
  const group = new Group();
  const ids = Object.keys(fragments) as MediumId[];
  const media = ids.map((id, order) => {
    const weight = number();
    const material = new ShaderMaterial({
      glslVersion: GLSL3,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: CustomBlending,
      blendSrc: SrcAlphaFactor,
      blendDst: OneMinusSrcAlphaFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      vertexShader: MEDIUM_VERTEX,
      fragmentShader: fragments[id],
      uniforms: { ...shared, ...own[id], uWeight: weight },
    });
    const quad = new Mesh(plane, material);
    quad.frustumCulled = false;
    quad.renderOrder = order - ids.length;
    group.add(quad);
    return { id, weight, quad, material };
  });

  const colour = new Color();
  /** An sRGB hue as linear light. */
  const setHue = (into: IUniform<Vector3>, hue: Triple): void => {
    colour.setRGB(hue[0], hue[1], hue[2], SRGBColorSpace);
    into.value.set(colour.r, colour.g, colour.b);
  };

  return {
    group,
    addDensity(density) {
      const texture = densityTexture(density);
      // Upload now, not on the first frame that needs it.
      renderer.initTexture(texture);
      pairs[density.pair] = { ...density, texture };
    },
    setTrail(directions) {
      shared.uTrail.value.forEach((mark, i) => {
        if (directions[i]) mark.copy(directions[i]);
        else mark.set(0, 0, 0, 0);
      });
    },
    update(state, camera, observer, travelled, seconds, stir) {
      shared.uCamera.value = camera.matrixWorld;
      shared.uProjInv.value = camera.projectionMatrixInverse;
      journey.uOrigin.value.copy(travelled);
      own.gas.uOrigin.value.copy(observer);
      own.firstLight.uObserver.value.copy(observer);
      own.firstLight.uFirst.value = pairs[0]?.texture ?? empty;
      shared.uTime.value = seconds;
      shared.uStir.value = stir;

      const { pair, mix } = phaseAt(state.growthD);
      const phases = pairs[pair];
      let covered = false;
      for (const medium of media) {
        const weight = medium.id === 'gas' && !phases ? 0 : state.media[medium.id];
        medium.weight.value = weight;
        medium.quad.visible = weight > 0;
        // The first one shows alone: whatever its weight, there is nothing behind.
        medium.material.blending = covered ? CustomBlending : NoBlending;
        if (weight > 0) covered = true;
      }

      own.foam.uStretch.value = state.stretch;
      own.sheets.uCalm.value = state.sheetCalm;
      own.ignition.uIgnite.value = state.ignite;
      own.ignition.uFlash.value = state.flash;
      setHue(own.ignition.uGlow, state.colour);
      setHue(own.plasma.uGlow, state.colour);
      own.plasma.uConfined.value = state.confined;
      own.plasma.uCalm.value = state.calm;
      own.plasma.uSparks.value = state.sparks;
      own.plasma.uLevel.value = state.intensity;
      setHue(own.firstLight.uHot, state.cmbHot);
      setHue(own.firstLight.uCold, state.cmbCold);
      own.firstLight.uFog.value = state.fog;
      own.firstLight.uSky.value = state.cmbLevel;

      const gas = own.gas;
      gas.uDensity.value = phases?.texture ?? empty;
      gas.uPhaseMix.value = mix;
      gas.uLow.value.fromArray(state.gasPalette.low);
      gas.uMid.value.fromArray(state.gasPalette.mid);
      gas.uHigh.value.fromArray(state.gasPalette.high);
      gas.uFar.value.fromArray(state.gasPalette.far);
      gas.uLevel.value = state.gasLevel;
      gas.uFloor.value = state.gasFloor;
      gas.uPower.value = state.gasPower;
      gas.uOpacity.value = state.gasOpacity;
      gas.uDetail.value = state.gasDetail;
      gas.uNeutral.value = state.reionBubbles;
      if (phases) {
        const low = exceededBy(phases.quantiles[0], state.ionizedFraction);
        const high = exceededBy(phases.quantiles[1], state.ionizedFraction);
        gas.uIonisedAbove.value = low + (high - low) * mix;
      }
    },
    dispose() {
      for (const p of pairs) p?.texture.dispose();
      empty.dispose();
      for (const { material } of media) material.dispose();
      plane.dispose();
    },
  };
}

/**
 * Tileable noise as a 3D texture whose other channels are the same noise
 * shifted by whole texels, three independent values in one read, and `smooth`,
 * a rounder noise, in the last one.
 */
export function noiseTexture(bytes: Uint8Array, smooth: Uint8Array, size: number): Data3DTexture {
  const mask = size - 1;
  const at = (x: number, y: number, z: number): number => bytes[(x & mask) + size * ((y & mask) + size * (z & mask))]!;
  const shift = (share: number): number => Math.round(share * size);
  const packed = new Uint8Array(4 * bytes.length);
  let i = 0;
  for (let z = 0; z < size; z++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++, i += 4) {
        packed[i] = at(x, y, z);
        packed[i + 1] = at(x + shift(0.3125), y, z + shift(0.171875));
        packed[i + 2] = at(x, y + shift(0.53125), z + shift(0.703125));
        packed[i + 3] = smooth[i / 4]!;
      }
    }
  }
  const noise = new Data3DTexture(packed, size, size, size);
  noise.minFilter = noise.magFilter = LinearFilter;
  noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping;
  noise.needsUpdate = true;
  return noise;
}
