// Galaxies at the density peaks (galaxyField.ts) as additive sprites.

import { AdditiveBlending, BufferAttribute, BufferGeometry, GLSL3, Points, ShaderMaterial, Vector3 } from 'three';
import { MILKY_WAY_INDEX, type GalaxyField } from './galaxyField';
import type { PointLayer } from './matterLayer';
import { GALAXIES_FRAGMENT, GALAXIES_VERTEX } from './shaders/galaxies';

export function createGalaxyLayer(field: GalaxyField, boxMpcH: number): PointLayer {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(field.origin, 3));
  geometry.setAttribute('aPsi', new BufferAttribute(field.psi, 3));
  geometry.setAttribute('aTraits', new BufferAttribute(field.traits, 4));
  const observerValue = new Vector3();
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    blending: AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    vertexShader: GALAXIES_VERTEX,
    fragmentShader: GALAXIES_FRAGMENT,
    uniforms: {
      uD: { value: 0 },
      uDFirst: { value: 1 },
      uBoost: { value: field.boost },
      uBox: { value: boxMpcH },
      uProj: { value: 1 },
      uVisible: { value: 0 },
      uMarked: { value: MILKY_WAY_INDEX },
      uCam: { value: observerValue },
    },
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return {
    points,
    update(state, observer, projection) {
      points.visible = state.galaxiesVisible > 0;
      if (!points.visible) return;
      material.uniforms.uDFirst!.value = state.dFirstStars;
      material.uniforms.uD!.value = state.growthD;
      material.uniforms.uProj!.value = projection;
      material.uniforms.uVisible!.value = state.galaxiesVisible;
      observerValue.copy(observer);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
