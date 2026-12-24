// The physical data → visual parameters map: what comes from the model, what
// stays inside its declared licence, and what never reaches the GPU.

import { describe, expect, it } from 'vitest';
import {
  DRAPER_POINT_K,
  JULIAN_YEAR,
  ELECTROWEAK_CROSSOVER_GEV,
  PLANCK2018_DERIVED,
  createCosmology,
  gevToKelvin,
} from '../../src/physics';
import { blackbodySrgb } from '../../src/scene/blackbody';
import { GLOW_AT_ELECTROWEAK, SPECULATIVE_COLOUR, createVisualMap, needsCosmicWeb, type VisualState } from '../../src/scene/visualMap';
import { EPOCHS, resolveEpochs } from '../../src/timeline';

const cosmology = createCosmology();
const epochs = resolveEpochs(cosmology, EPOCHS);
const map = createVisualMap(cosmology, epochs);
const at = (id: string) => epochs.find((e) => e.id === id)!.anchor;
const state = (id: string): VisualState => map.visualState(at(id));
const tLast = cosmology.timeAtRedshift(PLANCK2018_DERIVED.zStar.value);
const tEW = cosmology.timeAtTemperature(gevToKelvin(ELECTROWEAK_CROSSOVER_GEV));
const sweep = (n: number) => Array.from({ length: n + 1 }, (_, i) => tEW * (cosmology.age / tEW) ** (i / n));

describe('visual map', () => {
  it('uses no model value in the speculative tier', () => {
    for (const id of ['planck', 'inflation']) {
      const s = state(id);
      expect(s.speculative).toBe(true);
      expect(s.colour).toEqual(SPECULATIVE_COLOUR);
      expect([s.growthD, s.gasLevel, s.cmbLevel, s.matterLevel, s.galaxiesVisible]).toEqual([0, 0, 0, 0, 0]);
      expect(needsCosmicWeb(s)).toBe(false);
    }
  });

  it('stretches the Planck grain until inflation leaves it smooth, then lights the whole field', () => {
    const planck = state('planck');
    const smooth = map.visualState(9e-33);
    expect(planck.grain).toBeGreaterThan(0.7);
    expect(planck.shimmer).toBeGreaterThan(0.8);
    expect(state('inflation').grain).toBeLessThan(planck.grain);
    expect(state('inflation').grainScale).toBeLessThan(planck.grainScale);
    expect(smooth.grain).toBeLessThan(0.25);
    expect(smooth.grainScale).toBeLessThan(0);

    // Reheating: brighter than anything before or after, opaque and even.
    const reheating = map.visualState(1e-30);
    expect(reheating.speculative).toBe(true);
    expect(reheating.intensity).toBeGreaterThan(state('quarks').intensity * 1.8);
    expect(reheating.haze).toBe(1);
    expect(reheating.grain).toBeLessThan(0.25);
  });

  it('keeps the speculative tier free of violet', () => {
    for (const id of ['planck', 'inflation']) {
      const [r, g, b] = state(id).colour;
      expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(0.1);
      expect(g).toBeGreaterThanOrEqual(r);
    }
  });

  it('ends the reheating cool-down on the quark-plasma state, without a jump', () => {
    const before = map.visualState(tEW * 0.999);
    const after = map.visualState(tEW);
    expect(before.speculative).toBe(true);
    expect(after.speculative).toBe(false);
    expect(after.intensity).toBeCloseTo(GLOW_AT_ELECTROWEAK, 6);
    for (const key of ['intensity', 'grain', 'grainScale', 'shimmer', 'spark', 'haze'] as const) {
      expect(Math.abs(before[key] - after[key]), key).toBeLessThan(0.02);
    }
  });

  it('calms the opaque plasma with temperature alone: no step at the QCD crossover', () => {
    const [quarks, hadrons, nuclei] = [state('quarks'), state('hadrons'), state('nucleosynthesis')];
    for (const key of ['intensity', 'grain', 'shimmer', 'spark'] as const) {
      expect(quarks[key], key).toBeGreaterThan(hadrons[key]);
      expect(hadrons[key], key).toBeGreaterThan(nuclei[key]);
    }
    expect(nuclei.spark).toBeLessThan(0.02);
    const tQcd = at('hadrons');
    for (const key of ['intensity', 'grain', 'shimmer', 'spark'] as const) {
      expect(Math.abs(map.visualState(tQcd * 0.99)[key] - map.visualState(tQcd * 1.01)[key]), key).toBeLessThan(0.005);
    }
  });

  it('leaves the black-body hue alone while the plasma is opaque', () => {
    for (const id of ['quarks', 'hadrons', 'nucleosynthesis']) expect(state(id).saturation).toBe(1);
  });

  it('distinguishes reionization (50% ionized, peak bubbles) from firstStars and milkyWay (~98% ionized)', () => {
    const fs = state('firstStars');
    const reion = state('reionization');
    const mw = state('milkyWay');
    const today = state('today');

    expect(fs.ionizedFraction).toBeLessThan(1e-6);
    expect(fs.reionBubbles).toBe(0);

    expect(reion.ionizedFraction).toBeCloseTo(0.5, 4);
    expect(reion.reionBubbles).toBeCloseTo(1.0, 4);

    expect(mw.ionizedFraction).toBeGreaterThan(0.95);
    expect(mw.reionBubbles).toBeLessThan(0.1);

    expect(today.ionizedFraction).toBeGreaterThan(0.9999);
    expect(today.reionBubbles).toBe(0);
  });

  it('takes the colour from the black body at the model temperature', () => {
    const T = cosmology.stateAt(at('recombination')).physical!.temperatureK;
    expect(state('recombination').colour).toEqual(blackbodySrgb(T));
  });

  it('holds the hue at its Draper-point value where the glow is off', () => {
    // The colour-matching fit tails give meaningless hues far below the Draper
    // point (pure green at tens of kelvin); the glow is zero there anyway.
    const draper = blackbodySrgb(DRAPER_POINT_K);
    expect(state('darkAges').colour).toEqual(draper);
    expect(state('today').colour).toEqual(draper);
    // A dull red: red is the brightest channel, blue almost absent.
    expect(draper[0]).toBeCloseTo(1, 12);
    expect(draper[2]).toBeLessThan(0.1);
  });

  it('is opaque until last scattering and transparent well after it', () => {
    expect(map.visualState(tLast * 0.94).haze).toBe(1);
    // Just before the stop the uniform glow thins, but only onto the surface of
    // last scattering, which is itself opaque: no gas, point or galaxy shows.
    for (const share of [0.96, 0.98, 0.999]) {
      const s = map.visualState(tLast * share);
      expect([s.gasLevel, s.matterLevel, s.galaxiesVisible]).toEqual([0, 0, 0]);
      expect(s.haze + s.cmbLevel).toBeGreaterThan(0.8);
    }
    expect(state('darkAges').haze).toBe(0);
  });

  it('switches the radiation glow off below the Draper point and hands over to the neutral gas', () => {
    const tDraper = cosmology.timeAtTemperature(DRAPER_POINT_K);
    const cold = map.visualState(tDraper * 1.01);
    expect([cold.intensity, cold.cmbLevel]).toEqual([0, 0]);
    expect(cold.gasLevel).toBeGreaterThan(0);
    const warm = map.visualState(tDraper * 0.5);
    expect(warm.intensity).toBeGreaterThan(0);
    expect(warm.gasLevel).toBeGreaterThan(0);
    expect(state('darkAges').gasLevel).toBeGreaterThan(0);
    expect(state('hadrons').gasLevel).toBe(0);
  });

  it('only ever passes finite, small dimensionless values', () => {
    for (const t of sweep(300)) {
      const s = map.visualState(t);
      for (const v of [s.haze, s.shimmer, s.spark, s.cmbLevel, s.growthD, s.matterSoft, s.ionizedFraction, s.reionBubbles, s.galaxiesVisible, ...s.colour]) {
        expect(v, `t = ${t}`).toBeGreaterThanOrEqual(0);
        expect(v, `t = ${t}`).toBeLessThanOrEqual(1);
      }
      for (const v of Object.values(s)) {
        if (typeof v === 'number') expect(Math.abs(v), `t = ${t}`).toBeLessThan(50);
      }
    }
  });

  it('grows structure monotonically with D(a), up to 1 today', () => {
    let previous = 0;
    for (const t of sweep(300)) {
      const D = map.visualState(t).growthD;
      expect(D).toBeGreaterThanOrEqual(previous);
      previous = D;
    }
    expect(state('today').growthD).toBeCloseTo(1, 6);
    expect(map.growth).toBeCloseTo(1 / cosmology.scaleFactorAtTime(tEW), -10);
  });
});

describe('illustrative structure at the stops', () => {
  it('cross-fades local close-ups at the original anchors and clears them by today', () => {
    for (const epoch of epochs) {
      const view = state(epoch.id);
      expect(view.solarDisc).toBe(epoch.id === 'solarSystem' ? 1 : 0);
      expect(view.protoEarth).toBe(epoch.id === 'earth' ? 1 : 0);
    }
    const mid = map.visualState((at('solarSystem') + at('earth')) / 2);
    expect(mid.solarDisc).toBeCloseTo(0.5);
    expect(mid.protoEarth).toBeCloseTo(0.5);
  });
});

describe('milestone visibility', () => {
  it('reveals the patches of last scattering in the final five percent before their stop', () => {
    const anchor = at('recombination');
    expect(map.visualState(anchor * 0.949).cmbLevel).toBe(0);
    expect(map.visualState(anchor * 0.975).cmbLevel).toBeGreaterThan(0);
    expect(state('recombination').cmbLevel).toBeGreaterThan(map.visualState(anchor * 0.975).cmbLevel);
  });

  it('peaks at the actual reheating milestone', () => {
    expect(map.visualState(9.4e-33).intensity).toBeLessThan(0.2);
    expect(map.visualState(1e-32).intensity).toBeGreaterThan(1);
  });

  it('keeps points and galaxies off until the exact ignition frame', () => {
    for (const t of [at('recombination'), 738000 * JULIAN_YEAR, at('darkAges'), at('firstStars') * 0.99999]) {
      const s = map.visualState(t);
      expect([s.matterLevel, s.galaxiesVisible]).toEqual([0, 0]);
    }
    expect(state('firstStars').matterLevel).toBeGreaterThan(0);
    expect(state('firstStars').galaxiesVisible).toBe(1);
  });

  it('carries the gas through ignition without a cut', () => {
    const before = map.visualState(at('firstStars') * 0.999);
    const after = state('firstStars');
    for (const key of ['gasLevel', 'gasFloor', 'gasPower', 'gasOpacity', 'gasDetail'] as const) {
      expect(Math.abs(before[key] - after[key]), key).toBeLessThan(0.03);
    }
    for (const tone of ['low', 'mid', 'high'] as const) {
      after.palette[tone].forEach((v, i) => expect(Math.abs(v - before.palette[tone][i]!)).toBeLessThan(0.01));
    }
  });

  it('approaches the Solar System gradually across the Milky Way segment', () => {
    const milky = at('milkyWay');
    const solar = at('solarSystem');
    const atShare = (share: number) => map.visualState(milky * (solar / milky) ** share).solarDisc;
    // Wide view at the Milky Way stop, then a slow log-time ramp with no
    // jump: strictly increasing, already visible mid-segment, complete
    // only at the solar stop itself.
    expect(atShare(0)).toBe(0);
    expect(atShare(0.3)).toBeGreaterThan(0);
    expect(atShare(0.5)).toBeGreaterThan(atShare(0.3));
    expect(atShare(0.5)).toBeLessThan(0.9);
    expect(atShare(0.8)).toBeGreaterThan(atShare(0.5));
    expect(atShare(1)).toBe(1);
    expect(state('solarSystem').orbitPhase).toBe(0);
    expect(state('earth').orbitPhase).toBe(1);
  });
});
