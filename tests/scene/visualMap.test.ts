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
import { BACKGROUND_FRAGMENT_SHADER } from '../../src/scene/sceneShaders';
import {
  CMB_CONTRAST_EXAGGERATION,
  GAS_LEVEL,
  LOCAL_APPROACH_SHARE,
  SPECULATIVE_COLOUR,
  createVisualMap,
  type VisualState,
} from '../../src/scene/visualMap';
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
      expect([s.separation, s.expansion, s.structure, s.stars]).toEqual([0, 0, 0, 0]);
    }
  });

  it('differentiates quiet planck veil, isotropic inflation vacuum and the hot big bang flash in the speculative tier', () => {
    const planck = state('planck');
    const inflation = state('inflation');
    const midInflation = map.visualState(1e-34);
    // Planck: quiet, uniform, featureless violet-slate veil with zero turbulence or CMB blobs
    expect(planck.turbulence).toBe(0);
    expect(planck.cmbLevel).toBe(0);
    expect(planck.stretch).toBe(0);
    expect(planck.clump).toBe(0);
    expect(planck.haze).toBeGreaterThan(0.7);
    // Homogeneous is not featureless: every early stop keeps a living
    // thermal veil, quietest in the speculative tier.
    expect(planck.thermalVeil).toBeGreaterThan(0.2);
    expect(planck.thermalVeil).toBeLessThan(0.5);

    // Inflation: uniform, isotropic, dim deep-indigo vacuum with zero stretch or turbulence
    for (const s of [inflation, midInflation]) {
      expect(s.turbulence).toBe(0);
      expect(s.cmbLevel).toBe(0);
      expect(s.stretch).toBe(0);
      expect(s.clump).toBe(0);
      expect(s.haze).toBeLessThan(planck.haze);
      expect(s.intensity).toBeLessThan(planck.intensity);
    }

    // Reheating / hot Big Bang flash at its peak (~1e-30 s): uniform isotropic
    // thermal brightening, brighter than anything before or after it, fully opaque.
    const reheating = map.visualState(1e-30);
    expect(reheating.speculative).toBe(true);
    expect(reheating.intensity).toBeGreaterThan(1.1);
    expect(reheating.intensity).toBeGreaterThan(state('quarks').intensity * 1.8);
    expect(reheating.bloomStrength).toBeGreaterThan(1.0);
    expect(reheating.colour[0]).toBeGreaterThan(0.95);
    expect(reheating.haze).toBe(1);
    expect(reheating.turbulence).toBe(0);
    expect(reheating.stretch).toBe(0);
  });

  it('ends the reheating cool-down on the quark-plasma state, without a jump', () => {
    const before = map.visualState(tEW * 0.999);
    const after = map.visualState(tEW);
    expect(before.speculative).toBe(true);
    expect(after.speculative).toBe(false);
    for (const key of ['intensity', 'turbulence', 'emit', 'bloomStrength', 'haze'] as const) {
      expect(Math.abs(before[key] - after[key]), key).toBeLessThan(0.02);
    }
  });

  it('cools smoothly from deconfined quarks through hadrons across the QCD crossover without turbulence or clumps', () => {
    const quarks = state('quarks');
    const hadrons = state('hadrons');
    expect(quarks.turbulence).toBe(0);
    expect(hadrons.turbulence).toBe(0);
    expect(quarks.clump).toBe(0);
    expect(hadrons.clump).toBe(0);
    expect(quarks.haze).toBe(1);
    expect(hadrons.haze).toBe(1);
    expect(quarks.emit).toBeGreaterThan(hadrons.emit + 0.8);
    expect(quarks.bloomStrength).toBeGreaterThan(hadrons.bloomStrength + 0.1);
    expect(quarks.intensity).toBeGreaterThan(hadrons.intensity);
    expect(quarks.thermalVeil).toBeCloseTo(1, 6);
    expect(hadrons.thermalVeil).toBeGreaterThan(0.6);
    expect(hadrons.thermalVeil).toBeLessThan(quarks.thermalVeil);

    // Monotonic smooth cooling with no jump across the QCD crossover
    const tFrom = at('quarks');
    const tTo = at('nucleosynthesis');
    let prevEmit = Infinity;
    let prevBloom = Infinity;
    let prevIntensity = Infinity;
    for (let i = 0; i <= 100; i++) {
      const s = map.visualState(tFrom * (tTo / tFrom) ** (i / 100));
      expect(s.emit).toBeLessThanOrEqual(prevEmit + 1e-12);
      expect(s.bloomStrength).toBeLessThanOrEqual(prevBloom + 1e-12);
      expect(s.intensity).toBeLessThanOrEqual(prevIntensity + 1e-12);
      prevEmit = s.emit;
      prevBloom = s.bloomStrength;
      prevIntensity = s.intensity;
    }
  });

  it('keeps nucleosynthesis calm and homogeneous with neutral saturation and no wavy relief', () => {
    const hadrons = state('hadrons');
    const s = state('nucleosynthesis');
    expect(s.turbulence).toBe(0);
    expect(s.clump).toBe(0);
    expect(s.plasmaFloor).toBe(0);
    expect(s.haze).toBe(1);
    expect(s.emit).toBeLessThan(hadrons.emit);
    expect(s.bloomStrength).toBeLessThan(hadrons.bloomStrength);
    expect(s.thermalVeil).toBeGreaterThanOrEqual(0.5);
    expect(s.thermalVeil).toBeLessThan(hadrons.thermalVeil);
    expect(state('darkAges').thermalVeil).toBe(0);
    expect(state('today').thermalVeil).toBe(0);
    expect(s.gradingSaturation).toBeCloseTo(1.0, 6);
    expect(state('today').gradingSaturation).toBeCloseTo(1.2, 6);
  });

  it('exports CMB_CONTRAST_EXAGGERATION as 1e4', () => {
    expect(CMB_CONTRAST_EXAGGERATION).toBe(1e4);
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
    expect(map.visualState(tLast * 0.99).haze).toBe(1);
    expect(state('darkAges').haze).toBe(0);
  });

  it('switches the radiation glow off below the Draper point', () => {
    const tDraper = cosmology.timeAtTemperature(DRAPER_POINT_K);
    expect(map.visualState(tDraper * 1.01).glow).toBe(0);
    expect(map.visualState(tDraper * 0.5).glow).toBeGreaterThan(0);
    expect(state('darkAges').glow).toBe(0);
  });

  it('keeps the faint gas visible once the universe is transparent', () => {
    expect(state('darkAges').gas).toBe(GAS_LEVEL);
    expect(state('hadrons').gas).toBe(0);
  });

  it('starts structure and stars at the first-stars anchor, not before', () => {
    expect(map.visualState(at('firstStars') * 0.999).structure).toBe(0);
    expect(map.visualState(at('firstStars') * 0.999).stars).toBe(0);
    expect(state('today').structure).toBe(1);
    expect(state('today').stars).toBe(1);
  });

  it('gives H·t from the model: 1/2 in the radiation era, about 0.95 today', () => {
    expect(state('nucleosynthesis').expansion).toBeCloseTo(0.5, 1);
    expect(state('today').expansion).toBeGreaterThan(0.9);
    expect(state('today').expansion).toBeLessThan(1);
  });

  it('only ever passes normalised or small dimensionless values', () => {
    for (const t of sweep(300)) {
      const s = map.visualState(t);
      for (const v of [s.glow, s.haze, s.gas, s.separation, s.structure, s.stars, ...s.colour]) {
        expect(v, `t = ${t}`).toBeGreaterThanOrEqual(0);
        expect(v, `t = ${t}`).toBeLessThanOrEqual(1);
      }
      expect(s.expansion).toBeLessThan(1.5);
    }
  });

  it('separates monotonically with ln a, from 0 to 1', () => {
    let previous = -1;
    for (const t of sweep(300)) {
      const s = map.visualState(t).separation;
      expect(s).toBeGreaterThanOrEqual(previous);
      previous = s;
    }
    expect(map.visualState(cosmology.age).separation).toBe(1);
    expect(map.growth).toBeCloseTo(1 / cosmology.scaleFactorAtTime(tEW), -10);
  });
});

describe('illustrative structure at the stops', () => {
  it('enforces zero turbulence, zero clumps, and zero stretch across a dense early-universe sweep', () => {
    const tStart = at('planck');
    const tRec = at('recombination');
    for (let i = 0; i <= 400; i++) {
      const t = tStart * (tRec / tStart) ** (i / 400);
      const s = map.visualState(t);
      expect(s.turbulence, `t = ${t}`).toBe(0);
      expect(s.clump, `t = ${t}`).toBe(0);
      expect(s.stretch, `t = ${t}`).toBe(0);
      expect(s.plasmaFloor, `t = ${t}`).toBe(0);
    }
    expect(BACKGROUND_FRAGMENT_SHADER).not.toMatch(/doStretch|uStretch|doClump|uClump|uFloor|0\.09 \+ 0\.82|0\.58 \+ 0\.78/);
    const densityBody = BACKGROUND_FRAGMENT_SHADER.slice(
      BACKGROUND_FRAGMENT_SHADER.indexOf('float density('),
      BACKGROUND_FRAGMENT_SHADER.indexOf('float cmb('),
    );
    expect(densityBody).not.toMatch(/ridge|warp|doStretch|doClump/);
  });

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
  it('concentrates recombination CMB reveal in the final five percent before its stop', () => {
    const anchor = at('recombination');
    expect(map.visualState(anchor * 0.949).cmbReveal).toBe(0);
    expect(map.visualState(anchor * 0.975).cmbReveal).toBeGreaterThan(0);
    expect(state('recombination').cmbReveal).toBeGreaterThan(map.visualState(anchor * 0.975).cmbReveal);
  });

  it('peaks at the actual reheating milestone', () => {
    expect(map.visualState(9.4e-33).intensity).toBeLessThan(0.25);
    expect(map.visualState(1e-32).intensity).toBeGreaterThan(1);
  });

  it('keeps point layers and stars strictly zero everywhere before firstStars across a dense sweep', () => {
    const tStart = at('planck');
    const tStars = at('firstStars');
    for (let i = 0; i <= 500; i++) {
      const t = tStart * ((tStars * 0.99999) / tStart) ** (i / 500);
      const s = map.visualState(t);
      expect([s.gasLevel, s.galaxiesVisible, s.stars], `t = ${t}`).toEqual([0, 0, 0]);
    }
    for (const t of [at('recombination'), 738000 * JULIAN_YEAR, at('darkAges'), tStars * 0.99999]) {
      const s = map.visualState(t);
      expect([s.gasLevel, s.galaxiesVisible, s.stars]).toEqual([0, 0, 0]);
    }
    expect(state('darkAges').neutralVeil).toBe(1);
    // The veil hands over to the lit gas layer instead of cutting to black
    // or vanishing in one frame at ignition.
    expect(state('firstStars').neutralVeil).toBe(1);
    expect(map.visualState(at('firstStars') * 3).neutralVeil).toBe(0);
    // Dark-ages progress is logarithmic between recombination and ignition,
    // so the gas visibly gathers across the whole epoch.
    expect(state('recombination').darkProgress).toBe(0);
    expect(state('darkAges').darkProgress).toBeGreaterThan(0.4);
    expect(state('darkAges').darkProgress).toBeLessThan(0.9);
    expect(state('firstStars').darkProgress).toBe(1);
    expect(state('firstStars').gasLevel).toBeGreaterThan(0);
    expect(state('firstStars').galaxiesVisible).toBe(1);
    expect(state('firstStars').stars).toBeGreaterThan(0);
  });

  it('approaches the Solar System gradually across the Milky Way segment', () => {
    expect(LOCAL_APPROACH_SHARE).toBe(0.85);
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

  it('computes opticalHorizon cues (opticalPressure, clearingRelease, epistemicVeil)', () => {
    // Speculative tier: frosted epistemic edge veil, clears crisply at tEW
    for (const id of ['planck', 'inflation'] as const) {
      const s = state(id);
      expect(s.epistemicVeil).toBe(1);
      expect(s.opticalPressure).toBe(0);
      expect(s.clearingRelease).toBe(0);
    }
    expect(map.visualState(tEW * 0.999).epistemicVeil).toBe(1);
    expect(map.visualState(tEW).epistemicVeil).toBe(0);

    // Opaque established-physics plasma: enclosing optical pressure, zero clearing release
    for (const id of ['quarks', 'hadrons', 'nucleosynthesis', 'recombination'] as const) {
      const s = state(id);
      expect(s.epistemicVeil).toBe(0);
      expect(s.opticalPressure).toBe(1);
      expect(s.clearingRelease).toBe(0);
    }

    // Recombination clearing: clearingRelease = 4 * haze * (1 - haze) * visible peaks at haze ~ 0.5
    let maxClearing = 0;
    for (let i = 0; i <= 100; i++) {
      const t = tLast * (at('darkAges') / tLast) ** (i / 100);
      const s = map.visualState(t);
      expect(s.clearingRelease).toBeCloseTo(4 * s.opticalPressure * (1 - s.haze), 12);
      if (s.clearingRelease > maxClearing) maxClearing = s.clearingRelease;
    }
    expect(maxClearing).toBeGreaterThan(0.9);

    // Transparent late universe: all opticalHorizon cues off
    for (const id of ['darkAges', 'firstStars', 'reionization', 'milkyWay', 'solarSystem', 'earth', 'today'] as const) {
      const s = state(id);
      expect([s.opticalPressure, s.clearingRelease, s.epistemicVeil], id).toEqual([0, 0, 0]);
    }
  });
});
