// The particles of the cosmic web as the GPU reads them. Pure; runs in the
// worker.
//
// No particle is stored one by one: its place in the grid is its number, and
// its displacement and deformation come from two 3D textures of the field,
// interpolated at the exact point where the particle started. Moving it with
// the value of its cell's corner instead would blur every filament by the size
// of a cell.
//
// The grid is cut into blocks of 8³ cells, each with a sphere that holds all
// its particles at any growth factor D: x = q + D ψ(q), so the centre moves
// with the mean displacement and the radius grows with its spread. The scene
// skips the blocks that cannot reach the screen, and the image does not change.

import type { CosmicWeb } from './cosmicWeb';

/** Cells along the side of a block. */
export const BLOCK = 8;

export interface ParticleField {
  /** Cells per axis; n³ cells. */
  readonly n: number;
  /** Displacement today in box units, xyz and an unused channel, half floats. */
  readonly psi: Uint16Array<ArrayBuffer>;
  /** Eigenvalues λ1 ≥ λ2 ≥ λ3 of the deformation tensor and δ, half floats. */
  readonly lambda: Uint16Array<ArrayBuffer>;
  /** Per block: centre in box units and radius, at D = 0. */
  readonly spheres: Float32Array<ArrayBuffer>;
  /** Per block: mean displacement, and the largest departure from it. */
  readonly drift: Float32Array<ArrayBuffer>;
}

const floats = new Float32Array(1);
const bits = new Uint32Array(floats.buffer);

/** Nearest half float (binary16), rounding to nearest; saturates at the largest finite value. */
export function toHalf(value: number): number {
  floats[0] = value;
  const x = bits[0]!;
  const sign = (x >>> 16) & 0x8000;
  const exponent = ((x >>> 23) & 0xff) - 112;
  const mantissa = x & 0x7fffff;
  if (exponent >= 31) return sign | 0x7bff;
  if (exponent <= 0) {
    if (exponent < -10) return sign;
    const shift = 14 - exponent;
    return sign | (((mantissa | 0x800000) + (1 << (shift - 1))) >>> shift);
  }
  return sign | Math.min(0x7bff, ((exponent << 10) | (mantissa >>> 13)) + ((mantissa >>> 12) & 1));
}

export function createParticleField(web: Pick<CosmicWeb, 'n' | 'displacement' | 'eigenvalues' | 'delta'>): ParticleField {
  const { n, displacement, eigenvalues, delta } = web;
  const n3 = n * n * n;
  const psi = new Uint16Array(4 * n3);
  const lambda = new Uint16Array(4 * n3);
  for (let i = 0; i < n3; i++) {
    for (let axis = 0; axis < 3; axis++) {
      psi[4 * i + axis] = toHalf(displacement[3 * i + axis]!);
      lambda[4 * i + axis] = toHalf(eigenvalues[3 * i + axis]!);
    }
    lambda[4 * i + 3] = toHalf(delta[i]!);
  }

  const perAxis = n / BLOCK;
  const spheres = new Float32Array(4 * perAxis ** 3);
  const drift = new Float32Array(4 * perAxis ** 3);
  const mask = n - 1;
  const cell = (i: number, j: number, k: number): number => 3 * ((i & mask) + n * ((j & mask) + n * (k & mask)));
  let at = 0;
  for (let bz = 0; bz < perAxis; bz++) {
    for (let by = 0; by < perAxis; by++) {
      for (let bx = 0; bx < perAxis; bx++, at += 4) {
        // One more layer of cells: interpolation reaches into the next block.
        const low = [Infinity, Infinity, Infinity];
        const high = [-Infinity, -Infinity, -Infinity];
        const each = (visit: (index: number) => void): void => {
          for (let k = 0; k <= BLOCK; k++)
            for (let j = 0; j <= BLOCK; j++)
              for (let i = 0; i <= BLOCK; i++) visit(cell(bx * BLOCK + i, by * BLOCK + j, bz * BLOCK + k));
        };
        each((index) => {
          for (let axis = 0; axis < 3; axis++) {
            const v = displacement[index + axis]!;
            if (v < low[axis]!) low[axis] = v;
            if (v > high[axis]!) high[axis] = v;
          }
        });
        const mean = low.map((v, axis) => (v + high[axis]!) / 2);
        let spread = 0;
        each((index) => {
          const d = Math.hypot(...mean.map((m, axis) => displacement[index + axis]! - m));
          if (d > spread) spread = d;
        });
        spheres.set([(bx + 0.5) / perAxis, (by + 0.5) / perAxis, (bz + 0.5) / perAxis, Math.sqrt(3) / (2 * perAxis)], at);
        drift.set([...mean, spread], at);
      }
    }
  }
  return { n, psi, lambda, spheres, drift };
}

/**
 * Writes the blocks that may show into `out` as (x, y, z, 0) block coordinates
 * and returns how many there are. `planes` are the sides of the view through
 * the observer, as inward normals; `reach` is the distance where points have
 * faded out and `margin` the half width of the largest sprite as an angle.
 */
export function visibleBlocks(
  field: Pick<ParticleField, 'n' | 'spheres' | 'drift'>,
  growthD: number,
  observer: readonly [number, number, number],
  planes: readonly (readonly [number, number, number])[],
  reach: number,
  margin: number,
  out: Uint8Array,
): number {
  const { spheres, drift } = field;
  const perAxis = field.n / BLOCK;
  let count = 0;
  for (let b = 0, at = 0; at < spheres.length; b++, at += 4) {
    const radius = spheres[at + 3]! + growthD * drift[at + 3]!;
    const x = nearest(spheres[at]! + growthD * drift[at]! - observer[0]);
    const y = nearest(spheres[at + 1]! + growthD * drift[at + 1]! - observer[1]);
    const z = nearest(spheres[at + 2]! + growthD * drift[at + 2]! - observer[2]);
    // A block on the seam of the periodic box shows on both sides of it.
    let shows = false;
    for (let sx = 0; sx < 2 && !shows; sx++) {
      const ix = image(x, radius, sx);
      if (ix === undefined) break;
      for (let sy = 0; sy < 2 && !shows; sy++) {
        const iy = image(y, radius, sy);
        if (iy === undefined) break;
        for (let sz = 0; sz < 2 && !shows; sz++) {
          const iz = image(z, radius, sz);
          if (iz === undefined) break;
          const distance = Math.hypot(ix, iy, iz);
          if (distance - radius > reach) continue;
          const slack = -(radius + (distance + radius) * margin);
          shows = planes.every((p) => p[0] * ix + p[1] * iy + p[2] * iz >= slack);
        }
      }
    }
    if (!shows) continue;
    out[4 * count] = b % perAxis;
    out[4 * count + 1] = Math.floor(b / perAxis) % perAxis;
    out[4 * count + 2] = Math.floor(b / (perAxis * perAxis));
    out[4 * count + 3] = 0;
    count++;
  }
  return count;
}

const nearest = (v: number): number => v - Math.floor(v + 0.5);
/** The two periodic images of a coordinate that matter; the second only across the seam. */
function image(v: number, radius: number, which: number): number | undefined {
  if (which === 0) return v;
  return Math.abs(v) + radius > 0.5 ? v - Math.sign(v) : undefined;
}
