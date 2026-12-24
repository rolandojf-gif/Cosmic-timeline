import { describe, expect, it } from 'vitest';
import { PLANCK2018 } from '../../src/physics';
import { createCosmicWeb } from '../../src/scene/cosmicWeb';
import {
  DENSITY_PAIRS,
  DENSITY_PHASES,
  QUANTILE_STEPS,
  RANGE_HIGH,
  RANGE_LOW,
  coarseQuantiles,
  densityPairs,
  depositDensity,
  encodeDensity,
  exceededBy,
  phaseAt,
  smoothPeriodic,
} from '../../src/scene/densityVolume';

const n = 32;
const web = createCosmicWeb(
  {
    omegaM: PLANCK2018.omegaM,
    h: PLANCK2018.H0 / 100,
    omegaBh2: PLANCK2018.omegaBh2,
    TCMB0: PLANCK2018.TCMB0,
    ns: PLANCK2018.ns,
    sigma8: PLANCK2018.sigma8,
  },
  { n, boxMpcH: 200, smoothingMpcH: 6, seed: 11 },
);
const mean = (f: ArrayLike<number>): number => Array.from(f).reduce((s, x) => s + x, 0) / f.length;
const rms = (f: ArrayLike<number>): number => {
  const m = mean(f);
  return Math.sqrt(Array.from(f).reduce((s, x) => s + (x - m) ** 2, 0) / f.length);
};

describe('phases', () => {
  it('run in order from last scattering to today', () => {
    expect(DENSITY_PHASES.at(-1)).toBe(1);
    for (let i = 1; i < DENSITY_PHASES.length; i++) expect(DENSITY_PHASES[i]!).toBeGreaterThan(DENSITY_PHASES[i - 1]!);
  });

  it('blend continuously and recover D by interpolation', () => {
    expect(phaseAt(0)).toEqual({ pair: 0, mix: 0 });
    expect(phaseAt(1)).toEqual({ pair: DENSITY_PAIRS - 1, mix: 1 });
    for (let i = 0; i <= 500; i++) {
      const D = 0.0012 + (1 - 0.0012) * (i / 500);
      const { pair, mix } = phaseAt(D);
      expect(mix).toBeGreaterThanOrEqual(0);
      expect(mix).toBeLessThanOrEqual(1);
      expect(DENSITY_PHASES[pair]! * (1 - mix) + DENSITY_PHASES[pair + 1]! * mix).toBeCloseTo(D, 12);
    }
  });
});

describe('deposited density', () => {
  it('conserves mass at every phase and is uniform without displacement', () => {
    for (const D of DENSITY_PHASES) expect(mean(depositDensity(web.displacement, n, D))).toBeCloseTo(1, 5);
    expect(rms(depositDensity(web.displacement, n, 0))).toBe(0);
  });

  it('reproduces the linear contrast D δ while the field is linear', () => {
    const D = 0.01;
    const rho = depositDensity(web.displacement, n, D);
    let cross = 0;
    let own = 0;
    for (let i = 0; i < rho.length; i++) {
      cross += (rho[i]! - 1) * D * web.delta[i]!;
      own += (D * web.delta[i]!) ** 2;
    }
    // Cloud-in-cell damps the smallest waves a little, hence slightly below 1.
    expect(cross / own).toBeGreaterThan(0.85);
    expect(cross / own).toBeLessThan(1.02);
  });

  it('grows in contrast from phase to phase', () => {
    let previous = 0;
    for (const D of DENSITY_PHASES) {
      const now = rms(depositDensity(web.displacement, n, D));
      expect(now).toBeGreaterThan(previous);
      previous = now;
    }
  });

  it('moves matter by less than about 1.5 cells between phases on the desktop grid', () => {
    let sum = 0;
    for (const x of web.displacement) sum += x * x;
    const cells = Math.sqrt((3 * sum) / web.displacement.length) * 128;
    for (let i = 1; i < DENSITY_PHASES.length; i++) {
      expect(cells * (DENSITY_PHASES[i]! - DENSITY_PHASES[i - 1]!)).toBeLessThan(1.6);
    }
  });

  it('smooths periodically without losing mass', () => {
    const spike = new Float32Array(n * n * n);
    spike[0] = 1;
    const smooth = smoothPeriodic(spike, n);
    expect(mean(smooth) * smooth.length).toBeCloseTo(1, 6);
    expect(smooth[0]).toBeCloseTo(0.125, 6);
    expect(smooth[n - 1]).toBeCloseTo(0.0625, 6);
    expect(smooth[n * n * (n - 1)]).toBeCloseTo(0.0625, 6);
    expect(spike[0]).toBe(1);
  });
});

describe('encoding', () => {
  it('uses the same range at every phase, centred on the mean', () => {
    const centre = (255 * RANGE_LOW) / (RANGE_LOW + RANGE_HIGH);
    for (const D of DENSITY_PHASES) {
      const bytes = encodeDensity(depositDensity(web.displacement, n, D));
      expect(Math.abs(mean(bytes) - centre)).toBeLessThan(3);
      expect(rms(bytes)).toBeGreaterThan(24);
      expect(rms(bytes)).toBeLessThan(31);
    }
  });

  it('gives a threshold that the requested share of the coarse volume exceeds', () => {
    const block = 4;
    const bytes = encodeDensity(depositDensity(web.displacement, n, 0.144));
    const table = coarseQuantiles(bytes, n, block);
    expect(table).toHaveLength(QUANTILE_STEPS + 1);
    const m = n / block;
    const coarse = new Float32Array(m ** 3);
    for (let i = 0; i < bytes.length; i++) {
      const x = Math.floor((i % n) / block);
      const y = Math.floor((Math.floor(i / n) % n) / block);
      const z = Math.floor(Math.floor(i / (n * n)) / block);
      coarse[x + m * (y + m * z)]! += bytes[i]! / (255 * block ** 3);
    }
    for (const share of [0.1, 0.5, 0.9]) {
      const threshold = exceededBy(table, share);
      const above = coarse.filter((v) => v > threshold).length / coarse.length;
      expect(Math.abs(above - share)).toBeLessThan(0.03);
    }
    expect(exceededBy(table, 0)).toBe(table[QUANTILE_STEPS]);
    expect(exceededBy(table, 1)).toBe(table[0]);
  });
});

describe('pairs', () => {
  it('arrive in order and share the phase between neighbours', () => {
    const pairs = [...densityPairs(web.displacement, n)];
    expect(pairs.map((p) => p.pair)).toEqual([...Array(DENSITY_PAIRS).keys()]);
    for (let i = 1; i < pairs.length; i++) {
      for (let v = 0; v < 500; v++) expect(pairs[i]!.data[2 * v]).toBe(pairs[i - 1]!.data[2 * v + 1]);
      expect(pairs[i]!.quantiles[0]).toBe(pairs[i - 1]!.quantiles[1]);
    }
  });
});
