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

/** 4 × 4 ordered dither (Bayer 1973): sixteen even levels that a 4 × 4 box removes exactly. */
export const DITHER = /* glsl */ `
  float dither(vec2 pixel) {
    ivec2 p = ivec2(pixel) & 3;
    int x = p.x ^ p.y;
    int rank = ((x & 1) << 3) | ((p.y & 1) << 2) | (x & 2) | ((p.y & 2) >> 1);
    return (float(rank) + 0.5) / 16.0;
  }
`;
