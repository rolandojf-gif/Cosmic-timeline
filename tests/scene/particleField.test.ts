import { describe, expect, it } from 'vitest';
import { PLANCK2018 } from '../../src/physics';
import { createCosmicWeb } from '../../src/scene/cosmicWeb';
import { BLOCK, createParticleField, toHalf, visibleBlocks } from '../../src/scene/particleField';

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
const field = createParticleField(web);

function fromHalf(h: number): number {
  const exponent = (h >> 10) & 31;
  const mantissa = h & 1023;
  const size = exponent === 0 ? mantissa * 2 ** -24 : (1 + mantissa / 1024) * 2 ** (exponent - 15);
  return h & 0x8000 ? -size : size;
}

/** Displacement interpolated as the GPU does, between the cells around q. */
function psiAt(q: readonly number[]): number[] {
  const base = q.map((v) => Math.floor(v * n));
  const part = q.map((v, i) => v * n - base[i]!);
  const out = [0, 0, 0];
  for (let corner = 0; corner < 8; corner++) {
    const at = [0, 1, 2].map((axis) => (base[axis]! + ((corner >> axis) & 1)) & (n - 1));
    const weight = [0, 1, 2].reduce((w, axis) => w * ((corner >> axis) & 1 ? part[axis]! : 1 - part[axis]!), 1);
    const index = at[0]! + n * (at[1]! + n * at[2]!);
    for (let axis = 0; axis < 3; axis++) out[axis]! += weight * web.displacement[3 * index + axis]!;
  }
  return out;
}

describe('half floats', () => {
  it('round to the nearest value of eleven significant bits', () => {
    for (const v of [0, 1, -1, 0.5, 0.0313, -0.0471, 3.1416, -7.77, 1e-4, 65504]) {
      expect(Math.abs(fromHalf(toHalf(v)) - v)).toBeLessThanOrEqual(Math.max(Math.abs(v) * 2 ** -11, 2 ** -25));
    }
    expect(fromHalf(toHalf(1e9))).toBe(65504);
  });
});

describe('particle field', () => {
  it('stores the displacement and the deformation of every cell', () => {
    for (const i of [0, 1234, n ** 3 - 1]) {
      for (let axis = 0; axis < 3; axis++) {
        expect(fromHalf(field.psi[4 * i + axis]!)).toBeCloseTo(web.displacement[3 * i + axis]!, 4);
        expect(Math.abs(fromHalf(field.lambda[4 * i + axis]!) - web.eigenvalues[3 * i + axis]!)).toBeLessThan(0.005);
      }
    }
  });

  it('skips no particle that could reach the screen', () => {
    // Directions of a view cone and particles of every block, moved to D.
    const observer = [0.31, 0.62, 0.48] as const;
    const tilt = Math.SQRT1_2;
    const planes = [[tilt, 0, -tilt], [-tilt, 0, -tilt], [0, tilt, -tilt], [0, -tilt, -tilt]] as const;
    const reach = 0.48;
    const out = new Uint8Array(4 * (n / BLOCK) ** 3);
    const perAxis = n / BLOCK;
    let state = 9;
    const rand = (): number => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (const D of [0.05, 0.4, 1]) {
      const count = visibleBlocks(field, D, observer, planes, reach, 0, out);
      const kept = new Set(Array.from({ length: count }, (_, i) => out[4 * i]! + perAxis * (out[4 * i + 1]! + perAxis * out[4 * i + 2]!)));
      let seen = 0;
      for (let trial = 0; trial < 20_000; trial++) {
        const q = [rand(), rand(), rand()];
        const psi = psiAt(q);
        const rel = q.map((v, axis) => {
          const x = v + D * psi[axis]! - observer[axis]!;
          return x - Math.floor(x + 0.5);
        });
        const inside = Math.hypot(...rel) < reach && planes.every((p) => p[0] * rel[0]! + p[1] * rel[1]! + p[2] * rel[2]! > 0);
        if (!inside) continue;
        seen++;
        const block = q.map((v) => Math.floor(v * perAxis));
        expect(kept.has(block[0]! + perAxis * (block[1]! + perAxis * block[2]!))).toBe(true);
      }
      expect(seen).toBeGreaterThan(1000);
    }
  });

  it('skips most of a finer field', () => {
    // Blocks of the real field are a sixteenth of the box; here a stand-in
    // without displacement is enough to check the geometry.
    const perAxis = 16;
    const spheres = new Float32Array(4 * perAxis ** 3);
    for (let b = 0; b < perAxis ** 3; b++) {
      spheres.set([((b % perAxis) + 0.5) / perAxis, ((Math.floor(b / perAxis) % perAxis) + 0.5) / perAxis, (Math.floor(b / perAxis ** 2) + 0.5) / perAxis, 0.0541], 4 * b);
    }
    const wide = Math.atan(0.9255);
    const high = Math.atan(0.5206);
    const planes = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => {
      const angle = x ? wide : high;
      return [x! * Math.cos(angle), y! * Math.cos(angle), -Math.sin(angle)] as [number, number, number];
    });
    const out = new Uint8Array(4 * perAxis ** 3);
    const count = visibleBlocks({ n: 128, spheres, drift: new Float32Array(4 * perAxis ** 3) }, 1, [0.5, 0.5, 0.5], planes, 0.48, 0.034, out);
    expect(count / perAxis ** 3).toBeLessThan(0.2);
    expect(count).toBeGreaterThan(200);
  });
});
