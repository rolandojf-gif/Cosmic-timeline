// The only place where physical data become visual parameters, and the
// register of every declared visual licence.
//
// The licence line in the interface is generated from VISUAL_LICENCES, so an
// interpretation cannot reach the screen without being declared there. Each
// licence also has an entry in docs/licencias-visuales.md and its texts in
// i18n (`licences.<id>`), both checked by tests.
//
// Everything here is pure: no three.js, no DOM. The scene (scene.ts) only
// draws what visualState() returns, and every value it returns is either
// normalised to [0, 1] or a small dimensionless number, never a, t, T or z.

import {
  DRAPER_POINT_K,
  ELECTROWEAK_CROSSOVER_GEV,
  PLANCK2018,
  PLANCK2018_DERIVED,
  QCD_CROSSOVER_GEV,
  gevToKelvin,
  reionizationFraction,
  type Cosmology,
} from '../physics';
import { createGrowthFactor } from '../physics/growth';
import type { ResolvedEpoch } from '../timeline';
import { blackbodySrgb, type Triple } from './blackbody';

export type LicenceId =
  | 'controlScale'
  | 'colour'
  | 'brightness'
  | 'haze'
  | 'plasma'
  | 'cmbContrast'
  | 'separation'
  | 'motion'
  | 'structure'
  | 'density'
  | 'peaks'
  | 'galaxySize'
  | 'camera'
  | 'transitions'
  | 'grading'
  | 'reionizationBubbles'
  | 'milkyWayPin'
  | 'localView'
  | 'opticalHorizon';

export const VISUAL_LICENCES: readonly LicenceId[] = [
  'controlScale',
  'colour',
  'brightness',
  'haze',
  'plasma',
  'cmbContrast',
  'separation',
  'motion',
  'structure',
  'density',
  'peaks',
  'galaxySize',
  'camera',
  'transitions',
  'grading',
  'reionizationBubbles',
  'milkyWayPin',
  'localView',
  'opticalHorizon',
];

// ---------------------------------------------------------------------------
// Licence parameters. Each constant below is a choice, not a datum; its
// licence id is named next to it and the licence text quotes it.

/** colour: above this temperature [K] the visible hue no longer changes (Rayleigh-Jeans limit). */
export const COLOUR_SATURATION_K = 1e6;

/** colour: hue of the speculative tier, the same violet the panel uses for it. */
export const SPECULATIVE_COLOUR: Triple = [0.725, 0.651, 0.851];

/** brightness: the glow fades in between the Draper point and this temperature [K]. */
export const GLOW_FULL_FROM_K = 2970;
/** brightness: glow at GLOW_FULL_FROM_K; it rises logarithmically to 1 at GLOW_MAX_K. */
export const GLOW_AT_FULL = 0.55;
export const GLOW_MAX_K = 1e12;
/** brightness: faint grey of the gas once the universe is transparent (dark ages and after). */
export const GAS_LEVEL = 0.32;
/** brightness and haze of the speculative tier, where the model gives no temperature. */
export const SPECULATIVE_GLOW = 0.35;
export const SPECULATIVE_HAZE = 0.8;

/** plasma: hue of the cold, stretched inflationary vacuum (dark indigo). */
export const INFLATION_COLOUR: Triple = [0.38, 0.32, 0.6];
/** plasma: hue of the reheating peak, a near-white incandescence. */
export const REHEAT_COLOUR: Triple = [1.0, 0.97, 0.9];
/** plasma: the reheating flash peaks between these log10 t [s] (illustrative). */
export const REHEAT_PEAK_FROM = -32;
export const REHEAT_PEAK_TO = -29.5;
/** plasma: brightness and bloom at the reheating peak. */
export const REHEAT_PEAK_INTENSITY = 1.25;
export const REHEAT_PEAK_BLOOM = 1.15;
/** plasma: emission gain of the deconfined quark plasma. */
export const QUARK_EMIT = 3.6;

/** cmbContrast: factor by which the synthetic CMB anisotropy contrast is exaggerated (~1e4 vs ~1e-5 real). */
export const CMB_CONTRAST_EXAGGERATION = 1e4;

/** haze: after last scattering the fog clears over this factor in 1 + z. */
export const HAZE_CLEARING_FACTOR = 1.5;

/** structure: stars switch on over this factor in time after the first-stars anchor. */
export const STARS_RAMP_FACTOR = 3;

/** density: number of particles (128³ desktop, 64³ mobile). */
export const PARTICLES_DESKTOP = 2_097_152;
export const PARTICLES_MOBILE = 262_144;

/** Fraction of each anchor age used for a short visual lead-in. */
export const FEATURE_LEAD = 0.05;
/** Fraction of the Milky Way to Solar System log interval spent approaching. */
export const LOCAL_APPROACH_SHARE = 0.85;

function arriving(t: number, anchor: number, lead = FEATURE_LEAD) {
  return smoothstep(1 + (t - anchor) / (anchor * lead));
}

/** transitions: duration of a step between instants [s], with ease-in-out. */
export const TRANSITION_SECONDS = 1.75;

/** motion: after a step, the field keeps drifting apart for this long [s]. */
export const DRIFT_SECONDS = 3;

// ---------------------------------------------------------------------------

/** What the scene draws at an instant. All values are normalised or dimensionless. */
export interface VisualState {
  /** Speculative tier: no model values, an abstract field. */
  readonly speculative: boolean;
  /** sRGB hue of the light, brightest channel 1. */
  readonly colour: Triple;
  /** Brightness of the radiation, 0 (invisible, below the Draper point) to 1. */
  readonly glow: number;
  /** Opacity of the fog: 1 while the universe is opaque, 0 once transparent. */
  readonly haze: number;
  /** Faint grey of the gas, 0 or GAS_LEVEL. */
  readonly gas: number;
  /** ln a normalised to [0, 1] between the first instant with model values and today. */
  readonly separation: number;
  /** H·t: how fast distances grow, per unit of the age of the universe (≈ 0.5–1). */
  readonly expansion: number;
  /** How far matter has gathered into filaments and galaxies, 0 to 1. */
  readonly structure: number;
  /** How many stars shine, 0 to 1. */
  readonly stars: number;

  // Visual parameters for the 5-regime scene architecture:
  readonly intensity: number;
  readonly turbulence: number;
  readonly contrastGain: number;
  readonly cmbHot: Triple;
  readonly cmbCold: Triple;
  readonly cmbLevel: number;
  readonly cmbReveal: number;
  readonly neutralVeil: number;
  /** Progress through the dark ages, 0 at recombination to 1 at first stars. */
  readonly darkProgress: number;
  readonly gasLevel: number;
  readonly halo: number;
  readonly growthD: number;
  readonly bloomStrength: number;
  readonly bloomThreshold: number;
  readonly dFirstStars: number;
  readonly galaxiesVisible: number;
  readonly emit: number;
  readonly stretch: number;
  /** Camera approach and illustrative orbit, independent of cosmic growth. */
  readonly orbitPhase: number;
  readonly solarDisc: number;
  readonly protoEarth: number;
  readonly clump: number;
  /** Calm lifted emission floor in post-annihilation cooling plasma (nucleosynthesis). */
  readonly plasmaFloor: number;
  /** Living opaque thermal veil strength, 0 to 1: depth, drift and declared micro-fluctuation contrast. */
  readonly thermalVeil: number;
  /** Post-process saturation: 1.0 in opaque plasma (true blackbody hue), 1.2 in late cosmos. */
  readonly gradingSaturation: number;
  /** Fraction of cosmic hydrogen reionized after recombination (Planck tanh model), [0, 1]. */
  readonly ionizedFraction: number;
  /** Volumetric reionization bubble visibility envelope, peaking at 50% ionization, [0, 1]. */
  readonly reionBubbles: number;
  /** opticalHorizon: peripheral luminous pressure in opaque established-physics plasma, [0, 1]. */
  readonly opticalPressure: number;
  /** opticalHorizon: gossamer outward clearing release as optical depth drops at recombination, [0, 1]. */
  readonly clearingRelease: number;
  /** opticalHorizon: frosted uncertainty edge veil in the speculative tier, clearing at tEW, [0, 1]. */
  readonly epistemicVeil: number;
}

export interface VisualMap {
  visualState(t: number): VisualState;
  /** How many times distances grow from the first instant with model values to today (1/a). */
  readonly growth: number;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const smoothstep = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const mixTriple = (a: Triple, b: Triple, f: number): Triple => [
  a[0] + (b[0] - a[0]) * f,
  a[1] + (b[1] - a[1]) * f,
  a[2] + (b[2] - a[2]) * f,
];

const DRAPER_SRGB: Triple = blackbodySrgb(DRAPER_POINT_K);
const SATURATION_SRGB: Triple = blackbodySrgb(COLOUR_SATURATION_K);
const clampedBlackbodySrgb = (kelvin: number): Triple => {
  if (kelvin <= DRAPER_POINT_K) return DRAPER_SRGB;
  if (kelvin >= COLOUR_SATURATION_K) return SATURATION_SRGB;
  return blackbodySrgb(kelvin);
};

export function createVisualMap(cosmology: Cosmology, epochs: readonly ResolvedEpoch[]): VisualMap {
  const tEW = cosmology.timeAtTemperature(gevToKelvin(ELECTROWEAK_CROSSOVER_GEV));
  const lgEW = Math.log10(tEW);
  const lnAStart = Math.log(
    cosmology.scaleFactorAtTime(tEW),
  );
  // State of the quark plasma at the electroweak crossover (same formulas as
  // below), so the reheating cool-down ends on it without a jump.
  const log10TEW = Math.log10(gevToKelvin(ELECTROWEAK_CROSSOVER_GEV));
  const quarkIntensity = 0.3 + 0.025 * Math.max(0, log10TEW - Math.log10(3000));
  const quarkTurbulence = 0;
  const quarkBloom = 0.95;
  const zStar = PLANCK2018_DERIVED.zStar.value;
  const firstStars = epochs.find((e) => e.id === 'firstStars');
  if (!firstStars) throw new Error('visualMap: no first-stars epoch');
  const log10TQCD = Math.log10(gevToKelvin(QCD_CROSSOVER_GEV));
  const recombination = epochs.find((e) => e.id === 'recombination')!.anchor;
  const milkyWay = epochs.find((e) => e.id === 'milkyWay')!;
  const solar = epochs.find((e) => e.id === 'solarSystem')!;
  const earth = epochs.find((e) => e.id === 'earth')!;
  const localInterval = earth.anchor - solar.anchor;
  const tStars = firstStars.anchor;
  const lnStarsToToday = Math.log(cosmology.age / tStars);

  const growthFactor = createGrowthFactor(PLANCK2018.omegaM);
  const pStars = cosmology.stateAt(tStars).physical;
  const dFirstStars = pStars ? growthFactor(pStars.a) : 0.04;

  return {
    growth: Math.exp(-lnAStart),
    visualState(t) {
      const state = cosmology.stateAt(t);
      if (state.physical === null) {
        const lg = Math.log10(Math.max(t, 1e-45));
        let colour: Triple = SPECULATIVE_COLOUR;
        let intensity = SPECULATIVE_GLOW;
        let turbulence = 0;
        let haze = SPECULATIVE_HAZE;
        let emit = 2.5;
        let cmbLevel = 0;
        let cmbHot: Triple = SPECULATIVE_COLOUR;
        let cmbCold: Triple = SPECULATIVE_COLOUR;
        let bloomStrength = 0.8;
        let bloomThreshold = 0.6;
        let stretch = 0;
        let clump = 0;
        let thermalVeil = 0.35;

        if (lg <= -36.0) {
          // Planck era ("here we do not know"): quiet, nearly uniform,
          // featureless muted violet-slate veil with zero directional or
          // filamental structure. Fades smoothly into inflation at lg = -36.
          const k = smoothstep((lg + 40) / 4);
          turbulence = 0;
          intensity = 0.32 - 0.12 * k;
          haze = 0.80 - 0.30 * k;
          emit = 0.80 - 0.35 * k;
          cmbLevel = 0;
          bloomStrength = 0.35 - 0.05 * k;
          bloomThreshold = 0.70 + 0.05 * k;
          colour = SPECULATIVE_COLOUR;
          stretch = 0;
          thermalVeil = 0.38 - 0.13 * k;
        } else if (t <= (1 - FEATURE_LEAD) * 1e-32) {
          // Inflation: almost perfectly uniform, isotropic, dim deep-indigo
          // vacuum with zero streaks, bands, or preferred axis.
          const s = smoothstep((lg + 36.0) / 4.0);
          turbulence = 0;
          intensity = 0.20 - 0.04 * s;
          haze = 0.50 - 0.10 * s;
          emit = 0.45 - 0.10 * s;
          cmbLevel = 0;
          bloomStrength = 0.30;
          bloomThreshold = 0.75;
          colour = mixTriple(SPECULATIVE_COLOUR, INFLATION_COLOUR, s);
          stretch = 0;
          thermalVeil = 0.25;
        } else {
          stretch = 0;
          // Reheating, the hot Big Bang: the inflaton decays and fills all of
          // space uniformly at once with hot isotropic plasma. No centre, no
          // outside, no turbulent filaments. Cools smoothly into the quark
          // plasma state at the electroweak crossover.
          const quarkColour = SATURATION_SRGB;
          if (lg < REHEAT_PEAK_FROM) {
            const r = arriving(t, 1e-32);
            intensity = 0.16 + (REHEAT_PEAK_INTENSITY - 0.16) * r;
            colour = mixTriple(INFLATION_COLOUR, REHEAT_COLOUR, r);
            bloomStrength = 0.30 + (REHEAT_PEAK_BLOOM - 0.30) * r;
            bloomThreshold = 0.75 - 0.25 * r;
            turbulence = 0;
            emit = 0.35 + (QUARK_EMIT - 0.35) * r;
            haze = 0.40 + 0.60 * r;
            thermalVeil = 0.25 + 0.75 * r;
          } else if (lg < REHEAT_PEAK_TO) {
            intensity = REHEAT_PEAK_INTENSITY;
            colour = REHEAT_COLOUR;
            bloomStrength = REHEAT_PEAK_BLOOM;
            bloomThreshold = 0.5;
            turbulence = 0;
            emit = QUARK_EMIT;
            haze = 1;
            thermalVeil = 1;
          } else {
            // Most of the decay happens early, so the long run up to the
            // electroweak crossover reads as the plasma, not as the flash.
            const x = clamp01((lg - REHEAT_PEAK_TO) / (lgEW - REHEAT_PEAK_TO));
            const cool = 1 - (1 - x) ** 3;
            intensity = REHEAT_PEAK_INTENSITY + (quarkIntensity - REHEAT_PEAK_INTENSITY) * cool;
            colour = mixTriple(REHEAT_COLOUR, quarkColour, cool);
            bloomStrength = REHEAT_PEAK_BLOOM + (quarkBloom - REHEAT_PEAK_BLOOM) * cool;
            bloomThreshold = 0.5 + 0.05 * cool;
            turbulence = quarkTurbulence;
            emit = QUARK_EMIT;
            haze = 1;
            thermalVeil = 1;
          }
        }

        return {
          speculative: true,
          colour,
          glow: intensity,
          haze,
          gas: 0,
          separation: 0,
          expansion: 0,
          structure: 0,
          stars: 0,
          intensity,
          turbulence,
          contrastGain: 1,
          cmbHot,
          cmbCold,
          cmbReveal: 0,
          cmbLevel,
          neutralVeil: 0,
          darkProgress: 0,
          gasLevel: 0,
          halo: 0,
          growthD: 0,
          bloomStrength,
          bloomThreshold,
          dFirstStars,
          galaxiesVisible: 0,
          emit,
          stretch,
          orbitPhase: 0,
          solarDisc: 0,
          protoEarth: 0,
          clump,
          plasmaFloor: 0,
          thermalVeil,
          gradingSaturation: 1.2 - 0.2 * haze,
          ionizedFraction: 0,
          reionBubbles: 0,
          opticalPressure: 0,
          clearingRelease: 0,
          epistemicVeil: 1,
        };
      }
      const p = state.physical;
      const T = p.temperatureK;
      const lnT = Math.log(T);
      const D = growthFactor(p.a);

      // Below the Draper point a black body does not glow visibly.
      const visible = smoothstep((lnT - Math.log(DRAPER_POINT_K)) / Math.log(GLOW_FULL_FROM_K / DRAPER_POINT_K));
      const level = GLOW_AT_FULL + (1 - GLOW_AT_FULL) * clamp01(Math.log(T / GLOW_FULL_FROM_K) / Math.log(GLOW_MAX_K / GLOW_FULL_FROM_K));

      // Opaque until last scattering (z*), then the fog clears.
      const haze = p.z >= zStar ? 1 : 1 - smoothstep(Math.log((1 + zStar) / (1 + p.z)) / Math.log(HAZE_CLEARING_FACTOR));

      const intensity = visible * (0.3 + 0.025 * Math.max(0, Math.log10(T / 3000)));
      const log10T = Math.log10(T);

      // plasma licence: homogeneous, optically thick fluid bath across quarks,
      // hadrons and nucleosynthesis (zero turbulence, zero clumps, zero wavy
      // relief). Across the analytic QCD crossover (T_QCD ~ 156.5 MeV) and
      // subsequent cooling, radiance and bloom soften smoothly from brilliant
      // Rayleigh-Jeans incandescence toward warm amber-orange at recombination.
      const quarkState = smoothstep((log10T - log10TQCD) / 2.0);
      const hadronState = smoothstep((log10T - 9.5) / 2.7);
      const plasmaFloor = 0;
      const turbulence = 0;
      const thermalVeil = haze * visible * (0.5 + 0.18 * hadronState + 0.32 * quarkState);
      const emit = 1.9 + 0.5 * hadronState + 1.2 * quarkState;
      const contrastGain = 1 + 7 * (1 - smoothstep((D - 0.05) / 0.25));

      // Reionization history (Planck 2018 VI / Lewis 2008 tanh model): applies
      // after recombination once neutral hydrogen exists. The bubble envelope
      // peaks at x_H = 0.5 (reionization stop, z = 7.82) and vanishes when the
      // medium is fully neutral (darkAges, firstStars) or ionized (solarSystem–today).
      const ionizedFraction = haze < 0.5 ? reionizationFraction(p.z) : 0;
      const reionRaw = haze < 0.5 ? (1 - haze) * Math.pow(Math.max(0, 4 * ionizedFraction * (1 - ionizedFraction)), 1.15) : 0;
      const reionBubbles = reionRaw < 1e-4 ? 0 : reionRaw;
      // grading licence: keep true blackbody saturation (1.0) in the opaque
      // plasma regime so Rayleigh-Jeans blue is not over-saturated into cold navy.
      const gradingSaturation = 1.2 - 0.2 * haze;

      const cmbHot = clampedBlackbodySrgb(T * 1.3);
      const cmbCold = clampedBlackbodySrgb(T * 0.75);
      const cmbLevel = 3 * intensity * (1 - haze);

      const lateness = smoothstep(Math.log(Math.max(D, 1e-4) / 0.05) / Math.log(1 / 0.05));
      // Before ignition even the halo pass can rasterise as stellar pinpoints.
      // Show only a low-frequency neutral veil once the CMB glow dies away.
      const ignited = t >= tStars;
      // The dark ages are not a black cut: neutral gas keeps gathering while
      // the microwave background cools. Progress is logarithmic in time
      // between recombination and first stars, and the veil hands over to
      // the lit gas layer over a factor of three in time after ignition.
      const darkProgress = clamp01(Math.log(t / recombination) / Math.log(tStars / recombination));
      const veilFade = ignited ? 1 - smoothstep(Math.log(t / tStars) / Math.log(3)) : 1;
      const neutralVeil = t > recombination ? (1 - visible) * veilFade : 0;
      const gasLevel = ignited ? (2 - 1.55 * lateness) * (1.6 - 0.6 * smoothstep((D - 0.05) / 0.5)) : 0;
      const halo = 0.6 - 0.25 * lateness;

      const bloomStrength = haze > 0.5
        ? 0.65 + 0.13 * hadronState + 0.17 * quarkState
        : haze > 0.05
          ? 0.6
          : 0.5 - 0.2 * lateness;
      const bloomThreshold = haze > 0.5 ? 0.55 : haze > 0.05 ? 0.7 : 0.8;
      const galaxiesVisible = ignited ? 1 : 0;

      // Approach the marked galaxy gradually across the whole Milky Way to
      // Solar System segment, in log time, instead of materialising the
      // disc in the final half percent before the stop. The camera weight
      // follows solarDisc, so the zoom, the disc fade-in and the dimming
      // of the surrounding gas all share this one slow ramp. The first
      // stretch of the segment stays a wide cosmic-web view.
      const approachRaw = Math.log(t / milkyWay.anchor) / Math.log(solar.anchor / milkyWay.anchor);
      const approach = smoothstep((approachRaw - (1 - LOCAL_APPROACH_SHARE)) / LOCAL_APPROACH_SHARE);
      // Keep the two nearby stops distinct without changing their dates.
      const towardsEarth = smoothstep((t - solar.anchor) / localInterval);
      const solarDisc = approach * (1 - towardsEarth);
      const protoEarth = towardsEarth * (1 - smoothstep((t - earth.anchor) / (cosmology.age - earth.anchor)));
      const sinceStars = t <= tStars ? 0 : Math.log(t / tStars);
      return {
        speculative: false,
        // Below the Draper point the glow is zero, and the colour-matching fit
        // tails give meaningless hues there, so the hue is held at its value
        // at the Draper point.
        colour: clampedBlackbodySrgb(T),
        glow: visible * level,
        haze,
        gas: haze < 1 ? GAS_LEVEL * (1 - haze) : 0,
        separation: clamp01(1 - Math.log(p.a) / lnAStart),
        expansion: p.hubble * t,
        structure: clamp01(sinceStars / lnStarsToToday),
        stars: ignited ? 0.2 + 0.8 * smoothstep(sinceStars / Math.log(STARS_RAMP_FACTOR)) : 0,
        intensity,
        turbulence,
        contrastGain,
        cmbHot,
        cmbCold,
        cmbLevel,
        cmbReveal: arriving(t, recombination) * haze,
        neutralVeil,
        darkProgress,
        gasLevel,
        halo,
        growthD: D,
        bloomStrength,
        bloomThreshold,
        dFirstStars,
        galaxiesVisible,
        emit,
        stretch: 0,
        orbitPhase: towardsEarth,
        solarDisc,
        protoEarth,
        clump: 0,
        plasmaFloor,
        thermalVeil,
        gradingSaturation,
        ionizedFraction,
        reionBubbles,
        opticalPressure: haze * visible,
        clearingRelease: 4 * haze * (1 - haze) * visible,
        epistemicVeil: 0,
      };
    },
  };
}
