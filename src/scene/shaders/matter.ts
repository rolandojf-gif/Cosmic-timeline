// The fine grain of the web: Zel'dovich particles as small additive points.

import { FADE_FROM, FADE_TO } from './common';

export const MATTER_VERTEX = /* glsl */ `
  uniform float uD, uBox, uPsiScale, uLambdaScale, uLevel, uProj, uSoft, uPower;
  uniform vec3 uCam;
  in vec4 aOrigin;
  in vec3 aLambda;
  out float vBright;
  out float vDense;
  void main() {
    vec3 x = aOrigin.xyz + uD * position * uPsiScale;
    vec3 rel = (fract(x - uCam + 0.5) - 0.5) * uBox;
    // Density of the fluid element: 1 / Π (1 - D λ_i) (Zel'dovich 1970).
    vec3 l = 1.0 - uD * aLambda * uLambdaScale;
    float rho = min(1.0 / max(abs(l.x * l.y * l.z), 0.03), 30.0);
    float r = length(rel);
    float fade = 1.0 - smoothstep(${FADE_FROM} * uBox, ${FADE_TO} * uBox, r);
    vec4 mv = viewMatrix * vec4(rel, 1.0);
    vDense = clamp(log(rho) / log(30.0), 0.0, 1.0);
    // Points carry a fixed flux whatever their size.
    // The limits follow the resolution, so that a sharper screen is not a sparser web.
    float unit = max(uProj / 1150.0, 0.6);
    float size = clamp((0.4 + 1.1 * uSoft) * uProj / max(-mv.z, 0.1), (1.25 + 0.9 * uSoft) * unit, (3.6 + 4.0 * uSoft) * unit);
    // aOrigin.w undoes the preference for dense places (matterParticles.ts).
    vBright = uLevel * aOrigin.w * fade * min(pow(rho, uPower), 80.0) * smoothstep(0.5, 4.0, r) * 9.0 * unit * unit / (size * size);
    // A spread of brightness, so that the points do not look stamped.
    float lot = fract(aOrigin.x * 7919.0 + aOrigin.y * 5381.0);
    vBright *= 0.22 + 5.0 * pow(lot, 7.0);
    vBright *= mix(0.7, 1.0, smoothstep(1.25, 3.6, size / unit));
    gl_PointSize = size;
    gl_Position = projectionMatrix * mv;
    // Points too faint to change the image never reach the rasteriser.
    if (vBright < 2e-3) gl_Position = vec4(4.0, 4.0, 4.0, 1.0);
  }
`;

export const MATTER_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uGasLow, uGasMid, uGasHigh;
  in float vBright;
  in float vDense;
  out vec4 fragColour;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c);
    if (r2 >= 0.25) discard;
    vec3 tint = mix(mix(uGasLow, uGasMid, smoothstep(0.0, 0.4, vDense)), uGasHigh, smoothstep(0.4, 1.0, vDense));
    fragColour = vec4(tint * vBright * exp(-r2 * 16.0) * (1.0 - smoothstep(0.16, 0.25, r2)), 1.0);
  }
`;
