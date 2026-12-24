// Density volumes of the cosmic web, so that the scene can draw matter as one
// continuous medium from recombination to today. Pure: no three.js, no DOM;
// runs in the cosmic-web worker.
//
// Each volume is the same Zel'dovich field (cosmicWeb.ts) at one value of the
// growth factor: every grid particle is moved by D ψ(q) and its mass deposited
// with the cloud-in-cell scheme (Hockney & Eastwood 1981). Between two
// consecutive phases matter moves about 1.5 cells rms, so the scene can blend
// the two nearest volumes without double images.
//
// What a voxel stores is a licence (`structure`): ln ρ divided by its own rms,
// so that every phase uses the full byte range. The real contrast grows from
// about 1e-3 at last scattering to tens today; how much of it is shown at each
// instant is decided in visualMap.ts, not here.

/** Growth factors D(a) of the volumes, from last scattering to today. */
export const DENSITY_PHASES: readonly number[] = [0.0012, 0.013, 0.049, 0.144, 0.27, 0.45, 0.7, 1];

/** Consecutive phases travel as pairs: one texture, two channels, one fetch. */
export const DENSITY_PAIRS = DENSITY_PHASES.length - 1;

/** Encoded range of ln ρ / rms: byte 0 is -RANGE_LOW, byte 255 is RANGE_HIGH. */
export const RANGE_LOW = 3;
export const RANGE_HIGH = 6;

/** Density floor in units of the mean, below which ln ρ is not resolved. */
const RHO_FLOOR = 0.03;

/** Levels stored in each table of coarse quantiles. */
export const QUANTILE_STEPS = 32;

export interface PhasePosition {
  /** Index of the pair (phases `pair` and `pair + 1`). */
  readonly pair: number;
  /** Weight of the second phase of the pair, 0 to 1. */
  readonly mix: number;
}

/** Which pair to sample at growth D, and how to blend it. Linear in D, like the displacement. */
export function phaseAt(growthD: number): PhasePosition {
  const last = DENSITY_PHASES.length - 1;
  if (growthD <= DENSITY_PHASES[0]!) return { pair: 0, mix: 0 };
  if (growthD >= DENSITY_PHASES[last]!) return { pair: last - 1, mix: 1 };
  let pair = 0;
  while (growthD > DENSITY_PHASES[pair + 1]!) pair++;
  const from = DENSITY_PHASES[pair]!;
  return { pair, mix: (growthD - from) / (DENSITY_PHASES[pair + 1]! - from) };
}

/** Cloud-in-cell density (mean 1) of the n³ grid particles displaced by D ψ. */
export function depositDensity(displacement: Float32Array, n: number, growthD: number): Float32Array {
  const rho = new Float32Array(n * n * n);
  const mask = n - 1;
  const scale = growthD * n;
  let i = 0;
  for (let k = 0; k < n; k++) {
    for (let j = 0; j < n; j++) {
      for (let c = 0; c < n; c++, i += 3) {
        const x = c + scale * displacement[i]!;
        const y = j + scale * displacement[i + 1]!;
        const z = k + scale * displacement[i + 2]!;
        const fx0 = Math.floor(x);
        const fy0 = Math.floor(y);
        const fz0 = Math.floor(z);
        const fx = x - fx0;
        const fy = y - fy0;
        const fz = z - fz0;
        // n is a power of two (enforced by fft3d), so & wraps negatives too.
        const x0 = fx0 & mask;
        const x1 = (fx0 + 1) & mask;
        const y0 = (fy0 & mask) * n;
        const y1 = ((fy0 + 1) & mask) * n;
        const z0 = (fz0 & mask) * n * n;
        const z1 = ((fz0 + 1) & mask) * n * n;
        const a = (1 - fy) * (1 - fz);
        const b = fy * (1 - fz);
        const d = (1 - fy) * fz;
        const e = fy * fz;
        rho[x0 + y0 + z0]! += (1 - fx) * a;
        rho[x1 + y0 + z0]! += fx * a;
        rho[x0 + y1 + z0]! += (1 - fx) * b;
        rho[x1 + y1 + z0]! += fx * b;
        rho[x0 + y0 + z1]! += (1 - fx) * d;
        rho[x1 + y0 + z1]! += fx * d;
        rho[x0 + y1 + z1]! += (1 - fx) * e;
        rho[x1 + y1 + z1]! += fx * e;
      }
    }
  }
  return rho;
}

/** Periodic [1 2 1]/4 smoothing along the three axes, which hides the particle grid. */
export function smoothPeriodic(field: Float32Array, n: number): Float32Array {
  const mask = n - 1;
  let from: Float32Array = field;
  let to: Float32Array = new Float32Array(field.length);
  for (const stride of [1, n, n * n]) {
    for (let i = 0; i < from.length; i++) {
      const at = Math.floor(i / stride) & mask;
      const before = at === 0 ? i + mask * stride : i - stride;
      const after = at === mask ? i - mask * stride : i + stride;
      to[i] = 0.25 * from[before]! + 0.5 * from[i]! + 0.25 * from[after]!;
    }
    const next = from === field ? new Float32Array(field.length) : from;
    from = to;
    to = next;
  }
  return from;
}

/** ln ρ over its rms, in bytes. */
export function encodeDensity(rho: Float32Array): Uint8Array<ArrayBuffer> {
  const log = new Float32Array(rho.length);
  let sum = 0;
  for (let i = 0; i < rho.length; i++) {
    const v = Math.log(Math.max(rho[i]!, RHO_FLOOR));
    log[i] = v;
    sum += v;
  }
  const mean = sum / rho.length;
  let square = 0;
  for (let i = 0; i < log.length; i++) square += (log[i]! - mean) ** 2;
  const rms = Math.sqrt(square / log.length) || 1;
  const out = new Uint8Array(rho.length);
  const gain = 255 / (RANGE_LOW + RANGE_HIGH);
  for (let i = 0; i < log.length; i++) {
    const code = ((log[i]! - mean) / rms + RANGE_LOW) * gain;
    out[i] = code <= 0 ? 0 : code >= 255 ? 255 : Math.round(code);
  }
  return out;
}

/**
 * Quantiles of the volume averaged over blocks of `block`³ voxels (what the
 * GPU reads from mip level log2(block)), in [0, 1]. The scene uses them to
 * place the edge of the ionised regions so that they fill exactly the volume
 * fraction the model gives.
 */
export function coarseQuantiles(bytes: Uint8Array, n: number, block: number): Float32Array {
  const m = n / block;
  const sums = new Float32Array(m * m * m);
  for (let k = 0, i = 0; k < n; k++) {
    for (let j = 0; j < n; j++) {
      const row = m * (Math.floor(j / block) + m * Math.floor(k / block));
      for (let c = 0; c < n; c++, i++) sums[row + Math.floor(c / block)]! += bytes[i]!;
    }
  }
  sums.sort();
  const out = new Float32Array(QUANTILE_STEPS + 1);
  const norm = 1 / (255 * block * block * block);
  for (let q = 0; q <= QUANTILE_STEPS; q++) {
    out[q] = sums[Math.round((q / QUANTILE_STEPS) * (sums.length - 1))]! * norm;
  }
  return out;
}

/** Value that a fraction `share` of the volume exceeds, from a quantile table. */
export function exceededBy(quantiles: Float32Array, share: number): number {
  const at = (1 - Math.min(1, Math.max(0, share))) * QUANTILE_STEPS;
  const low = Math.min(QUANTILE_STEPS - 1, Math.floor(at));
  return quantiles[low]! + (at - low) * (quantiles[low + 1]! - quantiles[low]!);
}

/** Two consecutive phases interleaved for a two-channel texture. */
export function interleave(first: Uint8Array, second: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(2 * first.length);
  for (let i = 0; i < first.length; i++) {
    out[2 * i] = first[i]!;
    out[2 * i + 1] = second[i]!;
  }
  return out;
}

export interface DensityPair {
  readonly pair: number;
  readonly n: number;
  readonly data: Uint8Array<ArrayBuffer>;
  /** Coarse quantiles of the first and second phase. */
  readonly quantiles: readonly [Float32Array, Float32Array];
}

/** Phases before this growth are smoothed; later ones keep their sharp filaments. */
const SMOOTH_BELOW = 0.2;

/** Voxels per side of the blocks behind the ionised regions, as a share of n. */
export const BUBBLE_MIP = 3;

/** Yields the pairs one at a time, so that the scene can start before the last one. */
export function* densityPairs(displacement: Float32Array, n: number): Generator<DensityPair> {
  let previous: { bytes: Uint8Array; quantiles: Float32Array } | null = null;
  for (const [index, growthD] of DENSITY_PHASES.entries()) {
    const rho = depositDensity(displacement, n, growthD);
    // Early on, matter is barely displaced and the particle grid would show.
    const bytes = encodeDensity(growthD < SMOOTH_BELOW ? smoothPeriodic(rho, n) : rho);
    const quantiles = coarseQuantiles(bytes, n, 1 << BUBBLE_MIP);
    if (previous) {
      yield {
        pair: index - 1,
        n,
        data: interleave(previous.bytes, bytes),
        quantiles: [previous.quantiles, quantiles],
      };
    }
    previous = { bytes, quantiles };
  }
}
