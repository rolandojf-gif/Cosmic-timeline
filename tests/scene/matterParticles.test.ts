import { describe, expect, it } from 'vitest';
import { PLANCK2018 } from '../../src/physics';
import { createCosmicWeb } from '../../src/scene/cosmicWeb';
import { sampleParticles } from '../../src/scene/matterParticles';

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

describe('drawn particles', () => {
  const target = n ** 3 / 4;
  const sample = sampleParticles(web, target);

  it('are about as many as asked for, and the same every time', () => {
    expect(Math.abs(sample.count / target - 1)).toBeLessThan(0.03);
    expect(sampleParticles(web, target).origin).toEqual(sample.origin);
  });

  it('carry weights that keep the light of dense and empty halves unbiased', () => {
    const cell = (at: number, axis: number): number => Math.min(n - 1, Math.floor((sample.origin[4 * at + axis]! / 65535) * n));
    let dense = 0;
    let total = 0;
    let denseCount = 0;
    for (let p = 0; p < sample.count; p++) {
      const index = cell(p, 0) + n * (cell(p, 1) + n * cell(p, 2));
      const weight = sample.origin[4 * p + 3]! / 65535;
      expect(weight).toBeGreaterThan(0);
      total += weight;
      if (web.delta[index]! > 0) {
        dense += weight;
        denseCount++;
      }
    }
    const share = web.delta.filter((d) => d > 0).length / web.delta.length;
    expect(Math.abs(dense / total - share)).toBeLessThan(0.02);
    // More points where the detail is.
    expect(denseCount / sample.count).toBeGreaterThan(share + 0.05);
  });
});
