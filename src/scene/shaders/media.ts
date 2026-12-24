// What fills the view in each state of the universe, one full-screen shader per
// state. The scene is always inside: nothing here has a centre, an edge or a
// direction light comes from.
//
// Every medium is a stack of fixed shells around the observer, each a slice of
// 3D noise that slides past as the camera drifts. Shells that stay put are
// sharp at any resolution and need no dithering or averaging between frames.
// The noise is procedural: an image of agitation, not of structure (licence
// `plasma`). Rays stop as soon as nothing behind could be seen.

import { TRAIL_LENGTH } from '../pointerField';
import { FADE_FROM, FADE_TO } from './common';

export const MEDIUM_VERTEX = /* glsl */ `
  uniform mat4 uCamera, uProjInv;
  out vec3 vDir;
  void main() {
    vec4 view = uProjInv * vec4(position.xy, 1.0, 1.0);
    vDir = mat3(uCamera) * (view.xyz / view.w);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const HEAD = /* glsl */ `
  precision highp float;
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform vec3 uOrigin;
  uniform float uTime, uWeight;
  // Pointer: directions on the sky and their strength.
  uniform vec4 uTrail[${TRAIL_LENGTH}];
  uniform float uStir;
  in vec3 vDir;
  out vec4 fragColour;

  float n(vec3 p) { return textureLod(uNoise, p, 0.0).r; }
  /** Three independent values around 0 in one read: the channels are shifted copies. */
  vec3 swirl(vec3 p) { return textureLod(uNoise, p, 0.0).rgb - 0.5; }
  /**
   * Frequency and line width that keep the same sharpness on the screen however
   * near a shell is: close ones get finer relief instead of a blur.
   */
  float finer(float s) { return clamp(1.1 / s, 1.0, 6.0); }
  float thinner(float s) { return clamp(s * 1.3, 0.35, 1.0); }
  /** Bright where v crosses c. */
  float line(float v, float c, float w) { float d = (v - c) / w; return exp(-d * d); }

  float stirAt(vec3 dir) {
    float s = 0.0;
    if (uStir > 0.0) for (int i = 0; i < ${TRAIL_LENGTH}; i++) {
      s = max(s, uTrail[i].w * exp((dot(dir, uTrail[i].xyz) - 1.0) * 90.0));
    }
    return s * uStir;
  }
`;

/** Planck: a foam of cells at every scale, with bright seams. */
export const FOAM_FRAGMENT = /* glsl */ `
  ${HEAD}
  uniform float uStretch;
  void main() {
    vec3 dir = normalize(vDir);
    float stir = stirAt(dir);
    vec3 colour = vec3(0.0);
    float through = 1.0;
    // As inflation begins the cells are pulled out along one axis of the image.
    vec3 pull = mix(vec3(1.0), vec3(0.22, 1.5, 0.5), uStretch);
    for (int i = 0; i < 12; i++) {
      float s = 0.2 * exp(float(i) * 0.21);
      vec3 q = (uOrigin * 1.3 + dir * s) * 1.35 * pull;
      vec3 w = swirl(q * 0.9 + uTime * 0.012);
      q += w * (1.1 + 0.8 * stir) * (1.0 - 0.6 * uStretch);
      float a = n(q);
      float b = n(q * 2.0 + 0.2 - uTime * 0.006);
      float c = n(q * 5.0 * finer(s) + 0.6);
      float w0 = thinner(s);
      float v = a * 0.55 + b * 0.45;
      float cell = line(v, 0.5, 0.016 * w0);
      float glow = line(v, 0.5, 0.075 * w0) * (0.55 + 0.9 * c);
      float fine = line(b * 0.6 + c * 0.4, 0.5, 0.013 * w0);
      float energy = smoothstep(0.47, 0.70, n(q * 0.5 + 0.7));
      vec3 tint = mix(vec3(0.10, 0.05, 0.55), vec3(0.62, 0.10, 0.85), smoothstep(0.3, 0.7, a + w.y));
      tint = mix(tint, vec3(0.12, 0.45, 1.0), smoothstep(0.52, 0.72, b) * 0.55);
      vec3 light = tint * tint * (glow * 0.75 * (0.25 + energy) + 0.03);
      light += mix(tint, vec3(1.0, 0.80, 1.0), 0.55) * (cell * 3.2 + fine * 0.7 * glow) * (0.05 + energy * energy * 1.7 + stir);
      light /= 1.0 + s * 0.35;
      float taken = 1.0 - exp(-(glow * 0.7 + cell + 0.10) * 0.60);
      colour += through * taken * light * 1.5;
      through *= 1.0 - taken;
      if (through < 0.01) break;
    }
    fragColour = vec4(colour + through * vec3(0.012, 0.004, 0.045), uWeight);
  }
`;

/** Inflation: the foam pulled into taut sheets, smoother and dimmer as it goes on. */
export const SHEETS_FRAGMENT = /* glsl */ `
  ${HEAD}
  uniform float uCalm;
  /** Noise without the creases of linear filtering, which this stretch would enlarge. */
  float smoothed(vec3 p) {
    vec3 size = vec3(textureSize(uNoise, 0));
    vec3 q = p * size + 0.5;
    vec3 f = fract(q);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return n((floor(q) + f - 0.5) / size);
  }
  void main() {
    vec3 dir = normalize(vDir);
    float stir = stirAt(dir);
    vec3 colour = vec3(0.0);
    float through = 1.0;
    float bend = 0.20 * (n(dir * 0.8 + 0.13) - 0.5);
    for (int i = 0; i < 9; i++) {
      float k = float(i);
      float s = 0.35 * exp(k * 0.27);
      vec3 p = dir * s;
      p.y += 0.30 * p.x + 0.20 * (n(dir * 0.8 + k * 0.13) - 0.5) * s + bend * 0.2;
      p *= vec3(0.24, 1.9, 0.4) * mix(1.0, 0.62, uCalm);
      p.xz += vec2(k * 0.37 + uTime * 0.01, k * 0.21) + uOrigin.xz * 0.3;
      float a = smoothed(p);
      float f = a * 0.66 + smoothed(p * 2.4 + 0.37) * 0.26 + smoothed(p * 6.0) * 0.08 * (1.0 - uCalm) + a * 0.08 * uCalm;
      float sheet = smoothstep(0.485, 0.62, f);
      // Their borders catch the light.
      float edge = line(f, 0.50, 0.014);
      // Streaks drawn out along the stretch, down to a few pixels.
      vec3 fine = p * vec3(5.0, 22.0, 8.0) * finer(s);
      fine.y += (a - 0.5) * 6.0;
      float streak = smoothed(fine) * 0.6 + smoothed(fine * vec3(1.7, 2.7, 2.0) + 0.41) * 0.4;
      float grain = mix(0.30 + 1.5 * smoothstep(0.34, 0.68, streak), 1.0, 0.6 * uCalm);
      vec3 other = swirl(p * 0.7 + 0.4) + 0.5;
      vec3 tint = mix(vec3(0.10, 0.04, 0.44), vec3(0.46, 0.19, 0.95), smoothstep(0.35, 0.75, other.r));
      tint = mix(tint, vec3(0.05, 0.35, 0.95), smoothstep(0.5, 0.8, f) * 0.35);
      float lum = smoothstep(0.40, 0.70, other.g);
      vec3 light = tint * tint * (sheet * (0.12 + 1.7 * lum * lum + stir) * grain + 0.02);
      light += mix(tint, vec3(0.62, 0.50, 1.0), 0.5) * edge * (0.08 + 1.5 * lum * lum) * grain * grain * (1.0 + 2.0 * stir);
      float taken = 1.0 - exp(-(sheet * 0.9 + edge * 0.5) * 0.75);
      colour += through * taken * light * 1.25;
      through *= 1.0 - taken;
      if (through < 0.01) break;
    }
    fragColour = vec4((colour + through * vec3(0.006, 0.004, 0.03)) * mix(1.0, 0.55, uCalm), uWeight);
  }
`;

/**
 * Reheating: the whole field ignites at once, everywhere. `uIgnite` lowers the
 * level at which a place has caught fire; `uFlash` adds the even glare.
 */
export const IGNITION_FRAGMENT = /* glsl */ `
  ${HEAD}
  uniform float uIgnite, uFlash;
  uniform vec3 uGlow;
  void main() {
    vec3 dir = normalize(vDir);
    float stir = stirAt(dir);
    vec3 colour = vec3(0.0);
    float through = 1.0;
    float cold = 0.22 * (1.0 - uIgnite);
    for (int i = 0; i < 13; i++) {
      float s = 0.18 * exp(float(i) * 0.23);
      vec3 p = uOrigin + dir * s;
      vec3 q = p * 0.95;
      q += swirl(q * 0.42 + uTime * 0.005) * (1.5 + 0.6 * stir);
      float a = n(q);
      float b = n(q * 2.0 + 0.37 + uTime * 0.004);
      float c = n(q * 5.0 * finer(s) + 0.11);
      float heat = a * 0.60 + b * 0.24 + c * 0.16 - 0.050 + 0.10 * (n(p * 0.5 + 0.4) - 0.5) - cold + 0.10 * uFlash + 0.05 * stir;
      float vein = line(b, 0.5, 0.014 * thinner(s));
      float wide = line(b, 0.5, 0.06);
      float lit = smoothstep(0.50, 0.64, heat);
      vec3 tint = mix(vec3(0.30, 0.03, 0.32), vec3(1.0, 0.22, 0.05), smoothstep(0.38, 0.48, heat));
      tint = mix(tint, vec3(1.0, 0.52, 0.14), smoothstep(0.47, 0.55, heat));
      tint = mix(tint, vec3(1.0, 0.93, 0.80), smoothstep(0.55, 0.66, heat));
      vec3 light = tint * tint * (0.05 + lit * 2.4 + smoothstep(0.42, 0.54, heat) * 0.55 + wide * 0.18);
      light += vec3(1.0, 0.62, 0.28) * vein * (0.25 + 3.2 * lit);
      light = mix(vec3(0.05, 0.025, 0.26) * (0.4 + 0.6 * wide), light, smoothstep(0.36, 0.48, heat));
      light += uGlow * uFlash * (0.7 + 0.6 * lit);
      float taken = 1.0 - exp(-(lit * 0.9 + wide * 0.6 + vein * 0.6 + 0.10) * 0.5);
      colour += through * taken * light * 1.25;
      through *= 1.0 - taken;
      if (through < 0.01) break;
    }
    fragColour = vec4(colour + through * (vec3(0.10, 0.02, 0.06) * uIgnite + uGlow * uFlash), uWeight);
  }
`;

/**
 * The opaque plasma from quarks to the last fog. `uConfined` closes the threads
 * into droplets; `uCalm` turns them into quiet incandescent clouds.
 */
export const PLASMA_FRAGMENT = /* glsl */ `
  ${HEAD}
  uniform vec3 uGlow;
  uniform float uConfined, uCalm, uSparks, uLevel;

  uvec3 pcg(uvec3 v) {
    v = v * 1664525u + 1013904223u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    v ^= v >> 16u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    return v;
  }
  /**
   * Round things scattered in space, one at most per cell of a grid: distance
   * to the axis of the one this shell cuts, in units of its radius (above 1
   * outside), its size and a random number. They swell and shrink as the shell
   * slides through them, so they never pop.
   */
  vec3 beadAt(vec3 p, vec3 dir, float smallest, float largest) {
    vec3 cell = floor(p);
    vec3 h = vec3(pcg(uvec3(ivec3(cell) + 4096)) >> 8u) / 16777216.0;
    vec3 away = p - cell - 0.5 - (h - 0.5) * 0.3;
    float along = dot(away, dir);
    float lot = fract(h.x * 57.0 + h.y * 23.0);
    float radius = mix(smallest, largest, lot * lot) * sqrt(max(0.0, 1.0 - along * along / 0.0169));
    return vec3(sqrt(max(0.0, dot(away, away) - along * along)) / max(radius, 1e-4), radius, fract(h.z * 91.0 + h.x * 17.0));
  }

  void main() {
    vec3 dir = normalize(vDir);
    float stir = stirAt(dir);
    vec3 colour = vec3(0.0);
    float through = 1.0;
    float held = uConfined * (1.0 - uCalm);
    vec3 hot = mix(uGlow, vec3(1.0), 0.72);
    vec3 dim = uGlow * uGlow;
    float scale = mix(mix(1.25, 1.9, uConfined), 1.15, uCalm);
    float turn = mix(mix(1.55, 0.42, uConfined), 0.85, uCalm) * (1.0 + 0.5 * stir);
    float sigma = mix(mix(0.42, 0.85, uConfined), 0.50, uCalm);
    float pace = uTime * mix(0.007, 0.003, uCalm);
    for (int i = 0; i < 14; i++) {
      float s = 0.26 * exp(float(i) * 0.19);
      vec3 p = uOrigin + dir * s;
      vec3 q = p * scale;
      vec3 w = swirl(q * 0.42 + pace) * turn;
      vec3 crisp = q + w * mix(1.0, 0.35, uCalm);
      q += w;
      float a = n(q);
      float b = n(q * 2.0 + 0.37 + pace * 0.7);
      float c = n(crisp * 5.0 * finer(s) + 0.11);
      float w0 = thinner(s);
      float region = smoothstep(0.36, 0.66, n(p * 0.55 + 0.21));
      float wide = line(b, 0.5, 0.05);
      float thin = line(b, 0.5, 0.010 * w0) + 0.5 * line(c, 0.5, 0.016) * smoothstep(0.45, 0.62, a);
      float body = smoothstep(0.40, 0.80, a * 0.65 + b * 0.35);
      float dense = body * 0.45 + wide * 0.9 + thin * 0.5;
      float heart = region * region;
      float open = smoothstep(0.1, 0.6, s);
      vec3 light = mix(dim * 0.06, uGlow * 0.55, body * body) * (0.05 + dense * 0.8) * (0.10 + 1.7 * heart);
      light += hot * (thin * 4.6 + wide * open * (0.05 + 1.5 * heart)) * (0.035 + 1.9 * heart + 1.5 * stir);
      light += mix(uGlow, hot, 0.5) * body * body * heart * heart * open * 1.6;
      if (held > 0.0) {
        // Confinement: the threads close into droplets with a bright skin.
        vec3 droplet = dim * (0.012 + 0.42 * body * heart) + mix(uGlow * uGlow, hot, heart) * thin * (0.10 + 1.6 * heart);
        float cover = body * 0.30 + thin * 0.35 + 0.04;
        for (int k = 0; k < 2; k++) {
          // Near shells hold smaller ones: none grows into a disc.
          float grid = (k == 0 ? 5.2 : 12.0) * max(1.0, 1.25 / s);
          vec3 bead = beadAt((p + w * 0.07) * grid + float(i) * 7.31 + float(k) * 3.7, dir, 0.06, 0.32);
          if (bead.x < 2.2) {
            float inside = 1.0 - smoothstep(0.96, 1.0, bead.x);
            float skin = exp(-pow((bead.x - 0.95) / 0.045, 2.0));
            float glow = exp(-max(bead.x - 1.0, 0.0) * 4.0);
            // Molten: white at the heart, blue towards the edge, cracked by the noise.
            float melt = (1.0 - bead.x * bead.x) * (0.75 + 0.8 * b) + 0.18 * line(c, 0.5, 0.05);
            float power = (0.15 + 1.7 * bead.z * bead.z) * (0.3 + 2.0 * heart);
            vec3 molten = mix(dim * 0.7, uGlow * 1.2, smoothstep(0.0, 0.55, melt)) + mix(uGlow, hot, min(power, 1.0)) * 5.0 * pow(smoothstep(0.25, 1.05, melt), 1.6);
            droplet = mix(droplet, molten * power, inside);
            droplet += (mix(uGlow, hot, min(power, 1.0)) * skin * 1.3 + uGlow * glow * (1.0 - inside) * 0.9) * power;
            cover = max(cover, inside * 2.0 + skin + 0.4 * glow);
          }
        }
        droplet *= 1.0 + stir;
        light = mix(light, droplet, held);
        dense = mix(dense, cover, held);
      }
      if (uCalm > 0.0) {
        // Two more octaves, down to the pixel: clouds with crisp, curling edges.
        float d = n(crisp * 13.0 * finer(s) + 0.43 + (c - 0.5) * 0.35);
        float e = n(crisp * 31.0 * finer(s) + 0.77 + (d - 0.5) * 0.30);
        float mass = a * 0.36 + b * 0.27 + c * 0.17 + d * 0.13 + e * 0.07;
        float cloud = smoothstep(0.44, 0.60, mass);
        // Light and shade inside them, so that their tops are not flat.
        float cc = smoothstep(0.45, 0.70, mass);
        cc *= cc * (0.35 + 1.1 * smoothstep(0.32, 0.68, c * 0.4 + d * 0.38 + e * 0.22));
        // Towards the edges the clouds thin out into lit fringes.
        float fringe = line(cloud, 0.35, 0.20);
        vec3 shade = mix(dim * 0.10, mix(uGlow, vec3(1.0), 0.15 + 0.5 * cc * heart) * 1.35, cc) * (0.12 + 0.75 * cc + 2.8 * heart + stir) + hot * cc * cc * heart * (3.8 + 1.5 * fringe);
        if (uSparks > 0.0) {
          // Brief glints where nuclei form (licence plasma).
          vec3 bead = beadAt(p * 15.0 * max(1.0, 1.6 / s) + float(i) * 5.17, dir, 0.025, 0.08);
          float blink = smoothstep(0.55, 1.0, sin(uTime * (0.6 + bead.z) + bead.z * 90.0));
          shade += hot * exp(-bead.x * bead.x * 0.7) * (0.35 + blink) * step(0.4, bead.z) * 20.0 * uSparks;
          cloud = max(cloud, exp(-bead.x * bead.x * 0.7) * step(0.4, bead.z) * uSparks);
        }
        light = mix(light, shade, uCalm);
        dense = mix(dense, cloud * 1.15, uCalm);
      }
      float taken = 1.0 - exp(-(dense * 1.35 + 0.05) * sigma);
      // Depth: what lies behind is dimmer and cooler to the eye.
      float air = 1.0 / (1.0 + s * s * 0.55);
      colour += through * taken * light * mix(vec3(0.42, 0.62, 1.15), vec3(1.0), max(air, uCalm * 0.3)) * mix(0.42, 1.0, air);
      through *= 1.0 - taken;
      if (through < 0.01) break;
    }
    fragColour = vec4((colour + through * dim * mix(0.03, 0.10, uCalm)) * uLevel, uWeight);
  }
`;

/**
 * Last scattering: the fog tears open and the oldest light shows behind it.
 * `uFog` is how much of it is left, `uSky` the light of the patches.
 */
export const FIRST_LIGHT_FRAGMENT = /* glsl */ `
  ${HEAD}
  uniform vec3 uHot, uCold, uObserver;
  uniform float uFog, uSky;
  uniform sampler3D uFirst;
  void main() {
    vec3 dir = normalize(vDir);
    float stir = stirAt(dir);
    vec3 p = dir * 2.0;
    float v = (n(p) - 0.5) * 0.5 + (n(p * 2.7 + 0.2) - 0.5) * 0.6 + (n(p * 6.3 + 0.7) - 0.5) * 0.34
      + (n(p * 14.0 + 0.4) - 0.5) * 0.24 + (n(p * 29.0 + 0.1) - 0.5) * 0.17;
    // The large patches are the matter field itself, cut where the light comes
    // from: filaments will grow there later. The finer ones are noise.
    float field = textureLod(uFirst, uObserver + dir * 0.30, 0.0).r * 9.0 - 3.0;
    float heat = smoothstep(-0.75, 0.75, v * 1.75 + field * 0.30);
    vec3 sky = mix(uCold * 0.32, uHot * 1.55, heat) * (0.10 + 1.05 * heat * heat);
    sky += mix(uHot, vec3(1.0), 0.15) * pow(heat, 5.0) * 0.9;
    vec3 colour = vec3(0.0);
    float through = 1.0;
    if (uFog > 0.0) {
      // The more fog is gone, the higher the noise has to be for a wisp to stay.
      float level = mix(0.80, 0.30, uFog);
      for (int i = 0; i < 9; i++) {
        vec3 q = (uOrigin + dir * 0.2 * exp(float(i) * 0.27)) * 0.75;
        q += swirl(q * 0.5 + uTime * 0.003) * (1.1 + 0.8 * stir);
        float s = 0.2 * exp(float(i) * 0.27);
        float a = n(q) * 0.56 + n(q * 2.3 + 0.3) * 0.26 + n(q * 5.3 * finer(s) + 0.1) * 0.18;
        float wisp = smoothstep(level, level + 0.18, a);
        float taken = 1.0 - exp(-wisp * mix(0.42, 0.9, uFog * uFog));
        // Thin fog is lit through; thick fog glows a deep ember.
        vec3 light = mix(uHot * vec3(1.0, 0.72, 0.50), mix(uCold * uCold, uCold, 0.3) * vec3(0.56, 0.50, 0.50), wisp) * (0.30 + 0.8 * heat);
        // Edges lit from behind.
        light += uHot * line(a, level + 0.025, 0.010) * 1.1 * (0.3 + heat);
        colour += through * taken * light;
        through *= 1.0 - taken;
        if (through < 0.01) break;
      }
    }
    fragColour = vec4((colour + through * sky) * uSky * vec3(1.62, 1.36, 1.22), uWeight);
  }
`;

export const GAS_STEPS = 36;

/**
 * Neutral gas, then the cosmic web: the only medium with real structure, read
 * from the density volumes of the same field as the particles. It goes under
 * the points and gives them body and depth; the noise only adds relief finer
 * than a voxel.
 */
export const GAS_FRAGMENT = /* glsl */ `
  ${HEAD}
  uniform sampler3D uDensity;
  uniform float uPhaseMix;
  uniform vec3 uLow, uMid, uHigh, uFar;
  uniform float uLevel, uFloor, uPower, uOpacity, uDetail;
  uniform float uNeutral, uIonisedAbove;
  uniform vec3 uFront;

  /** Density contrast in units of its rms, about -3 to 6. */
  float contrastAt(vec3 p) {
    vec2 pair = textureLod(uDensity, p, 0.0).rg;
    return mix(pair.r, pair.g, uPhaseMix) * 9.0 - 3.0;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float stir = stirAt(dir);
    vec3 colour = vec3(0.0);
    float through = 1.0;
    for (int i = 0; i < ${GAS_STEPS}; i++) {
      float f = (float(i) + 0.5) / ${GAS_STEPS}.0;
      float s = 0.010 + f * f * ${(FADE_TO - 0.01).toFixed(3)};
      float ds = 2.0 * f / ${GAS_STEPS}.0 * ${(FADE_TO - 0.01).toFixed(3)};
      vec3 p = uOrigin + dir * s;
      float v = contrastAt(p);
      // Emptied regions stay empty: one read is enough to know.
      float reach = v + 1.0;
      if (reach <= 0.0 && uNeutral == 0.0) continue;
      // Relief of the same size on the screen at any distance: two octaves of
      // noise that hand over to the next pair as the ray moves away.
      float octave = -log2(s) + 1.6;
      float scale = exp2(floor(octave));
      float blend = fract(octave);
      vec3 drift = vec3(0.0, uTime * 0.0004, 0.0) * scale;
      vec4 coarser = textureLod(uNoise, p * scale + drift, 0.0);
      vec3 bent = p + (coarser.gbr - 0.5) * 0.10 / scale;
      vec4 near = textureLod(uNoise, bent * scale * 2.0 + 0.31, 0.0);
      vec4 next = textureLod(uNoise, bent * scale * 4.0 + 0.62 + drift, 0.0);
      // Strands: thin where two folds of the noise meet.
      vec2 fold = 1.0 - abs(2.0 * vec2(near.r, next.r) - 1.0);
      fold *= fold * fold;
      vec2 fold2 = 1.0 - abs(2.0 * vec2(near.g, next.g) - 1.0);
      fold2 *= fold2 * fold2;
      float strand = mix(fold.x + 0.6 * fold.y, fold.y + 0.6 * fold.x, blend) + 0.5 * mix(fold2.x, fold2.y, blend);
      v += (strand * 1.15 - 1.0 + 1.1 * (coarser.r - 0.5)) * uDetail * min(0.9 * max(reach, 0.0), 0.75 + 0.3 * max(v, 0.0));
      float e = clamp((v - uFloor) / 4.2, 0.0, 1.0);
      float body = pow(e, uPower);
      vec3 tint = e < 0.42 ? mix(uLow, uMid, e / 0.42) : mix(uMid, uHigh, (e - 0.42) / 0.58);
      // Depth: distant gas takes the colour of all that lies in between.
      float far = smoothstep(0.02, 0.36, s);
      vec3 light = mix(tint, tint * uFar, far) * body * (1.0 + 1.1 * stir);
      // The densest gas is all at full light: relief there is light and shade.
      light *= mix(1.0, 0.25 + 1.15 * strand, 0.8 * smoothstep(0.35, 0.9, e));
      float sigma = uOpacity * body;
      if (uNeutral > 0.0) {
        // Ionised regions grow from the densest places outwards. Their edge is
        // set so that they fill the volume fraction the model gives.
        vec2 coarse = textureLod(uDensity, p, 3.0).rg;
        float edge = mix(coarse.r, coarse.g, uPhaseMix) + (coarser.g - 0.5) * 0.05 + (near.b - 0.5) * 0.018 - uIonisedAbove;
        float neutral = 1.0 - smoothstep(-0.006, 0.006, edge);
        float skin = edge / (0.0045 * clamp(s * 5.0, 0.25, 1.0));
        float front = exp(-skin * skin) * (0.35 + 1.1 * strand);
        light = mix(light, uLow * (0.7 + 1.1 * body), neutral * uNeutral * 0.85) + uFront * front * uNeutral;
        sigma += (3.6 * neutral + 7.0 * front) * uNeutral;
      }
      float fade = 1.0 - smoothstep(${FADE_FROM}, ${FADE_TO}, s);
      float taken = 1.0 - exp(-sigma * ds);
      colour += through * taken * fade * light;
      through *= 1.0 - taken * fade;
      if (through < 0.01) break;
    }
    fragColour = vec4(colour * uLevel, uWeight);
  }
`;
