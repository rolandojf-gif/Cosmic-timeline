// The points of the cosmic web (matterParticles.ts) as one additive draw call.

import { AdditiveBlending, BufferAttribute, BufferGeometry, GLSL3, Points, ShaderMaterial, Vector3 } from 'three';
import { LAMBDA_SCALE, PSI_SCALE, type MatterParticles } from './matterParticles';
import { MATTER_FRAGMENT, MATTER_VERTEX } from './shaders/matter';
import type { VisualState } from './visualMap';

export interface PointLayer {
  readonly points: Points;
  /** `projection` is the focal length in drawing-buffer pixels. */
  update(state: VisualState, observer: Vector3, projection: number): void;
  dispose(): void;
}

export function createMatterLayer(particles: MatterParticles, boxMpcH: number): PointLayer {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(particles.psi, 3, true));
  geometry.setAttribute('aOrigin', new BufferAttribute(particles.origin, 4, true));
  geometry.setAttribute('aLambda', new BufferAttribute(particles.lambda, 3, true));
  const observerValue = new Vector3();
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    blending: AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    vertexShader: MATTER_VERTEX,
    fragmentShader: MATTER_FRAGMENT,
    uniforms: {
      uD: { value: 0 },
      uBox: { value: boxMpcH },
      uPsiScale: { value: PSI_SCALE },
      uLambdaScale: { value: LAMBDA_SCALE },
      uLevel: { value: 0 },
      uSoft: { value: 0 },
      uPower: { value: 1 },
      uProj: { value: 1 },
      uCam: { value: observerValue },
      uGasLow: { value: new Vector3() },
      uGasMid: { value: new Vector3() },
      uGasHigh: { value: new Vector3() },
    },
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  const u = material.uniforms;
  return {
    points,
    update(state, observer, projection) {
      points.visible = state.matterLevel > 0;
      if (!points.visible) return;
      u.uD!.value = state.growthD;
      u.uLevel!.value = state.matterLevel;
      u.uSoft!.value = state.matterSoft;
      u.uPower!.value = state.matterPower;
      u.uProj!.value = projection;
      observerValue.copy(observer);
      (u.uGasLow!.value as Vector3).fromArray(state.palette.low);
      (u.uGasMid!.value as Vector3).fromArray(state.palette.mid);
      (u.uGasHigh!.value as Vector3).fromArray(state.palette.high);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
