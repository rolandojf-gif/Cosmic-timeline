// Bloom pyramid and final image.

export const BLOOM_PREFILTER_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uSource;
  uniform vec2 uTexel;
  uniform float uThreshold;
  in vec2 vUv;
  out vec4 fragColour;
  void main() {
    vec3 c = vec3(0.0);
    float total = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 at = vec2(i < 2 ? -0.75 : 0.75, i % 2 == 0 ? -0.75 : 0.75);
      vec3 s = texture(uSource, vUv + at * uTexel).rgb;
      // Weight by inverse luminance: single bright pixels do not flicker.
      float w = 1.0 / (1.0 + dot(s, vec3(0.2126, 0.7152, 0.0722)));
      c += s * w;
      total += w;
    }
    c /= total;
    float peak = max(c.r, max(c.g, c.b));
    fragColour = vec4(c * smoothstep(uThreshold, uThreshold * 2.2, peak), 1.0);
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

export const COMPOSITE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uScene, uBloom;
  uniform float uBloomStrength, uSaturation, uVignette;
  // Blocks of text as (centre, half size), in heights of the screen, and how
  // far the limit reaches around them: x is the distance, y the strength.
  uniform vec4 uText[READING_BLOCKS];
  uniform vec2 uReading;
  uniform float uAspect;
  uniform float uReadingLuminance;
  uniform sampler2D uAverage;
  in vec2 vUv;
  out vec4 fragColour;

  // ACES filmic curve, fit by Stephen Hill (the one three.js uses).
  vec3 aces(vec3 c) {
    const mat3 inputM = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
    const mat3 outputM = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
    c = inputM * (c / 0.6);
    c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
    return clamp(outputM * c, 0.0, 1.0);
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

  void main() {
    vec3 c = texture(uScene, vUv).rgb + texture(uBloom, vUv).rgb * uBloomStrength;
    c = aces(c);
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
      float region = dot(aces(texture(uAverage, vUv).rgb), LUMINANCE);
      vec3 dimmed = c * uReadingLuminance / (uReadingLuminance + region);
      float over = dot(dimmed, LUMINANCE) / (2.2 * uReadingLuminance);
      dimmed *= pow(1.0 + over * over * over, -1.0 / 3.0);
      // Interpolated as a ratio, which the eye reads as an even fade.
      c *= pow(max(dot(dimmed, LUMINANCE), 1e-6) / max(dot(c, LUMINANCE), 1e-6), reading);
    }
    c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(luma), c, uSaturation);
    c *= mix(1.0, smoothstep(1.15, 0.35, length(vUv - 0.5) * 1.4), uVignette);
    // One code value of noise: hides banding in the smooth glow.
    c += (hash(gl_FragCoord.xy) - 0.5) * 0.012;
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
