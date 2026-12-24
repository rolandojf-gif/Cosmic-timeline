// Scene target, bloom pyramid and final composite, drawn straight to the
// canvas. Replaces three's EffectComposer: fewer full-resolution passes and no
// float copy between them.

import {
  GLSL3,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector4,
  WebGLRenderTarget,
  type IUniform,
  type WebGLRenderer,
} from 'three';
import { SCREEN_VERTEX } from './shaders/common';
import { BLOOM_DOWN_FRAGMENT, BLOOM_PREFILTER_FRAGMENT, BLOOM_UP_FRAGMENT, COMPOSITE_FRAGMENT, AVERAGE_FRAGMENT } from './shaders/composite';
import type { VisualState } from './visualMap';

/**
 * grading: luminance (0 to 1, linear) that the light tends to behind the text.
 * Text at 0.87 has a contrast of at least 4.5:1 against 0.15 or less.
 */
export const READING_LUMINANCE = 0.066;

/** Most blocks of text that the image is quiet behind. */
export const READING_BLOCKS = 2;
/** Around a block, the limit fades out over this distance [heights of the screen]. */
const READING_FADE = 0.3;

/** A block of text, in fractions of the screen from its lower left corner. */
export interface ReadingBlock {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly top: number;
}

/** What the image yields to at this moment: numbers that can be eased one by one. */
export interface ReadingState {
  /** left, right, bottom and top of each block. */
  readonly edges: Float32Array;
  /** 0 with the interface hidden, 1 with it on screen. */
  strength: number;
}

const AVERAGE_WIDTH = 24;
const AVERAGE_HEIGHT = 14;

export interface PostProcess {
  /** Half-float target with depth that the scene is drawn into. */
  readonly scene: WebGLRenderTarget;
  resize(width: number, height: number): void;
  /** Reads `scene`, writes the canvas. */
  render(state: Pick<VisualState, 'bloomStrength' | 'bloomThreshold' | 'saturation' | 'vignette'>, bloom: boolean, reading: ReadingState): void;
  dispose(): void;
}

export function createPostProcess(renderer: WebGLRenderer, levels: number): PostProcess {
  const colour = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false } as const;
  const scene = new WebGLRenderTarget(1, 1, { ...colour, depthBuffer: true });
  const down = Array.from({ length: levels }, () => new WebGLRenderTarget(1, 1, colour));
  const up = Array.from({ length: levels - 1 }, () => new WebGLRenderTarget(1, 1, colour));

  const average = new WebGLRenderTarget(AVERAGE_WIDTH, AVERAGE_HEIGHT, colour);

  const pass = (fragmentShader: string, uniforms: Record<string, IUniform>): ShaderMaterial =>
    new ShaderMaterial({ glslVersion: GLSL3, defines: { READING_BLOCKS }, depthTest: false, depthWrite: false, vertexShader: SCREEN_VERTEX, fragmentShader, uniforms });
  const prefilter = pass(BLOOM_PREFILTER_FRAGMENT, { uSource: { value: null }, uTexel: { value: new Vector2() }, uThreshold: { value: 1 } });
  const shrink = pass(BLOOM_DOWN_FRAGMENT, { uSource: { value: null }, uTexel: { value: new Vector2() } });
  const grow = pass(BLOOM_UP_FRAGMENT, { uSource: { value: null }, uLarger: { value: null }, uTexel: { value: new Vector2() }, uSpread: { value: 0.78 } });
  const measure = pass(AVERAGE_FRAGMENT, { uSource: { value: scene.texture }, uCell: { value: new Vector2(1 / AVERAGE_WIDTH, 1 / AVERAGE_HEIGHT) } });
  const composite = pass(COMPOSITE_FRAGMENT, {
    uScene: { value: scene.texture },
    uBloom: { value: null },
    uBloomStrength: { value: 0 },
    uSaturation: { value: 1 },
    uVignette: { value: 0 },
    uText: { value: Array.from({ length: READING_BLOCKS }, () => new Vector4()) },
    uReading: { value: new Vector2(READING_FADE, 0) },
    uAspect: { value: 1 },
    uReadingLuminance: { value: READING_LUMINANCE },
    uAverage: { value: average.texture },
  });

  const plane = new PlaneGeometry(2, 2);
  const quad = new Mesh(plane, composite);
  quad.frustumCulled = false;
  const stage = new Scene();
  stage.add(quad);
  const flat = new OrthographicCamera();
  const draw = (material: ShaderMaterial, target: WebGLRenderTarget | null): void => {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(stage, flat);
  };
  const from = (material: ShaderMaterial, source: WebGLRenderTarget): void => {
    material.uniforms.uSource!.value = source.texture;
    (material.uniforms.uTexel!.value as Vector2).set(1 / source.width, 1 / source.height);
  };

  return {
    scene,
    resize(width, height) {
      scene.setSize(width, height);
      down.forEach((target, i) => {
        target.setSize(Math.max(1, width >> (i + 1)), Math.max(1, height >> (i + 1)));
        if (up[i]) up[i].setSize(target.width, target.height);
      });
    },
    render(state, bloom, reading) {
      const strength = bloom ? state.bloomStrength : 0;
      if (strength > 0) {
        from(prefilter, scene);
        prefilter.uniforms.uThreshold!.value = state.bloomThreshold;
        draw(prefilter, down[0]!);
        for (let i = 1; i < down.length; i++) {
          from(shrink, down[i - 1]!);
          draw(shrink, down[i]!);
        }
        let last = down.at(-1)!;
        for (let i = up.length - 1; i >= 0; i--) {
          from(grow, last);
          grow.uniforms.uLarger!.value = down[i]!.texture;
          draw(grow, up[i]!);
          last = up[i]!;
        }
        composite.uniforms.uBloom!.value = last.texture;
      }
      if (reading.strength > 0) draw(measure, average);
      composite.uniforms.uBloomStrength!.value = strength;
      composite.uniforms.uSaturation!.value = state.saturation;
      composite.uniforms.uVignette!.value = state.vignette;
      const aspect = scene.width / scene.height;
      composite.uniforms.uAspect!.value = aspect;
      (composite.uniforms.uReading!.value as Vector2).y = reading.strength;
      (composite.uniforms.uText!.value as Vector4[]).forEach((block, i) => {
        const [left, right, bottom, top] = reading.edges.subarray(4 * i, 4 * i + 4) as unknown as [number, number, number, number];
        block.set(((left + right) / 2) * aspect, (bottom + top) / 2, ((right - left) / 2) * aspect, (top - bottom) / 2);
      });
      draw(composite, null);
    },
    dispose() {
      for (const target of [scene, average, ...down, ...up]) target.dispose();
      for (const material of [prefilter, shrink, grow, measure, composite]) material.dispose();
      plane.dispose();
    },
  };
}
