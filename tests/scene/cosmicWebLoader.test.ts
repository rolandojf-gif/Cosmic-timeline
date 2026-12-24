import { describe, expect, it } from 'vitest';
import { PLANCK2018 } from '../../src/physics';
import { loadCosmicWeb } from '../../src/scene/cosmicWebLoader';
import type { CosmicWebRequest, MatterField } from '../../src/scene/cosmicWebBuild';
import { DENSITY_PAIRS, type DensityPair } from '../../src/scene/densityVolume';
import { MILKY_WAY_INDEX } from '../../src/scene/galaxyField';
import { BLOCK } from '../../src/scene/particleField';

const n = 16;
const request: CosmicWebRequest = {
  spectrum: {
    omegaM: PLANCK2018.omegaM,
    h: PLANCK2018.H0 / 100,
    omegaBh2: PLANCK2018.omegaBh2,
    TCMB0: PLANCK2018.TCMB0,
    ns: PLANCK2018.ns,
    sigma8: PLANCK2018.sigma8,
  },
  options: { n, boxMpcH: 200, smoothingMpcH: 2.5, seed: 11 },
  dFirstStars: 0.049,
};

describe('loadCosmicWeb', () => {
  it('delivers the matter first and then every density volume, in order', async () => {
    const order: string[] = [];
    let matter: MatterField | undefined;
    const volumes: DensityPair[] = [];
    await loadCosmicWeb(request, {
      onMatter: (m) => {
        order.push('matter');
        matter = m;
      },
      onDensity: (d) => {
        order.push(`density${d.pair}`);
        volumes.push(d);
      },
    });
    expect(order).toEqual(['matter', ...Array.from({ length: DENSITY_PAIRS }, (_, i) => `density${i}`)]);
    expect(matter!.particles.psi).toHaveLength(4 * n ** 3);
    expect(matter!.particles.spheres).toHaveLength(4 * (n / BLOCK) ** 3);
    expect(matter!.galaxies.origin).toHaveLength(3 * matter!.galaxies.count);
    for (const v of volumes) expect(v.data).toHaveLength(2 * n ** 3);
  });

  it('marks one spiral that is not a cluster member, next to the richest peak', async () => {
    let matter: MatterField | undefined;
    await loadCosmicWeb(request, { onMatter: (m) => { matter = m; }, onDensity: () => {} });
    const { traits, origin, topOrigin } = matter!.galaxies;
    expect(traits[4 * MILKY_WAY_INDEX + 1]).toBe(0);
    expect(traits[4 * MILKY_WAY_INDEX + 3]).toBeLessThan(0.62);
    for (let axis = 0; axis < 3; axis++) {
      expect(Math.abs(origin[3 * MILKY_WAY_INDEX + axis]! - topOrigin[axis]!)).toBeLessThan(0.02);
    }
  });

  it('rejects when aborted beforehand', async () => {
    const abort = new AbortController();
    abort.abort();
    await expect(loadCosmicWeb(request, { onMatter: () => {}, onDensity: () => {}, signal: abort.signal })).rejects.toThrow('Aborted');
  });
});
