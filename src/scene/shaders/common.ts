// GLSL shared by the scene's shaders (GLSL ES 3.00).

/** Edge of the visible part of the periodic box, in box units. */
export const FADE_FROM = 0.32;
export const FADE_TO = 0.48;

/** Full-screen triangle-pair with uv in [0, 1]. */
export const SCREEN_VERTEX = /* glsl */ `
  out vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** Interleaved gradient noise (Jimenez 2014): even, fine and without clumps. */
export const DITHER = /* glsl */ `
  float dither(vec2 pixel) { return fract(52.9829189 * fract(dot(floor(pixel), vec2(0.06711056, 0.00583715)))); }
`;
