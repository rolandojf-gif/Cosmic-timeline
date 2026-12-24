// Where galaxies light up: the linear density peaks of the cosmic web, with
// extra members around the richest ones (licence `peaks`). Pure; runs in the
// worker. Attributes are ready for the galaxy layer.

import type { CosmicWeb } from './cosmicWeb';

/** Spherical collapse threshold δ_c (Einstein-de Sitter). */
export const COLLAPSE = 1.686;
const MAX_PEAKS = 6000;

/** Galaxy that stands for the Milky Way: a member of the richest peak (licence `milkyWayPin`). */
export const MILKY_WAY_INDEX = 2;

export interface GalaxyField {
  readonly count: number;
  /** Lagrangian position in box units, xyz. */
  readonly origin: Float32Array<ArrayBuffer>;
  /** Displacement today in box units, xyz. */
  readonly psi: Float32Array<ArrayBuffer>;
  /** Linear contrast today, cluster member (0 or 1), two random numbers. */
  readonly traits: Float32Array<ArrayBuffer>;
  /** Factor on D δ that makes the 1500th peak collapse at the first-stars anchor. */
  readonly boost: number;
  /** Lagrangian position of the richest peak, and its displacement today. */
  readonly topOrigin: readonly [number, number, number];
  readonly topPsi: readonly [number, number, number];
}

export function createGalaxyField(web: CosmicWeb, dFirstStars: number): GalaxyField {
  const { n, peaks, displacement } = web;
  const boost = COLLAPSE / (dFirstStars * peaks[Math.min(1500, peaks.length - 1)]!.delta);
  let state = 12345;
  const rand = (): number => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const latticeOf = (index: number): [number, number, number] => [
    ((index % n) + 0.5) / n,
    ((Math.floor(index / n) % n) + 0.5) / n,
    (Math.floor(index / (n * n)) + 0.5) / n,
  ];
  const psiOf = (index: number): [number, number, number] => [
    displacement[3 * index]!,
    displacement[3 * index + 1]!,
    displacement[3 * index + 2]!,
  ];

  const origin: number[] = [];
  const psi: number[] = [];
  const traits: number[] = [];
  for (const [rank, { index, delta }] of peaks.slice(0, MAX_PEAKS).entries()) {
    const [qx, qy, qz] = latticeOf(index);
    const [px, py, pz] = psiOf(index);
    const members = rank < 12 ? 70 : rank < 60 ? 14 : 1;
    for (let m = 0; m < members; m++) {
      const spread = m === 0 ? 0 : 0.016 * rand() ** 1.5 * (rank < 12 ? 1 : 0.6);
      const theta = 2 * Math.PI * rand();
      const phi = Math.acos(2 * rand() - 1);
      origin.push(
        qx + spread * Math.sin(phi) * Math.cos(theta),
        qy + spread * Math.sin(phi) * Math.sin(theta),
        qz + spread * Math.cos(phi),
      );
      psi.push(px, py, pz);
      traits.push(delta * (m === 0 ? 1 : 0.92 - 0.25 * rand()), m === 0 ? 0 : 1, rand(), rand());
    }
  }
  // The marked galaxy is drawn as a large spiral on its own, not as a cluster member.
  traits[4 * MILKY_WAY_INDEX + 1] = 0;
  traits[4 * MILKY_WAY_INDEX + 2] = 0.86;
  traits[4 * MILKY_WAY_INDEX + 3] = 0.3;

  const top = peaks[0]!.index;
  return {
    count: origin.length / 3,
    origin: new Float32Array(origin),
    psi: new Float32Array(psi),
    traits: new Float32Array(traits),
    boost,
    topOrigin: latticeOf(top),
    topPsi: psiOf(top),
  };
}
