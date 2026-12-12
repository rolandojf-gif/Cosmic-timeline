import { describe, expect, it } from 'vitest';
import { PLANCK2018 } from '../../src/physics';
import { createCosmicWeb } from '../../src/scene/cosmicWeb';
import { buildGalaxies } from '../../src/scene/scene';
import { GALAXIES_FRAGMENT_SHADER } from '../../src/scene/sceneShaders';

describe('buildGalaxies Milky Way target', () => {
  it('renders the marked Milky Way galaxy as a luminous spiral disk at its exact cluster-member position', () => {
    const n = 16;
    const web = createCosmicWeb(
      {
        omegaM: PLANCK2018.omegaM,
        h: PLANCK2018.H0 / 100,
        omegaBh2: PLANCK2018.omegaBh2,
        TCMB0: PLANCK2018.TCMB0,
        ns: PLANCK2018.ns,
        sigma8: PLANCK2018.sigma8,
      },
      { n, boxMpcH: 200, smoothingMpcH: 2.5, seed: 11 },
    );
    const { geometry, targetQ, targetPsi } = buildGalaxies(web, 0.05, n);
    const pos = geometry.getAttribute('position');
    const psi = geometry.getAttribute('aPsi');
    const data = geometry.getAttribute('aData');

    // Exact 3D position preserved for member index 2 (gal[6..8])
    expect(targetQ.x).toBeCloseTo(pos.getX(2), 6);
    expect(targetQ.y).toBeCloseTo(pos.getY(2), 6);
    expect(targetQ.z).toBeCloseTo(pos.getZ(2), 6);
    expect(targetPsi.x).toBeCloseTo(psi.getX(2), 6);
    expect(targetPsi.y).toBeCloseTo(psi.getY(2), 6);
    expect(targetPsi.z).toBeCloseTo(psi.getZ(2), 6);

    // Shader criterion: bool spiral = vKind < 0.62 && vMember < 0.5;
    expect(GALAXIES_FRAGMENT_SHADER).toContain('bool spiral = vKind < 0.62 && vMember < 0.5;');
    const vMember = data.getY(2);
    const vSeed = data.getZ(2);
    const vKind = data.getW(2);
    expect(vMember).toBe(0);
    expect(vKind).toBeLessThan(0.62);
    expect(vSeed).toBeGreaterThan(0.5);

    // Other cluster members remain cluster members (vMember = 1)
    expect(data.getY(1)).toBe(1);
    expect(data.getY(3)).toBe(1);

    geometry.dispose();
  });
});
