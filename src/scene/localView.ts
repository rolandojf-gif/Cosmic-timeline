// A magnified illustration inside the existing HDR scene. One bounded quad,
// no new textures or render targets, and no draw outside the two local stops.
import { GLSL3, Mesh, PlaneGeometry, ShaderMaterial, Vector2, type Data3DTexture } from 'three';
import type { VisualState } from './visualMap';

export function createLocalView(noise: Data3DTexture) {
  const centre = new Vector2();
  const extent = new Vector2();
  const weights = new Vector2();
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    transparent: true,
    premultipliedAlpha: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uNoise: { value: noise },
      uCentre: { value: centre },
      uExtent: { value: extent },
      uWeights: { value: weights },
      uAngle: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform vec2 uCentre, uExtent;
      out vec2 vPoint;
      void main() {
        vPoint = position.xy;
        gl_Position = vec4(uCentre + vPoint * uExtent, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp sampler3D;
      uniform sampler3D uNoise;
      uniform vec2 uWeights;
      uniform float uAngle;
      in vec2 vPoint;
      out vec4 result;

      float noiseAt(vec3 p) { return texture(uNoise, p).r; }
      vec4 planet(vec2 p) {
        float r = length(p);
        float edge = 1.0 - smoothstep(0.992, 1.008, r);
        vec3 normal = vec3(p, sqrt(max(0.0, 1.0 - dot(p,p))));
        float light = clamp(dot(normal, vec3(-0.74, 0.55, 0.38)), 0.0, 1.0);
        float rim = pow(1.0 - normal.z, 3.0);
        vec3 q = normal;
        float c = cos(uAngle), s = sin(uAngle);
        q.xz = mat2(c,s,-s,c) * q.xz;
        float rock = noiseAt(q * 1.3) * 0.62 + noiseAt(q * 4.7) * 0.28 + noiseAt(q * 14.0) * 0.1;
        float lava = smoothstep(0.57, 0.75, rock);
        float fissure = 1.0 - smoothstep(0.0, 0.035, abs(rock - 0.61));
        vec3 crust = mix(vec3(0.025,0.038,0.062), vec3(0.5,0.32,0.17), rock);
        vec3 surface = crust * (0.05 + light * 1.8);
        surface += vec3(1.8,0.26,0.026) * (lava + fissure * 0.65);
        surface += vec3(0.34,0.67,1.0) * rim * (0.35 + light);
        float air = exp(-24.0 * abs(r - 1.0)) * (0.15 + light);
        return vec4(surface * edge + vec3(0.16,0.54,1.0) * air, edge);
      }

      vec4 disc(vec2 p) {
        vec2 plane = mat2(0.965,-0.262,0.262,0.965) * p;
        plane.y *= 3.0;
        float r = length(plane);
        float star = length(p);
        float dust = noiseAt(vec3(plane * 2.3, uAngle));
        float bands = sin(r * 86.0 + dust * 2.0) * 0.2 + sin(r * 41.0) * 0.3;
        float gas = (0.6 + bands) * (0.38 + dust) * (1.0 - smoothstep(0.5, 1.0, r));
        float path = min(abs(r - 0.38), min(abs(r - 0.63), abs(r - 0.86)));
        float orbit = 1.0 - smoothstep(0.0, max(0.002, fwidth(r)), path);
        vec3 gold = vec3(1.0,0.53,0.21);
        vec3 col = gold * (0.008 / (0.001 + star * star)) * (1.0 - smoothstep(0.65, 1.0, star));
        col += vec3(4.0,3.8,2.4) * (1.0 - smoothstep(0.068, 0.08, star));
        col += mix(gold, vec3(0.56,0.76,1.0), smoothstep(0.22,0.91,r)) * (gas + orbit * 0.65);
        return vec4(col, clamp(gas + orbit * 0.4, 0.0, 1.0));
      }

      void main() {
        result = vec4(0.0);
        if (uWeights.x > 0.0) result += disc(vPoint) * uWeights.x;
        if (uWeights.y > 0.0) result += planet(vPoint * 1.85) * uWeights.y;
      }
    `,
  });
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.visible = false;
  return {
    mesh,
    layout(width: number, height: number, left: number, top: number, bottom: number) {
      const room = width - left;
      const radius = Math.max(0, Math.min(room * 0.32, (height - top - bottom) * 0.48));
      const x = room > 800 && top ? (left ? 0.67 : 0.34) : 0.5;
      centre.set(2 * (left + room * x) / width - 1, (bottom - top) / height);
      extent.set(2 * radius / width, 2 * radius / height);
    },
    update(state: VisualState, seconds: number) {
      mesh.visible = state.solarDisc + state.protoEarth > 0.001;
      weights.set(state.solarDisc, state.protoEarth);
      material.uniforms.uAngle!.value = seconds * 0.055;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
