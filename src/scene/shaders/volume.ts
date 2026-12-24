// The raymarched medium: opaque plasma, last-scattering surface, neutral gas
// and cosmic web. One shader, because it is one medium: from recombination on
// every layer reads the same density volumes, so the patches of the microwave
// background are the places where the filaments later grow.
//
// Runs at half or a third of the scene resolution. Uniforms are normalised;
// visualMap.ts decides all of them.

import { TRAIL_LENGTH } from '../pointerField';
import { DITHER, FADE_FROM, FADE_TO } from './common';

export const VOLUME_STEPS = 40;

export const VOLUME_VERTEX = /* glsl */ `
  uniform mat4 uCamera, uProjInv;
  out vec3 vDir;
  void main() {
    vec4 view = uProjInv * vec4(position.xy, 1.0, 1.0);
    vDir = mat3(uCamera) * (view.xyz / view.w);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const VOLUME_FRAGMENT = /* glsl */ `
  precision highp float;
  precision highp sampler3D;
  uniform sampler3D uDensity, uNoise;
  uniform vec3 uOrigin;
  uniform float uTime, uPhaseMix;
  // Opaque plasma.
  uniform vec3 uGlow;
  uniform float uFog, uGrain, uGrainScale, uShimmer, uSpark;
  // Last-scattering surface.
  uniform vec3 uPatchHot, uPatchCold;
  uniform float uPatchLevel, uHorizon;
  // Gas.
  uniform vec3 uGasLow, uGasMid, uGasHigh;
  uniform float uGas, uFloor, uPower, uOpacity, uDetail;
  uniform float uNeutral, uIonisedAbove;
  uniform vec3 uFront;
  // Pointer: directions on the sky and their strength.
  uniform vec4 uTrail[${TRAIL_LENGTH}];
  uniform float uStir;
  in vec3 vDir;
  out vec4 fragColour;
  ${DITHER}

  // Octaves are turned against each other so that the tile never shows.
  const mat3 TURN = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);

  float noiseAt(vec3 p) { return textureLod(uNoise, p, 0.0).r; }
  /** Smooth variant, whose level curves are long and clean. */
  float smoothAt(vec3 p) { return textureLod(uNoise, p, 0.0).g; }

  /** Density contrast in units of its rms, about -2 to 5. */
  float contrastAt(vec3 p) {
    // The finest level by hand: the dithered march has no useful derivatives.
    vec2 pair = textureLod(uDensity, p, 0.0).rg;
    return mix(pair.r, pair.g, uPhaseMix) * 9.0 - 3.0;
  }

  float stirAt(vec3 dir) {
    float s = 0.0;
    for (int i = 0; i < ${TRAIL_LENGTH}; i++) {
      s = max(s, uTrail[i].w * exp((dot(dir, uTrail[i].xyz) - 1.0) * 90.0));
    }
    return s * uStir;
  }

  /** Bright where v crosses zero, with the same angular width everywhere on the sky. */
  float thread(float v, float perRadian) {
    float distance = v / max(fwidth(v) * perRadian, 0.6);
    return exp(-distance * distance * 90000.0) + 0.16 * exp(-abs(distance) * 60.0);
  }

  // Inside the opaque plasma there is nothing to see but light: the ray ends
  // almost at once. Two shells of fine noise give the glow its tremor; the
  // noise is procedural, and its scale and contrast are licences.
  vec3 plasma(vec3 dir, float stir) {
    float scale = exp2(uGrainScale);
    vec3 drift = vec3(0.31, 0.17, -0.23) * uTime * uShimmer;
    vec3 p = TURN * dir * scale + uOrigin * 2.0;
    vec3 warp = vec3(noiseAt(p * 0.6 + drift), noiseAt(p * 0.6 + drift.yzx + 0.37), noiseAt(p * 0.6 + drift.zxy + 0.71)) - 0.5;
    p += warp * (0.22 + 0.5 * stir);
    float a = noiseAt(p + drift);
    float b = noiseAt(TURN * p * 1.93 - drift * 1.7 + 0.19);
    float c = noiseAt(TURN * TURN * p * 3.71 + drift * 2.9 + 0.53);
    float v = a * 0.42 + b * 0.36 + c * 0.22 - 0.5;
    v = v * (1.0 + 1.6 * stir) * 3.0;
    vec3 light = uGlow * exp(uGrain * v);
    // Brighter grains are whiter, as an overexposed source is.
    light = mix(light, vec3(dot(light, vec3(0.3, 0.5, 0.2))), clamp(0.3 * uGrain * v, 0.0, 0.5));
    if (uSpark > 0.0) {
      // Hot plasma seethes: bright threads on three shells, each with its own
      // parallax. An image of agitation, not of structure (licence plasma).
      float perRadian = 1.0 / max(length(fwidth(dir)), 1e-6);
      float bright = 0.0;
      vec3 q = dir;
      for (int i = 0; i < 3; i++) {
        float k = float(i);
        vec3 flow = drift * (0.8 + 0.5 * k) + k * 0.37;
        vec3 s = q * (0.9 + 0.55 * k) + uOrigin * (1.2 + 0.7 * k) + warp * 0.12 * (1.0 + 4.0 * stir);
        s += 0.05 * (vec3(noiseAt(s * 1.7 + flow), noiseAt(s * 1.7 + flow.yzx + 0.3), noiseAt(s * 1.7 + flow.zxy + 0.6)) - 0.5);
        float threads = thread(smoothAt(s * 1.1 + flow) - 0.5, perRadian) + 0.6 * thread(smoothAt(TURN * s * 1.7 - flow + 0.41) - 0.5, perRadian);
        bright += threads * (1.0 - 0.28 * k);
        q = TURN * q;
      }
      light *= mix(1.0, 0.3, uSpark);
      light += mix(uGlow, vec3(1.0), 0.35) * bright * uSpark * (0.9 + 1.5 * stir);
    }
    return light;
  }

  // The surface of last scattering, at a distance that grows as light gets
  // free. Three octaves of the same Gaussian field.
  vec3 lastScattering(vec3 dir) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      float r = uHorizon * (1.0 - 0.13 * float(i));
      vec3 p = uOrigin + dir * r;
      float v = contrastAt(p) * 0.52 + contrastAt(p * 2.7 + 0.31) * 0.46
        + contrastAt(p * 7.3 + 0.67) * 0.26 + contrastAt(p * 19.0 + 0.13) * 0.13;
      float heat = smoothstep(-1.35, 1.45, v);
      sum += mix(uPatchCold, uPatchHot, heat) * (0.10 + 1.35 * heat * heat) * (i == 0 ? 0.6 : 0.2);
    }
    return sum;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float stir = uStir > 0.0 ? stirAt(dir) : 0.0;
    vec3 colour = vec3(0.0);
    float transmittance = 1.0;

    if (uGas > 0.0 && uFog < 0.999) {
      float jitter = dither(gl_FragCoord.xy);
      for (int i = 0; i < ${VOLUME_STEPS}; i++) {
        float f = (float(i) + jitter) / ${VOLUME_STEPS}.0;
        float s = 0.012 + f * f * ${(FADE_TO - 0.012).toFixed(3)};
        float ds = 2.0 * f / ${VOLUME_STEPS}.0 * ${(FADE_TO - 0.012).toFixed(3)};
        vec3 p = uOrigin + dir * s;
        float v = contrastAt(p);
        // Fine relief below the resolution of the volume: ridges, not puffs.
        float ridge = 1.0 - abs(4.0 * (smoothAt(p * 4.0) - 0.5));
        float finer = 1.0 - abs(4.0 * (smoothAt(TURN * p * 9.0) - 0.5));
        float relief = 0.55 * (ridge - 0.5) + 0.4 * (finer - 0.5) + 0.5 * (noiseAt(TURN * p * 23.0) - 0.5);
        v += relief * uDetail * (0.6 + 0.4 * max(v, 0.0));
        float e = clamp((v - uFloor) / 4.2, 0.0, 1.0);
        float body = pow(e, uPower);
        vec3 tint = e < 0.42 ? mix(uGasLow, uGasMid, e / 0.42) : mix(uGasMid, uGasHigh, (e - 0.42) / 0.58);
        vec3 emission = tint * body * (1.0 + 1.1 * stir);
        float sigma = uOpacity * body;
        if (uNeutral > 0.0) {
          // Ionised regions grow from the densest places outwards. Their edge
          // is set so that they fill the volume fraction the model gives.
          vec2 coarse = textureLod(uDensity, p, 3.0).rg;
          float edge = mix(coarse.r, coarse.g, uPhaseMix) + (noiseAt(p * 3.1) - 0.5) * 0.035 - uIonisedAbove;
          float neutral = 1.0 - smoothstep(-0.006, 0.006, edge);
          float front = exp(-edge * edge / 0.000016);
          emission = mix(emission, uGasLow * (0.7 + 1.1 * body), neutral * uNeutral * 0.85) + uFront * front * uNeutral;
          sigma += (3.6 * neutral + 7.0 * front) * uNeutral;
        }
        float fade = 1.0 - smoothstep(${FADE_FROM}, ${FADE_TO}, s);
        float absorbed = 1.0 - exp(-sigma * ds);
        colour += transmittance * absorbed * fade * emission;
        transmittance *= 1.0 - absorbed * fade;
        if (transmittance < 0.01) break;
      }
      colour *= uGas;
    }
    if (uPatchLevel > 0.0) colour += transmittance * lastScattering(dir) * uPatchLevel;
    if (uFog > 0.0) colour = mix(colour, plasma(dir, stir), uFog);
    fragColour = vec4(colour, 1.0);
  }
`;

/**
 * Exact 4 × 4 box (four bilinear taps at texel corners), which removes the
 * dither. It shifts the image by half a texel; the upsample undoes it.
 */
export const DEDITHER_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uSource;
  uniform vec2 uTexel;
  in vec2 vUv;
  out vec4 fragColour;
  void main() {
    vec2 corner = vUv + 0.5 * uTexel;
    vec3 sum = texture(uSource, corner - uTexel).rgb;
    sum += texture(uSource, corner + uTexel).rgb;
    sum += texture(uSource, corner + vec2(uTexel.x, -uTexel.y)).rgb;
    sum += texture(uSource, corner - vec2(uTexel.x, -uTexel.y)).rgb;
    fragColour = vec4(sum * 0.25, 1.0);
  }
`;

/** Brings the volume to scene resolution. */
export const UPSAMPLE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uVolume;
  uniform vec2 uTexel;
  in vec2 vUv;
  out vec4 fragColour;
  void main() {
    fragColour = vec4(texture(uVolume, vUv - 0.5 * uTexel).rgb, 1.0);
  }
`;
