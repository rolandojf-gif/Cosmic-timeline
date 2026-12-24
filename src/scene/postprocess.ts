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
  WebGLRenderTarget,
  type IUniform,
  type WebGLRenderer,
} from 'three';
import { SCREEN_VERTEX } from './shaders/common';
import { BLOOM_DOWN_FRAGMENT, BLOOM_PREFILTER_FRAGMENT, BLOOM_UP_FRAGMENT, COMPOSITE_FRAGMENT } from './shaders/composite';
import type { VisualState } from './visualMap';

export interface PostProcess {
  /** Half-float target with depth that the scene is drawn into. */
  readonly scene: WebGLRenderTarget;
  resize(width: number, height: number): void;
  /** Reads `scene`, writes the canvas. */
  render(state: Pick<VisualState, 'bloomStrength' | 'bloomThreshold' | 'saturation' | 'vignette'>, bloom: boolean): void;
  dispose(): void;
}

export function createPostProcess(renderer: WebGLRenderer, levels: number): PostProcess {
  const colour = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false } as const;
  const scene = new WebGLRenderTarget(1, 1, { ...colour, depthBuffer: true });
  const down = Array.from({ length: levels }, () => new WebGLRenderTarget(1, 1, colour));
  const up = Array.from({ length: levels - 1 }, () => new WebGLRenderTarget(1, 1, colour));

  const pass = (fragmentShader: string, uniforms: Record<string, IUniform>): ShaderMaterial =>
    new ShaderMaterial({ glslVersion: GLSL3, depthTest: false, depthWrite: false, vertexShader: SCREEN_VERTEX, fragmentShader, uniforms });
  const prefilter = pass(BLOOM_PREFILTER_FRAGMENT, { uSource: { value: null }, uTexel: { value: new Vector2() }, uThreshold: { value: 1 } });
  const shrink = pass(BLOOM_DOWN_FRAGMENT, { uSource: { value: null }, uTexel: { value: new Vector2() } });
  const grow = pass(BLOOM_UP_FRAGMENT, { uSource: { value: null }, uLarger: { value: null }, uTexel: { value: new Vector2() }, uSpread: { value: 0.62 } });
  const composite = pass(COMPOSITE_FRAGMENT, {
    uScene: { value: scene.texture },
    uBloom: { value: null },
    uBloomStrength: { value: 0 },
    uSaturation: { value: 1 },
    uVignette: { value: 0 },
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
    render(state, bloom) {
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
      composite.uniforms.uBloomStrength!.value = strength;
      composite.uniforms.uSaturation!.value = state.saturation;
      composite.uniforms.uVignette!.value = state.vignette;
      draw(composite, null);
    },
    dispose() {
      for (const target of [scene, ...down, ...up]) target.dispose();
      for (const material of [prefilter, shrink, grow, composite]) material.dispose();
      plane.dispose();
    },
  };
}
