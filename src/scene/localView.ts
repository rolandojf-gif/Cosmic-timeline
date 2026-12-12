// The solar system shares the web's camera-relative coordinates. Its radii
// are illustrative scene units, never physical sizes (licence localView).
import {
  DoubleSide, GLSL3, Group, Mesh, RingGeometry, ShaderMaterial, SphereGeometry,
  Vector3, type Data3DTexture, type Quaternion,
} from 'three';
import type { VisualState } from './visualMap';

export const PAN_REFERENCE = 46;
const DISC_RADIUS = 5;
const ORBIT_RADIUS = 0.63 * DISC_RADIUS;
const EARTH_RADIUS = 0.32;
const SOLAR_DISTANCE = 17;
const EARTH_DISTANCE = 2.45;

const vertexShader = /* glsl */ `
  out vec3 vLocal, vNormal, vEye;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vLocal = position;
    vNormal = mat3(modelMatrix) * normal;
    vEye = cameraPosition - world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const surfaceShader = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform float uOpacity;
  uniform vec3 uSunDir;
  in vec3 vLocal, vNormal, vEye;
  out vec4 result;
  float noiseAt(vec3 p) { return texture(uNoise, p).r; }
  void main() {
    vec3 n = normalize(vNormal);
    float facing = clamp(dot(n, normalize(vEye)), 0.0, 1.0);
    vec3 q = normalize(vLocal);
    float rock = noiseAt(q * 1.3) * 0.62 + noiseAt(q * 4.7) * 0.28 + noiseAt(q * 14.0) * 0.1;
    #ifdef YOUNG_SUN
      vec3 surface = vec3(5.2, 3.2, 1.4) * (0.6 + rock) * (0.5 + 0.5 * facing);
    #else
      float light = max(0.0, dot(n, uSunDir));
      float lava = smoothstep(0.57, 0.75, rock);
      float fissure = 1.0 - smoothstep(0.0, 0.035, abs(rock - 0.61));
      vec3 crust = mix(vec3(0.025,0.038,0.062), vec3(0.5,0.32,0.17), rock);
      vec3 surface = crust * (0.05 + light * 1.8);
      surface += vec3(1.8,0.26,0.026) * (lava + fissure * 0.65);
      surface += vec3(0.34,0.67,1.0) * pow(1.0 - facing, 3.0) * (0.35 + light);
    #endif
    result = vec4(surface, uOpacity);
  }
`;

const dustShader = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform float uOpacity, uAngle;
  in vec3 vLocal;
  out vec4 result;
  void main() {
    // Radial coordinates are in the inclined orbital plane. Perspective
    // and foreshortening come entirely from the shared camera.
    vec2 p = vLocal.xy;
    float r = length(p);
    float a = uAngle / (0.14 + r);
    vec2 flow = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
    float dust = texture(uNoise, vec3(flow * 2.3, 0.2)).r;
    float bands = sin(r * 86.0 + dust * 2.0) * 0.2 + sin(r * 41.0) * 0.3;
    float gas = (0.6 + bands) * (0.38 + dust) * (1.0 - smoothstep(0.5, 1.0, r));
    float path = min(abs(r - 0.38), min(abs(r - 0.63), abs(r - 0.86)));
    float orbit = 1.0 - smoothstep(0.0, max(0.002, fwidth(r)), path);
    vec3 gold = vec3(1.0, 0.53, 0.21);
    vec3 col = mix(gold, vec3(0.56,0.76,1.0), smoothstep(0.22,0.91,r));
    col *= 0.55 + gas + orbit + 0.012 / (r * r);
    result = vec4(col, clamp(gas + orbit * 0.6, 0.0, 1.0) * uOpacity);
  }
`;

// Identical nearest periodic image to fract(x - uCam + 0.5) - 0.5 in GLSL.
function relativePosition(out: Vector3, point: Vector3, observer: Vector3, box: number) {
  out.subVectors(point, observer);
  out.x -= Math.floor(out.x + 0.5);
  out.y -= Math.floor(out.y + 0.5);
  out.z -= Math.floor(out.z + 0.5);
  return out.multiplyScalar(box);
}

export function createLocalView(noise: Data3DTexture, orientation: Quaternion, box: number) {
  const group = new Group();
  group.visible = false;
  const opacity = { value: 0 };
  const sunDir = new Vector3();
  const sphere = new SphereGeometry(1, 64, 40);
  function body(radius: number, star: boolean) {
    const mesh = new Mesh(sphere, new ShaderMaterial({
      glslVersion: GLSL3, vertexShader, fragmentShader: surfaceShader,
      defines: star ? { YOUNG_SUN: 1 } : {},
      uniforms: { uNoise: { value: noise }, uOpacity: opacity, uSunDir: { value: sunDir } },
      transparent: true, depthTest: true, depthWrite: true,
    }));
    mesh.scale.setScalar(radius);
    mesh.renderOrder = 1;
    return mesh;
  }
  const sun = body(0.46, true);
  const earth = body(EARTH_RADIUS, false);
  // The orbit guide must pass behind the planet, never across its surface.
  earth.renderOrder = 3;
  const dust = new Mesh(new RingGeometry(0.1, 1, 128), new ShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader: dustShader,
    uniforms: { uNoise: { value: noise }, uOpacity: { value: 0 }, uAngle: { value: 0 } },
    side: DoubleSide, transparent: true, depthWrite: false, depthTest: true,
  }));
  dust.material.forceSinglePass = true;
  dust.renderOrder = 2;
  dust.scale.setScalar(DISC_RADIUS);
  dust.quaternion.copy(orientation);
  dust.rotateZ(-0.2);
  dust.rotateX(-1.18);
  group.add(sun, dust, earth);

  const offset = new Vector3();
  const inverse = orientation.clone();
  const viewPan = new Vector3();
  const target = new Vector3();
  const approach = new Vector3();
  const orbit = new Vector3();

  return {
    group, target, sun, earth, dust,
    // Move the observer through the same periodic volume as the galaxies.
    // Orbit a fixed world-space pivot. Bound the framing offset in fractions
    // of the frustum, including combined pan, zoom and rotation.
    update(state: Pick<VisualState, 'solarDisc' | 'protoEarth' | 'orbitPhase'>,
      seconds: number, anchor: Vector3, observer: Vector3, pan: Vector3, aspect: number,
      rotation = orientation, fov = 55, yaw = 0, pitch = 0) {
      const weight = state.solarDisc + state.protoEarth;
      group.visible = weight > 0.001;
      if (weight === 0) {
        observer.add(pan);
        relativePosition(target, anchor, observer, box);
        return;
      }
      const phase = state.orbitPhase;
      const angle = -0.65 + phase * 0.96;
      orbit.set(Math.cos(angle), Math.sin(angle), 0).multiplyScalar(ORBIT_RADIUS).applyQuaternion(dust.quaternion);
      earth.position.copy(orbit);
      earth.scale.setScalar(EARTH_RADIUS * (0.45 + 0.55 * phase));
      earth.quaternion.copy(orientation);
      earth.rotateY(seconds * 0.09 + phase * 0.8);
      sunDir.copy(orbit).normalize().negate();
      opacity.value = weight;
      dust.material.uniforms.uOpacity!.value = state.solarDisc + 0.42 * state.protoEarth;
      dust.material.uniforms.uAngle!.value = seconds * 0.08 + phase;
      dust.visible = group.visible;

      const distance = SOLAR_DISTANCE * Math.pow(EARTH_DISTANCE / SOLAR_DISTANCE, phase)
        * Math.max(1, 0.68 / aspect);
      const span = 2 * Math.tan(fov * Math.PI / 360);
      viewPan.copy(pan).applyQuaternion(inverse.copy(rotation).invert()).multiplyScalar(box / PAN_REFERENCE);
      // Allow the subject to follow short drags, then orbit around it.
      const x = Math.max(-0.12 * aspect, Math.min(0.12 * aspect, (viewPan.x - 0.8 * yaw) / span));
      const y = Math.max(-0.075, Math.min(0.075, (viewPan.y + 0.8 * pitch) / span));
      offset.set(x * span, y * span, 1).multiplyScalar(distance).applyQuaternion(rotation);
      relativePosition(approach, anchor, observer, box);
      approach.addScaledVector(orbit, phase).add(offset);
      observer.addScaledVector(approach, weight / box).addScaledVector(pan, 1 - weight);
      relativePosition(group.position, anchor, observer, box);
      target.copy(group.position).addScaledVector(orbit, phase * weight);
    },
    // Radius of the projected limb, in pixels, for the focus label.
    labelRadius(focalLength: number) {
      const radius = earth.scale.x;
      return focalLength * radius / Math.sqrt(Math.max(0.01, target.lengthSq() - radius * radius));
    },
    dispose() {
      sphere.dispose();
      sun.material.dispose();
      earth.material.dispose();
      dust.geometry.dispose();
      dust.material.dispose();
    },
  };
}
