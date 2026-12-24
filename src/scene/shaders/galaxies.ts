// Galaxies as procedural sprites at the density peaks (licences `peaks` and
// `galaxySize`): a blue-white point when the first stars light up, later an
// inclined spiral or an elliptical.

import { FADE_FROM, FADE_TO } from './common';

export const GALAXIES_VERTEX = /* glsl */ `
  uniform float uD, uBoost, uBox, uProj, uVisible, uMarked, uDFirst;
  uniform vec3 uCam;
  in vec3 aPsi;
  in vec4 aTraits;
  out float vAge;
  out float vSeed;
  out float vKind;
  out float vMember;
  out float vFade;
  out vec2 vRot;
  out float vIncl;
  out float vYoung;
  void main() {
    // ln(D δ / δ_c): zero when the peak collapses.
    vAge = log(max(uD * aTraits.x * uBoost / 1.686, 1e-6));
    vMember = aTraits.y;
    vSeed = aTraits.z;
    vKind = aTraits.w;
    float a = vSeed * 6.2831;
    vRot = vec2(cos(a), sin(a));
    vIncl = mix(0.25, 1.0, fract(vSeed * 7.13));
    // Around the first stars every source is one of them, however early it lit up.
    vYoung = max(1.0 - smoothstep(0.3, 1.2, vAge), 1.0 - smoothstep(1.4, 2.6, uD / uDFirst));
    vec3 rel = (fract(position + uD * aPsi - uCam + 0.5) - 0.5) * uBox;
    vec4 mv = viewMatrix * vec4(rel, 1.0);
    float r = length(rel);
    // Each peak brightens gradually after its own collapse.
    float lit = smoothstep(0.0, 0.12, vAge);
    // Members of groups and clusters gather some time after their peak.
    if (vMember > 0.5) lit *= smoothstep(1.4, 2.4, vAge);
    vFade = (1.0 - smoothstep(${FADE_FROM} * uBox, ${FADE_TO} * uBox, r)) * uVisible * lit;
    float size = mix(0.9 + 2.2 * vSeed * vSeed, 0.55 + 1.1 * vSeed, 1.0 - vYoung);
    if (vMember > 0.5) size *= 0.6;
    if (gl_VertexID == int(uMarked)) {
      size *= mix(1.0, 3.0, 1.0 - vYoung);
      vIncl = 0.62;
    }
    gl_PointSize = clamp(size * uProj / max(-mv.z, 0.1), 2.0, 120.0 * max(uProj / 1037.0, 1.0));
    gl_Position = projectionMatrix * mv;
    if (vFade == 0.0) gl_Position = vec4(4.0, 4.0, 4.0, 1.0);
  }
`;

export const GALAXIES_FRAGMENT = /* glsl */ `
  precision highp float;
  in float vAge;
  in float vSeed;
  in float vKind;
  in float vMember;
  in float vFade;
  in vec2 vRot;
  in float vIncl;
  in float vYoung;
  out vec4 fragColour;
  void main() {
    vec2 c = (gl_PointCoord - 0.5) * 2.0;
    if (dot(c, c) > 1.0) discard;
    // First stars: a small hot point, round whatever its later inclination.
    float d2 = dot(c, c);
    vec3 young = vec3(0.42, 0.66, 1.0) * (exp(-d2 * 160.0) * 60.0 + exp(-d2 * 24.0) * 2.4 + exp(-sqrt(d2) * 5.0) * 0.5) * (1.0 - smoothstep(0.75, 1.0, d2));
    vec2 p = vec2(vRot.x * c.x + vRot.y * c.y, -vRot.y * c.x + vRot.x * c.y);
    p.y /= vIncl;
    float r2 = dot(p, p);
    float r = sqrt(r2);
    float bulge = exp(-r2 * 60.0);
    float body;
    vec3 tint;
    if (vKind < 0.62 && vMember < 0.5) {
      float theta = atan(p.y, p.x);
      float arms = 0.5 + 0.5 * cos(2.0 * (theta - log(r + 0.02) * 3.2) + vSeed * 9.0);
      body = exp(-r * 4.5) * (0.35 + 0.9 * arms * smoothstep(0.05, 0.25, r));
      tint = mix(vec3(0.58, 0.72, 1.0), vec3(1.0, 0.9, 0.75), bulge);
    } else {
      body = exp(-pow(r, 0.6) * 5.5);
      tint = vec3(1.0, 0.86, 0.68);
    }
    // Older galaxies are redder (licence).
    tint *= mix(vec3(1.0), vec3(1.0, 0.92, 0.8), smoothstep(1.5, 3.0, vAge));
    vec3 old = r2 > 1.0 ? vec3(0.0) : tint * (body * 2.2 + bulge * 6.0) * (1.0 - smoothstep(0.7, 1.0, r));
    fragColour = vec4(mix(old, young, vYoung) * vFade, 1.0);
  }
`;
