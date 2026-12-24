// The particles of the cosmic web (particleField.ts) as two additive draw
// calls: points and halos. Both draw the same list of visible blocks, each
// block as one instance.
//
// Halos wider than HALO_BUFFER_FROM pixels are added up in a buffer of half the
// resolution: a sprite that smooth loses less than half a percent there, under
// one 8-bit level, and costs a quarter. Narrower ones are drawn at full size.

import {
  AdditiveBlending,
  BufferAttribute,
  Data3DTexture,
  DynamicDrawUsage,
  GLSL3,
  Group,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Points,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three';
import { BLOCK, visibleBlocks, type ParticleField } from './particleField';
import { FADE_TO, SCREEN_VERTEX } from './shaders/common';
import { HALO_EVERY, HALO_FRAGMENT, MATTER_FRAGMENT, MATTER_VERTEX } from './shaders/matter';
import type { VisualState } from './visualMap';

export interface PointLayer {
  readonly points: Group | Points;
  /** `projection` is the focal length in drawing-buffer pixels. */
  update(state: VisualState, observer: Vector3, projection: number, camera: PerspectiveCamera): void;
  dispose(): void;
}

export interface MatterLayer extends PointLayer {
  /** Particles sent to the GPU in the last frame, halos included. */
  readonly drawn: number;
  /** Drawing-buffer size, for the halo buffer. */
  resize(width: number, height: number): void;
  /** Draws the wide halos into their buffer; before the scene itself. */
  render(renderer: WebGLRenderer, camera: PerspectiveCamera): void;
}

/** Narrowest halo [px] that goes through the half-resolution buffer. */
export const HALO_BUFFER_FROM = 32;

/** Widest halo: 5 × 14 px at the reference focal length (shaders/matter.ts), as half an angle. */
const WIDEST_SPRITE = 35 / 1037;

function fieldTexture(data: Uint16Array<ArrayBuffer>, n: number): Data3DTexture {
  const texture = new Data3DTexture(data, n, n, n);
  texture.type = HalfFloatType;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

/** Cells of one block, once per particle in each: `keep` selects the ones that are drawn. */
function blockGeometry(copies: number, blocks: InstancedBufferAttribute, keep: (x: number, y: number, z: number) => boolean): InstancedBufferGeometry {
  const cells: number[] = [];
  for (let copy = 0; copy < copies; copy++)
    for (let z = 0; z < BLOCK; z++)
      for (let y = 0; y < BLOCK; y++) for (let x = 0; x < BLOCK; x++) if (keep(x, y, z)) cells.push(x, y, z, copy);
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('aCell', new BufferAttribute(new Uint8Array(cells), 4));
  geometry.setAttribute('aBlock', blocks);
  geometry.setDrawRange(0, cells.length / 4);
  return geometry;
}

/** `copies`: particles per cell of the field. */
export function createMatterLayer(field: ParticleField, boxMpcH: number, copies: number): MatterLayer {
  const blockCount = (field.n / BLOCK) ** 3;
  const list = new Uint8Array(4 * blockCount);
  const blocks = new InstancedBufferAttribute(list, 4);
  blocks.setUsage(DynamicDrawUsage);
  const psi = fieldTexture(field.psi, field.n);
  const lambda = fieldTexture(field.lambda, field.n);
  const observerValue = new Vector3();
  const shared = {
    uPsi: { value: psi },
    uLambda: { value: lambda },
    uCells: { value: field.n },
    uBox: { value: boxMpcH },
    uD: { value: 0 },
    uGain: { value: 0 },
    uYoung: { value: 0 },
    uSoft: { value: 0 },
    uProj: { value: 1 },
    uCam: { value: observerValue },
    uLow: { value: new Vector3() },
    uMid: { value: new Vector3() },
    uHigh: { value: new Vector3() },
    uThread: { value: new Vector3() },
  };
  const make = (halo: boolean): Points<InstancedBufferGeometry, ShaderMaterial> => {
    // One halo every HALO_EVERY particles of the first copy: x + 3y + 5z spreads them.
    const geometry = halo
      ? blockGeometry(1, blocks, (x, y, z) => (x + 3 * y + 5 * z) % HALO_EVERY === 0)
      : blockGeometry(copies, blocks, () => true);
    const material = new ShaderMaterial({
      glslVersion: GLSL3,
      defines: halo ? { HALO: 1 } : {},
      blending: AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      vertexShader: MATTER_VERTEX,
      fragmentShader: MATTER_FRAGMENT,
      uniforms: { ...shared, uLevel: { value: 0 }, uShare: { value: halo ? 1 : 1 / copies }, uBuffer: { value: 1 } },
    });
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    return points;
  };
  const halos = make(true);
  const cores = make(false);
  const group = new Group();
  const buffer = new WebGLRenderTarget(1, 1, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const spread = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      glslVersion: GLSL3,
      blending: AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      vertexShader: SCREEN_VERTEX,
      fragmentShader: HALO_FRAGMENT,
      uniforms: { uHalos: { value: buffer.texture } },
    }),
  );
  spread.frustumCulled = false;
  const aside = new Scene();
  group.add(halos, cores, spread);
  let buffered = false;

  const view = new Matrix4();
  const side = new Vector3();
  let drawn = 0;

  /** Inward normals of the four sides of the view, which all pass through the observer. */
  function sides(camera: PerspectiveCamera): [number, number, number][] {
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const e = view.elements;
    return [[0, 1], [0, -1], [1, 1], [1, -1]].map(([row, sign]) => {
      const at = (column: number): number => e[4 * column + 3]! + sign! * e[4 * column + row!]!;
      side.set(at(0), at(1), at(2)).normalize();
      return [side.x, side.y, side.z];
    });
  }

  return {
    points: group,
    get drawn() { return drawn; },
    update(state, observer, projection, camera) {
      group.visible = state.matterLevel > 0;
      drawn = 0;
      if (!group.visible) return;
      const count = visibleBlocks(field, state.growthD, [observer.x, observer.y, observer.z], sides(camera), FADE_TO, WIDEST_SPRITE, list);
      blocks.clearUpdateRanges();
      blocks.addUpdateRange(0, 4 * count);
      blocks.needsUpdate = true;
      for (const points of [halos, cores]) {
        points.geometry.instanceCount = count;
        drawn += count * points.geometry.drawRange.count;
      }
      cores.material.uniforms.uLevel!.value = state.matterLevel;
      halos.material.uniforms.uLevel!.value = state.matterLevel * state.haloLevel;
      // The narrowest halo at this instant, as in shaders/matter.ts.
      const narrowest = 5 * (2 + 3 * state.matterSoft) * Math.max(projection / 1037, 0.6);
      const wide = narrowest >= HALO_BUFFER_FROM;
      if (wide !== buffered) {
        buffered = wide;
        (buffered ? aside : group).add(halos);
        halos.material.uniforms.uBuffer!.value = buffered ? 0.5 : 1;
      }
      spread.visible = buffered;
      shared.uD.value = state.growthD;
      shared.uGain.value = state.matterGain;
      shared.uYoung.value = state.matterYoung;
      shared.uSoft.value = state.matterSoft;
      shared.uProj.value = projection;
      observerValue.copy(observer);
      shared.uLow.value.fromArray(state.matterPalette.low);
      shared.uMid.value.fromArray(state.matterPalette.mid);
      shared.uHigh.value.fromArray(state.matterPalette.high);
      shared.uThread.value.fromArray(state.matterPalette.thread);
    },
    resize(width, height) {
      buffer.setSize(Math.max(1, width >> 1), Math.max(1, height >> 1));
    },
    render(renderer, camera) {
      if (!group.visible || !buffered) return;
      renderer.setRenderTarget(buffer);
      renderer.clear();
      renderer.render(aside, camera);
    },
    dispose() {
      buffer.dispose();
      spread.geometry.dispose();
      spread.material.dispose();
      for (const points of [halos, cores]) {
        points.geometry.dispose();
        points.material.dispose();
      }
      psi.dispose();
      lambda.dispose();
    },
  };
}
