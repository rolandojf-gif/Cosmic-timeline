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
import { FOG_LEAD, REHEAT_FLASH, REHEAT_LIT_AT, createVisualMap, needsCosmicWeb, type MediumId, type VisualState } from '../../src/scene/visualMap';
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
      expect([s.growthD, s.gasLevel, s.cmbLevel, s.matterLevel, s.galaxiesVisible]).toEqual([0, 0, 0, 0, 0]);
      expect(needsCosmicWeb(s)).toBe(false);
    }
  });

  it('gives each speculative stop its own medium, one flowing into the next', () => {
    expect(state('planck').media).toMatchObject({ foam: 1, sheets: 0, ignition: 0, plasma: 0 });
    expect(state('planck').stretch).toBe(0);
    expect(state('inflation').media).toMatchObject({ sheets: 1, ignition: 0, plasma: 0 });
    // Inflation pulls the foam out before the sheets replace it.
    expect(map.visualState(1e-38).stretch).toBeGreaterThan(state('planck').stretch);
    expect(map.visualState(9e-34).sheetCalm).toBeGreaterThan(state('inflation').sheetCalm);

    // Reheating: brighter than anything before or after.
    const peak = map.visualState(10 ** -31);
    expect(peak.speculative).toBe(true);
    expect(peak.media.ignition).toBe(1);
    expect(peak.ignite).toBe(1);
    expect(peak.flash).toBeCloseTo(REHEAT_FLASH, 6);
  });

  it('always covers the opaque universe with some medium', () => {
    const opaque: MediumId[] = ['foam', 'sheets', 'ignition', 'plasma', 'firstLight'];
    for (let lg = -43.3; lg < Math.log10(at('recombination')); lg += 0.05) {
      const { media } = map.visualState(10 ** lg);
      expect(Math.max(...opaque.map((id) => media[id])), `10^${lg} s`).toBe(1);
    }
  });

  it('moves every parameter gradually along the whole timeline', () => {
    // A step of a six-hundredth of a decade, anywhere, may not show as a jump.
    // It ends at the Solar System: from there to the Earth is a thousandth of a
    // decade, which the approach (tested below) crosses in one transition.
    const keys = ['stretch', 'sheetCalm', 'ignite', 'flash', 'intensity', 'confined', 'calm', 'sparks', 'fog', 'gasLevel', 'exposure', 'bloomStrength', 'saturation'] as const;
    let previous = map.visualState(10 ** -43.3);
    for (let lg = -43.3; lg < Math.log10(at('solarSystem')); lg += 1 / 600) {
      const s = map.visualState(10 ** lg);
      for (const key of keys) expect(Math.abs(s[key] - previous[key]), `${key} at 10^${lg} s`).toBeLessThan(0.12);
      previous = s;
    }
  });

  it('ends the reheating cool-down on the quark-plasma state, without a jump', () => {
    const before = map.visualState(tEW * 0.999);
    const after = map.visualState(tEW);
    expect(before.speculative).toBe(true);
    expect(after.speculative).toBe(false);
    expect(before.media).toEqual(after.media);
    for (const key of ['intensity', 'flash', 'confined', 'calm', 'sparks', 'fog', 'exposure', 'bloomStrength', 'saturation'] as const) {
      expect(Math.abs(before[key] - after[key]), key).toBeLessThan(0.02);
    }
    before.colour.forEach((v, i) => expect(v).toBeCloseTo(after.colour[i]!, 6));
  });

  it('confines and calms the plasma with temperature: no step at the QCD crossover', () => {
    const [quarks, hadrons, nuclei] = [state('quarks'), state('hadrons'), state('nucleosynthesis')];
    expect([quarks.confined, hadrons.confined, nuclei.confined]).toEqual([0, 1, 1]);
    expect([quarks.calm, hadrons.calm, nuclei.calm]).toEqual([0, 0, 1]);
    expect(nuclei.sparks).toBe(1);
    expect(hadrons.sparks).toBeLessThan(0.02);
    const tQcd = at('hadrons');
    for (const key of ['intensity', 'confined', 'calm', 'sparks'] as const) {
      expect(Math.abs(map.visualState(tQcd * 0.99)[key] - map.visualState(tQcd * 1.01)[key]), key).toBeLessThan(0.005);
    }
  });

  it('gives the plasma stops the hue of the black body', () => {
    for (const id of ['quarks', 'hadrons', 'nucleosynthesis']) expect(state(id).colour).toEqual(blackbodySrgb(1e6));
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
    expect(map.visualState(tLast * 0.86).fog).toBe(1);
    // Just before the stop the fog tears, but only onto the surface of last
    // scattering, which is itself opaque: no gas, point or galaxy shows.
    for (const share of [0.9, 0.96, 0.98, 0.999]) {
      const s = map.visualState(tLast * share);
      expect([s.media.gas, s.gasLevel, s.matterLevel, s.galaxiesVisible]).toEqual([0, 0, 0, 0]);
      expect(Math.max(s.media.plasma, s.media.firstLight)).toBe(1);
    }
    expect(state('darkAges').fog).toBe(0);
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
      for (const v of [...Object.values(s.media), s.stretch, s.sheetCalm, s.ignite, s.confined, s.calm, s.sparks, s.fog, s.cmbLevel, s.growthD, s.matterSoft, s.ionizedFraction, s.reionBubbles, s.galaxiesVisible, ...s.colour]) {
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
  it('tears the fog open just before last scattering', () => {
    const anchor = at('recombination');
    expect(map.visualState(anchor * (1 - FOG_LEAD - 0.001)).media.firstLight).toBe(0);
    expect(map.visualState(anchor * (1 - FOG_LEAD / 2)).fog).toBeLessThan(1);
    expect(state('recombination').fog).toBeLessThan(map.visualState(anchor * (1 - FOG_LEAD / 2)).fog);
    expect(map.visualState(anchor * 1.2).fog).toBeLessThan(state('recombination').fog);
    expect(state('recombination').cmbLevel).toBeGreaterThan(0.95);
  });

  it('lights the whole field at the actual reheating milestone', () => {
    expect(REHEAT_LIT_AT).toBeCloseTo(-32, 12);
    expect(map.visualState(4e-33).ignite).toBe(0);
    expect(map.visualState(1e-32).ignite).toBeCloseTo(1, 6);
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
      after.gasPalette[tone].forEach((v, i) => expect(Math.abs(v - before.gasPalette[tone][i]!)).toBeLessThan(0.01));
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
