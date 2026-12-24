// Which particles of the cosmic web are drawn. Pure; runs in the worker.
//
// The volume (densityVolume.ts) carries the diffuse gas, so the points only
// add the fine grain of filaments and knots. Particles are drawn at random
// with a probability that grows with their linear density contrast, and each
// one carries the inverse of that probability as weight, so the light of any
// region is on average that of the full set (licence `density`).

import type { CosmicWeb } from './cosmicWeb';

/** Quantisation ranges of the vertex attributes. */
export const PSI_SCALE = 0.25; // |ψ| < 0.25 box
export const LAMBDA_SCALE = 8;

export interface MatterParticles {
  readonly count: number;
  /** Lagrangian position (box units) and weight in (0, 1], 4 × unorm16. */
  readonly origin: Uint16Array<ArrayBuffer>;
  /** Displacement today over PSI_SCALE, 3 × snorm16. */
  readonly psi: Int16Array<ArrayBuffer>;
  /** Eigenvalues of the deformation tensor over LAMBDA_SCALE, 3 × snorm16. */
  readonly lambda: Int16Array<ArrayBuffer>;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const snorm16 = (x: number): number => Math.round(Math.max(-1, Math.min(1, x)) * 32767);

/** Relative probability of drawing a particle whose linear contrast today is `delta`. */
const preference = (delta: number): number => 0.35 + 1.4 * clamp01((delta + 0.5) / 3);

export function sampleParticles(
  web: Pick<CosmicWeb, 'n' | 'displacement' | 'eigenvalues' | 'delta'>,
  target: number,
  seed = 5,
): MatterParticles {
  const { n, displacement, eigenvalues, delta } = web;
  const n3 = n * n * n;
  let expected = 0;
  for (let i = 0; i < n3; i++) expected += preference(delta[i]!);
  const gain = Math.min(1 / 1.75, target / expected);
  const least = 0.35 * gain;

  let state = seed >>> 0;
  const rand = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  const capacity = Math.ceil(target * 1.02) + 64;
  const origin = new Uint16Array(4 * capacity);
  const psi = new Int16Array(3 * capacity);
  const lambda = new Int16Array(3 * capacity);
  let count = 0;
  for (let i = 0; i < n3 && count < capacity; i++) {
    const chance = preference(delta[i]!) * gain;
    if (rand() >= chance) continue;
    // A random place inside the cell, so that the grid never shows.
    origin[4 * count] = ((((i % n) + rand()) / n) * 65535 + 0.5) | 0;
    origin[4 * count + 1] = ((((Math.floor(i / n) % n) + rand()) / n) * 65535 + 0.5) | 0;
    origin[4 * count + 2] = (((Math.floor(i / (n * n)) + rand()) / n) * 65535 + 0.5) | 0;
    origin[4 * count + 3] = Math.round((least / chance) * 65535);
    for (let axis = 0; axis < 3; axis++) {
      psi[3 * count + axis] = snorm16(displacement[3 * i + axis]! / PSI_SCALE);
      lambda[3 * count + axis] = snorm16(eigenvalues[3 * i + axis]! / LAMBDA_SCALE);
    }
    count++;
  }
  return {
    count,
    origin: origin.slice(0, 4 * count),
    psi: psi.slice(0, 3 * count),
    lambda: lambda.slice(0, 3 * count),
  };
}
