// The matter of the web: Zel'dovich particles as small additive points, and
// one in four cells also as a wide, faint halo, so that filaments read as
// continuous glowing gas.

import { BLOCK } from '../particleField';
import { FADE_FROM, FADE_TO } from './common';

/** One cell in this many also draws a halo, which carries the light of them all. */
export const HALO_EVERY = 4;

export const MATTER_VERTEX = /* glsl */ `
  uniform highp sampler3D uPsi, uLambda;
  uniform float uCells, uD, uBox, uLevel, uGain, uYoung, uSoft, uProj, uShare, uBuffer;
  uniform vec3 uCam;
  // Cell inside the block and which of its particles; block in the grid.
  in vec4 aCell;
  in vec4 aBlock;
  out float vBright;
  out float vDense;
  out float vThread;
  void main() {
    vec3 cell = aBlock.xyz * ${BLOCK}.0 + aCell.xyz;
    // Hash of the particle's number (PCG): a random place inside the cell, so
    // that the grid never shows.
    uint h = uint(cell.x + uCells * (cell.y + uCells * cell.z)) + uint(aCell.w) * 2097169u;
    h = h * 747796405u + 2891336453u;
    h = ((h >> ((h >> 28u) + 4u)) ^ h) * 277803737u;
    vec3 q = (cell + vec3(float(h & 1023u), float((h >> 10u) & 1023u), float((h >> 20u) & 1023u)) / 1023.0) / uCells;
    vec3 texel = q + 0.5 / uCells;
    vec3 x = q + uD * textureLod(uPsi, texel, 0.0).xyz;
    vec3 rel = (fract(x - uCam + 0.5) - 0.5) * uBox;
    // Density of the fluid element: 1 / Π (1 - D λ_i) (Zel'dovich 1970).
    vec3 l = uD * textureLod(uLambda, texel, 0.0).xyz;
    float rho = min(1.0 / max(abs((1.0 - l.x) * (1.0 - l.y) * (1.0 - l.z)), 0.03), 30.0);
    vDense = clamp(log(rho) / log(30.0), 0.0, 1.0);
    // Two collapsed axes make a filament (licence structure).
    vThread = smoothstep(0.35, 1.0, l.y) * smoothstep(0.05, 0.2, uD);
    // The young web has little contrast: it is spread out more (licence density).
    float shown = max(0.0, 1.0 + uGain * mix(1.0, 1.9, uYoung) * (rho - 1.0));
    shown = pow(min(shown, 14.0), mix(1.35, 2.2, uYoung));
    float r = length(rel);
    float fade = (1.0 - smoothstep(${FADE_FROM} * uBox, ${FADE_TO} * uBox, r)) * smoothstep(0.5, 4.0, r);
    vec4 mv = viewMatrix * vec4(rel, 1.0);
    // Sizes follow the resolution, so that a sharper screen shows the same web
    // with finer points, never a sparser one. A point carries the same light
    // whatever its size.
    float unit = max(uProj / 1037.0, 0.6);
    float near = uProj / max(-mv.z, 0.1);
#ifdef HALO
    float size = clamp((0.6 + 2.5 * uSoft) * near, (2.0 + 3.0 * uSoft) * unit, (4.0 + 10.0 * uSoft) * unit) * 5.0;
    // Drawn into a smaller buffer when it is wide enough (matterLayer.ts).
    float drawnSize = size * uBuffer;
    float light = ${HALO_EVERY}.0 * uShare * (1.0 + 1.6 * vThread) * mix(0.25, 1.15, max(vDense, vThread));
#else
    float size = clamp((0.32 + 0.3 * uSoft) * near, (1.4 - 0.1 * uSoft) * sqrt(unit), (2.4 - 0.4 * uSoft) * sqrt(unit));
    float light = 1.15 * uShare * (1.0 + 1.6 * vThread);
    // A spread of brightness, so that the points do not look stamped.
    float lot = float((h >> 5u) & 4095u) / 4095.0;
    light *= 0.5 + 4.5 * pow(lot, 8.0);
    // The particle at the heart of each halo is its source.
    if (aCell.w < 0.5 && mod(aCell.x + 3.0 * aCell.y + 5.0 * aCell.z, ${HALO_EVERY}.0) < 0.5) light *= 1.0 + 4.0 * (1.0 - uSoft);
#endif
    vBright = uLevel * fade * shown * light * 9.0 * unit * unit / (size * size);
#ifdef HALO
    gl_PointSize = drawnSize;
#else
    gl_PointSize = size;
#endif
    gl_Position = projectionMatrix * mv;
    // Points too faint to change the image never reach the rasteriser.
    if (vBright < 2e-4) gl_Position = vec4(4.0, 4.0, 4.0, 1.0);
  }
`;

export const MATTER_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uLow, uMid, uHigh, uThread;
  in float vBright;
  in float vDense;
  in float vThread;
  out vec4 fragColour;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c);
    if (r2 >= 0.25) discard;
    vec3 tint = mix(mix(uLow, uMid, smoothstep(0.0, 0.45, vDense)), uHigh, smoothstep(0.45, 1.0, vDense));
    tint = mix(tint, uThread, vThread * 0.45);
    fragColour = vec4(tint * vBright * exp(-r2 * 16.0) * (1.0 - smoothstep(0.16, 0.25, r2)), 1.0);
  }
`;

/** Brings the halos drawn in the smaller buffer into the scene. */
export const HALO_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uHalos;
  in vec2 vUv;
  out vec4 fragColour;
  void main() { fragColour = vec4(texture(uHalos, vUv).rgb, 1.0); }
`;
