// Bloom pyramid and final image.

import { DITHER } from './common';

/**
 * Only light brighter than white paper blooms, with a short soft knee (licence
 * `grading`). Everything below the threshold stays exactly as sharp as drawn.
 */
export const BLOOM_THRESHOLD = 1.0;
const BLOOM_KNEE = 0.5;

export const BLOOM_PREFILTER_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uSource;
  uniform vec2 uTexel;
  in vec2 vUv;
  out vec4 fragColour;
  void main() {
    vec3 c = vec3(0.0);
    float total = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 at = vec2(i < 2 ? -0.75 : 0.75, i % 2 == 0 ? -0.75 : 0.75);
      vec3 s = texture(uSource, vUv + at * uTexel).rgb;
      float peak = max(s.r, max(s.g, s.b));
      float knee = clamp(peak - ${(BLOOM_THRESHOLD - BLOOM_KNEE).toFixed(1)}, 0.0, ${(2 * BLOOM_KNEE).toFixed(1)});
      float share = max(knee * knee / ${(4 * BLOOM_KNEE).toFixed(1)}, peak - ${BLOOM_THRESHOLD.toFixed(1)}) / max(peak, 1e-4);
      // Weight by inverse luminance: single bright pixels do not flicker.
      float w = 1.0 / (1.0 + dot(s, vec3(0.2126, 0.7152, 0.0722)));
      c += min(s * share, vec3(12.0)) * w;
      total += w;
    }
    fragColour = vec4(c / total, 1.0);
  }
`;

/** Dual-filter downsample and upsample (Bjørge 2015). */
export const BLOOM_DOWN_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uSource;
  uniform vec2 uTexel;
  in vec2 vUv;
  out vec4 fragColour;
  void main() {
    vec3 sum = texture(uSource, vUv).rgb * 4.0;
    sum += texture(uSource, vUv + uTexel).rgb;
    sum += texture(uSource, vUv - uTexel).rgb;
    sum += texture(uSource, vUv + vec2(uTexel.x, -uTexel.y)).rgb;
    sum += texture(uSource, vUv - vec2(uTexel.x, -uTexel.y)).rgb;
    fragColour = vec4(sum / 8.0, 1.0);
  }
`;

export const BLOOM_UP_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uSource, uLarger;
  uniform vec2 uTexel;
  uniform float uSpread;
  in vec2 vUv;
  out vec4 fragColour;
  void main() {
    vec2 h = uTexel;
    vec3 sum = texture(uSource, vUv + vec2(-2.0 * h.x, 0.0)).rgb;
    sum += texture(uSource, vUv + vec2(2.0 * h.x, 0.0)).rgb;
    sum += texture(uSource, vUv + vec2(0.0, 2.0 * h.y)).rgb;
    sum += texture(uSource, vUv + vec2(0.0, -2.0 * h.y)).rgb;
    sum += 2.0 * texture(uSource, vUv + h).rgb;
    sum += 2.0 * texture(uSource, vUv - h).rgb;
    sum += 2.0 * texture(uSource, vUv + vec2(h.x, -h.y)).rgb;
    sum += 2.0 * texture(uSource, vUv - vec2(h.x, -h.y)).rgb;
    fragColour = vec4(mix(texture(uLarger, vUv).rgb, sum / 12.0, uSpread), 1.0);
  }
`;

/** grading: exponent on the AgX curve. */
export const AGX_CONTRAST = 1.32;

export const COMPOSITE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uScene, uBloom;
  uniform float uBloomStrength, uExposure, uSaturation, uVignette;
  // Blocks of text as (centre, half size), in heights of the screen, and how
  // far the limit reaches around them: x is the distance, y the strength.
  uniform vec4 uText[READING_BLOCKS];
  uniform vec2 uReading;
  uniform float uAspect;
  uniform float uReadingLuminance;
  uniform sampler2D uAverage;
  in vec2 vUv;
  out vec4 fragColour;

  // AgX (Troy Sobotka), polynomial fit by Benjamin Wrensch, with a stronger
  // contrast and colour. Bright light goes to white by its own path instead of
  // clipping channel by channel. Returns display-linear light.
  vec3 agx(vec3 c) {
    const mat3 inset = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
    const mat3 outset = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
    vec3 v = clamp((log2(max(inset * c, vec3(1e-10))) + 12.47393) / 16.5, 0.0, 1.0);
    vec3 v2 = v * v;
    vec3 v4 = v2 * v2;
    v = 15.5 * v4 * v2 - 40.14 * v4 * v + 31.96 * v4 - 6.868 * v2 * v + 0.4298 * v2 + 0.1191 * v - 0.00232;
    v = pow(max(v, vec3(0.0)), vec3(${AGX_CONTRAST.toFixed(2)}));
    float luma = dot(v, vec3(0.2126, 0.7152, 0.0722));
    v = max(luma + (v - luma) * uSaturation, vec3(0.0));
    return pow(clamp(outset * v * 1.07, 0.0, 1.0), vec3(2.2));
  }
  ${DITHER}

  void main() {
    vec3 c = texture(uScene, vUv).rgb + texture(uBloom, vUv).rgb * uBloomStrength;
    c = agx(c * uExposure);
    // Behind the text, a bright region is dimmed as a whole, so it keeps its
    // relief, and single points stay below the legibility limit. A dark region
    // is left as it is.
    vec2 at = vUv * vec2(uAspect, 1.0);
    float open = 1.0;
    for (int i = 0; i < READING_BLOCKS; i++) {
      float away = length(max(abs(at - uText[i].xy) - uText[i].zw, 0.0));
      open *= smoothstep(0.0, uReading.x, away);
    }
    float reading = (1.0 - open) * uReading.y;
    if (reading > 0.0) {
      const vec3 LUMINANCE = vec3(0.2126, 0.7152, 0.0722);
      float region = dot(agx(texture(uAverage, vUv).rgb * uExposure), LUMINANCE);
      vec3 dimmed = c * uReadingLuminance / (uReadingLuminance + region);
      float over = dot(dimmed, LUMINANCE) / (2.2 * uReadingLuminance);
      dimmed *= pow(1.0 + over * over * over, -1.0 / 3.0);
      // Interpolated as a ratio, which the eye reads as an even fade.
      c *= pow(max(dot(dimmed, LUMINANCE), 1e-6) / max(dot(c, LUMINANCE), 1e-6), reading);
    }
    c = pow(c, vec3(1.0 / 2.2));
    vec2 edge = vUv - 0.5;
    c *= 1.0 - uVignette * smoothstep(0.35, 0.75, length(edge));
    // One code value of even noise hides the banding of smooth glows.
    c += (dither(gl_FragCoord.xy) - 0.5) / 255.0;
    fragColour = vec4(c, 1.0);
  }
`;

/** Average light of each region of the screen, into a few dozen pixels. */
export const AVERAGE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uSource;
  uniform vec2 uCell;
  in vec2 vUv;
  out vec4 fragColour;
  void main() {
    vec3 sum = vec3(0.0);
    for (int y = 0; y < 4; y++) {
      for (int x = 0; x < 4; x++) {
        // Points are far brighter than the screen can show: they must not darken their surroundings.
        sum += min(texture(uSource, vUv + (vec2(x, y) - 1.5) * 0.5 * uCell).rgb, vec3(2.0));
      }
    }
    fragColour = vec4(sum / 16.0, 1.0);
  }
`;
